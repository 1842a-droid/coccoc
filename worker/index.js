// Cloudflare Worker for the public BOOTH reader. No cookies, arbitrary URLs or writes.
const site = 'https://1842a-droid.github.io';
const headers = {
  'Access-Control-Allow-Origin': site,
  'Vary': 'Origin',
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
};
const json = (data,status=200) => Response.json(data,{status,headers});
const unavailable = (error,status=502) => json({error},status);

function welcome(origin) {
  const href=site+'/coccoc/trpg-journal/#booth-reader='+encodeURIComponent(origin);
  return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>幕间手记 · BOOTH 读取</title>
<style>body{background:#faf9f6;color:#272533;font:16px/1.8 system-ui;margin:12vh auto;padding:24px;max-width:30em}
h1{font-size:24px}a{display:inline-block;margin-top:14px;background:#6546ab;color:white;padding:10px 22px;border-radius:12px;text-decoration:none}small{color:#676275}</style>
<small>幕间手记　/　BOOTH</small><h1>读取服务已部署 · v3</h1>
<p>在常用浏览器中打开此页，连接后即可在手记里粘贴商品链接。此服务只读取公开商品、封面和店铺目录。</p>
<a href="${href}">在幕间手记中启用 →</a></html>`,
    { headers:{...headers,'Content-Type':'text/html; charset=utf-8',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"} });
}

class Problem extends Error {
  constructor(message,status=502){super(message);this.status=status}
}
// Only follow locale and canonical redirects for the requested public resource.
function nextPublic(current,location,kind){
  if(!location)return null;
  let target;
  try{target=new URL(location,current)}catch{return null}
  const source=new URL(current);
  if(target.origin!==source.origin||target.username||target.password||target.hash)return null;
  for(const key of target.searchParams.keys()){
    if(!['page','locale'].includes(key)||target.searchParams.getAll(key).length!==1)return null;
  }
  if(target.searchParams.has('locale')&&!/^(ja|en|ko|zh[-_](?:cn|tw|hans|hant))$/i.test(target.searchParams.get('locale')))return null;
  const simple=p=>p.replace(/^\/(?:ja|en|ko|zh-(?:cn|tw|hans|hant))(?=\/|$)/i,'').replace(/\/+$/,'');
  const to=simple(target.pathname),from=simple(source.pathname);
  if(kind==='店铺目录'){
    if(to!==''&&to!=='/items')return null;
    if((source.searchParams.get('page')||'1')!==(target.searchParams.get('page')||'1'))return null;
  }else if(kind==='图片'||to!==from||target.searchParams.has('page'))return null;
  return target.href;
}
async function get(url,kind,limit,shopJob=null){
  const ctrl=new AbortController();
  const wait=shopJob?.timeout || (kind==='正文'?8500:15500);
  let timer,stage='等待 BOOTH 响应';
  const deadline=new Promise((_,reject)=>{
    timer=setTimeout(()=>{
      reject(new Problem(stage+'超时（'+wait/1000+' 秒）。',504));
      ctrl.abort();
    },wait);
  });
  const run=async()=>{
    let response;
    const visited=new Set();
    while(true){
      visited.add(url);
      response=await fetch(url,{
        redirect:'manual',signal:ctrl.signal,
        headers:{'Accept-Language':'ja','Accept':kind==='图片'?'image/*':kind==='商品'?'application/json':'text/html'}
      });
      if(![301,302,303,307,308].includes(response.status))break;
      response.body?.cancel().catch(()=>{});
      const dest=nextPublic(url,response.headers.get('location'),kind);
      if(!dest)throw new Problem('BOOTH '+kind+'跳到其他页面（HTTP '+response.status+'），请在浏览器打开后复制页面。',403);
      if(visited.has(dest)||visited.size>=4)throw new Problem('BOOTH '+kind+'重复跳转，请复制公开页面导入。');
      url=dest;
    }
    if(response.status!==200){
      response.body?.cancel().catch(()=>{});
      if(response.status===404)throw new Problem(kind+'不存在或未公开。',404);
      if(response.status===429)throw new Problem('BOOTH 限制了访问频率，请稍后再试。',429);
      if(response.status===403||response.status===401)throw new Problem('BOOTH 拒绝了云端的'+kind+'请求（HTTP '+response.status+'）。请在浏览器打开公开页面。',403);
      throw new Problem('BOOTH '+kind+'请求失败（HTTP '+response.status+'）。');
    }
    stage='接收 BOOTH '+kind;
    const mime=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
    if(kind==='图片'&&!/^image\/(?:jpeg|png|gif|webp)$/.test(mime))throw new Problem('封面格式不支持。');
    if(+response.headers.get('content-length')>limit||!response.body)throw new Problem(kind+'过大或为空。');
    if(shopJob){
      shopJob.report('已收到 BOOTH 响应，正在提取商品');
      return await parseShopStream(response,shopJob,limit);
    }
    const reader=response.body.getReader(),chunks=[];
    let size=0;
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>limit){await reader.cancel();throw new Problem(kind+'过大。')}
      chunks.push(value);
    }
    if(!size)throw new Problem(kind+'为空。');
    const body=new Blob(chunks,{type:mime});
    if(kind==='图片')return new Response(body,{headers:{...headers,'Content-Type':mime}});
    return await body.text();
  };
  try{return await Promise.race([run(),deadline])}
  catch(e){
    if(e instanceof Problem)throw e;
    throw new Problem(ctrl.signal.aborted?'BOOTH 读取超时，请稍后重试。':'暂时无法连接 BOOTH。',ctrl.signal.aborted?504:502);
  }finally{clearTimeout(timer)}
}

function cover(raw,id){
  try{
    const u=new URL(raw);
    if(u.origin==='https://booth.pximg.net'&&!u.username&&!u.password&&
       u.pathname.includes('/i/'+id+'/')&&/\.(jpe?g|png|gif|webp)$/i.test(u.pathname))return u.href;
  }catch{}
  return '';
}
async function product(id,image){
  const base='https://booth.pm/ja/items/'+id;
  const raw=await get(base+'.json','商品',2*1024*1024);
  let d;
  try{d=JSON.parse(raw)}catch{throw new Problem('BOOTH 未返回商品资料，请打开商品页确认访问权限。')}
  if(String(d?.id)!==id||typeof d.name!=='string'||!d.name||d.is_adult||d.is_placeholder)
    throw new Problem('仅支持一般公开商品。',403);
  const pictures=(Array.isArray(d.images)?d.images:[]).map(p=>({
    original:cover(p?.original,id),thumb:cover(p?.resized,id)||cover(p?.original,id)
  })).filter(p=>p.original).slice(0,40);
  if(image!==undefined){
    const pic=pictures[Number(image)];
    if(!pic)throw new Problem('未找到该封面，请重新获取商品。',404);
    return get(pic.original,'图片',12*1024*1024);
  }
  let html='';
  try{html=await get(base,'正文',3*1024*1024)}catch{/* Keep the JSON if only the description fails. */}
  return json({
    id,name:d.name,shop:{name:d.shop?.name||'',url:d.shop?.url||''},
    description:d.description||'',price:d.price??'',
    variations:d.variations??d.variants??d.item_variations,offers:d.offers,
    images:pictures.map(({thumb})=>({thumb})),html
  });
}

// Strip layout, scripts, navigation and images at the edge. Do not store or
// forward the original shop HTML. Limit the decoded input and each field.
function attrJSON(value){
  if(!value||value.length>512000)return null;
  try{return JSON.parse(value)}catch{}
  try{return JSON.parse(value.replace(/&quot;|&#34;|&#x22;/gi,'"').replace(/&#39;|&#x27;/gi,"'")
    .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'))}catch{return null}
}
function cleanText(v,n=350){
  if(v&&typeof v==='object')v=v.ja||v.en||v['zh-cn'];
  return String(v??'').replace(/\s+/g,' ').trim().slice(0,n);
}
function trimItem(p,slug){
  const id=String(p?.id||''),title=cleanText(p?.name);
  if(!/^[1-9]\d{0,9}$/.test(id)||!title||p.is_adult||p.is_placeholder||/R[- ]?18\b/i.test(title))return null;
  if(p.shop?.url){
    try{if(new URL(p.shop.url).hostname!==slug+'.booth.pm')return null}catch{return null}
  }
  const raw=p.variations??p.variants??p.item_variations;
  const variants=Array.isArray(raw)?raw.filter(Boolean).slice(0,100).map(v=>({
    id:cleanText(v.id??v.variation_id??v.variationId,90),
    name:cleanText(v.name||v.variation_name||v.variationName||v.label||v.title),
    price:cleanText(v.price?.amount??v.price?.value??v.price??v.price_jpy??v.priceJpy??v.amount,60)
  })):[];
  return {id,title,shop:cleanText(p.shop?.name,160)||slug,category:cleanText(p.category?.name,80),
    price:cleanText(p.price,80),variants,shopId:slug};
}
async function parseShopStream(response,job,limit){
  const {slug,page,report}=job,base='https://'+slug+'.booth.pm/';
  const cards=new Map(),links=new Map(),excluded=new Set();
  let size=0,more=false,name='',captcha=false;
  const capture=(el)=>{
    const item=attrJSON(el.getAttribute('data-item'));
    if(!item||cards.size>=200)return;
    const clean=trimItem(item,slug);
    if(!clean){if(item.id)excluded.add(String(item.id));return}
    cards.set(clean.id,clean);
    if(cards.size===1||cards.size%10===0)report('正在提取第 '+page+' 页 · '+cards.size+' 件');
  };
  let active=null;
  const pageLink={element(el){
      try{
        const u=new URL(el.getAttribute('href'),base);
        if(u.origin===new URL(base).origin&&Number(u.searchParams.get('page'))===page+1)more=true;
      }catch{}
    }};
  const parser=new HTMLRewriter().on('[data-item]',{element:capture})
    .on('h1',{text(t){if(name.length<160)name+=t.text}})
    .on('a[rel~="next"]',pageLink).on('link[rel~="next"]',pageLink)
    .on('title',{text(t){if(/just a moment|access denied|attention required/i.test(t.text))captcha=true}})
    .on('a[href*="/items/"]',{element(el){
      if(links.size>=200||cards.size>0)return;
      let url;
      try{url=new URL(el.getAttribute('href'),base)}catch{return}
      if(![slug+'.booth.pm','booth.pm'].includes(url.hostname))return;
      const id=url.pathname.match(/^\/(?:[a-z-]+\/)?items\/([1-9]\d{0,9})\/?$/i)?.[1];
      if(!id)return;
      const label=el.getAttribute('title')||el.getAttribute('aria-label');
      if(label)links.set(id,cleanText(label));
      const link={id,label:''};
      active=link;
      el.onEndTag(()=>{
        if(link.label.trim())links.set(id,cleanText(link.label));
        if(active===link)active=null;
      });
    },text(t){if(active&&active.label.length<350)active.label+=t.text}});
  const reader=parser.transform(response).body.getReader();
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>limit)throw new Problem('店铺页面超过读取上限。',413);
    }
  }finally{reader.cancel().catch(()=>{})}
  if(captcha)throw new Problem('BOOTH 要求云端请求进行验证。',403);
  if(!cards.size&&!excluded.size){
    for(const [id,title] of links){
      if(!title||/^(?:¥|￥|https?:)/.test(title))continue;
      const p=trimItem({id,name:title,shop:{name:cleanText(name)||slug}},slug);
      if(p)cards.set(id,p);
    }
  }
  if(!cards.size&&!excluded.size)throw new Problem('已收到页面，但未识别出商品目录。',422);
  return {list:[...cards.values()],more,excluded:excluded.size};
}

// A short, public-only edge cache prevents repeated downloads when reopening
// the same directory. Do not cache errors, private pages or user selections.
async function getDirectory(url,slug,page,report,ctx){
  const cacheURL=new URL('/cache/v3/'+slug+'/'+page,url.origin).href;
  let cached;
  try{cached=await caches.default.match(cacheURL)}catch{}
  if(cached){
    try{return await cached.json()}catch{}
  }
  const base='https://'+slug+'.booth.pm/';
  const urls=page===1?[base+'items',base]:[base+'items?page='+page,base+'items?page='+page];
  for(const [index,target] of urls.entries()){
    report(index?'连接中断，正在重试第 '+page+' 页':'正在请求 BOOTH 商品目录');
    try{
      const data=await get(target,'店铺目录',6*1024*1024,{slug,page,timeout:index?20000:12000,report});
      if(data.list.length&&ctx?.waitUntil){
        try{ctx.waitUntil(caches.default.put(cacheURL,Response.json(data,{headers:{'Cache-Control':'public, max-age=180'}})).catch(()=>{}))}catch{}
      }
      return data;
    }catch(e){
      if(index||![502,504,422].includes(e.status)&&!(page===1&&e.status===404))throw e;
      await new Promise(r=>setTimeout(r,650));
    }
  }
}
function directoryStream(url,slug,page,ctx){
  const encoder=new TextEncoder();
  let closed=false;
  const body=new ReadableStream({
    start(controller){
      const send=data=>{
        if(!closed)controller.enqueue(encoder.encode(JSON.stringify(data)+'\n'));
      };
      const report=progress=>send({progress});
      const beat=setInterval(()=>send({waiting:true}),4000);
      const done=()=>{clearInterval(beat);if(!closed)controller.close();closed=true};
      report('读取服务 v3 已连接');
      getDirectory(url,slug,page,report,ctx).then(data=>send({data}),e=>{
        send({error:e instanceof Problem?e.message:'读取服务未能完成目录解析。',status:e.status||502});
      }).finally(done);
    },
    cancel(){closed=true}
  });
  return new Response(body,{headers:{...headers,'Content-Type':'application/x-ndjson; charset=utf-8',
    'Cache-Control':'no-store, no-transform'}});
}

export default {
  async fetch(request,env,ctx){
    const url=new URL(request.url);
    if(request.method!=='GET')return unavailable('仅支持读取。',405);
    if(url.pathname==='/')return welcome(url.origin);
    if(url.search||request.headers.get('Origin')!==site)return unavailable('请在幕间手记中使用。',403);
    if(url.pathname==='/v1/status')return json({reader:'coccoc-booth',version:1,revision:3});
    const item=url.pathname.match(/^\/v1\/item\/([1-9]\d{0,9})(?:\/image\/([0-9]|[1-3][0-9]))?$/);
    const shop=url.pathname.match(/^\/v1\/(?:shop|catalog)\/([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\/([1-9]\d{0,3})$/);
    if(!item&&!shop)return unavailable('不支持的请求。',404);
    try{
      if(env.BOOTH_LIMIT){
        const {success}=await env.BOOTH_LIMIT.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'});
        if(!success)return unavailable('请求过于频繁，请稍后再试。',429);
      }
      if(item)return await product(item[1],item[2]);
      if(url.pathname.startsWith('/v1/catalog/'))return directoryStream(url,shop[1],+shop[2],ctx);
      const base='https://'+shop[1]+'.booth.pm/';
      const path=shop[2]==='1'?'':'items?page='+shop[2];
      return json({html:await get(base+path,'店铺目录',4*1024*1024)});
    }catch(e){
      return e instanceof Problem?unavailable(e.message,e.status):unavailable('读取服务暂时不可用。');
    }
  }
};
