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

function welcome(){
  return new Response('幕间手记 · BOOTH v4', { headers:{...headers,'Content-Type':'text/plain; charset=utf-8'} });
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
async function get(url,kind,limit,job=null){
  const ctrl=new AbortController();
  const wait=job?.timeout || (kind==='商品'?8500:15500);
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
        headers:{'Accept-Language':job?.locale||'ja','Accept':kind==='图片'?'image/*':kind==='商品'?'application/json':'text/html'}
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
    if(job){
      job.report(job.id?'已收到商品页，正在提取简介和价格':'已收到 BOOTH 响应，正在提取商品');
      return job.id?parseProductPage(response,job,limit):parseShopStream(response,job,limit);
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
// Read the public product page in the pasted language. A product is only
// accepted when its number matches. Embedded recommendations are not products.
const localeOf=s=>/^(ja|en|ko|zh-cn|zh-tw|zh-hans|zh-hant)$/i.test(s||'')?s.toLowerCase():'ja';
function decodeHTML(s){
  return String(s??'').replace(/&(amp|quot|lt|gt|apos|nbsp|#\d{1,7}|#x[\da-f]{1,6});/gi,(all,key)=>{
    if(key[0]!=='#')return {amp:'&',quot:'"',lt:'<',gt:'>',apos:"'",nbsp:' '}[key.toLowerCase()];
    const n=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
    return n>0&&n<=0x10ffff?String.fromCodePoint(n):all;
  });
}
function productNo(s){
  try{
    const u=new URL(s,'https://booth.pm');
    if(u.protocol==='https:'&&/^(?:[a-z0-9-]+\.)?booth\.pm$/.test(u.hostname))
      return u.pathname.match(/^\/(?:[a-z-]+\/)?items\/([1-9]\d{0,9})\/?$/i)?.[1]||'';
  }catch{}
  return '';
}
function publicShop(s){
  try{
    const u=new URL(s);
    if(/^https:\/\/[a-z0-9-]+\.booth\.pm$/.test(u.origin)&&u.pathname==='/')return u.origin+'/';
  }catch{}
  return '';
}
function itemPhotos(id,urls){
  const seen=new Map();
  for(const pic of urls){
    const original=cover(pic?.original||pic?.url||pic,id);
    if(!original)continue;
    const key=new URL(original).pathname.split('/').pop();
    const thumb=cover(pic?.resized,id)||original;
    if(!seen.has(key))seen.set(key,{thumb,original});
    else if(!original.includes('/c/'))seen.get(key).original=original;
    if(seen.size>=40)break;
  }
  return Array.from(seen.values());
}
function basicItem(d,id){
  if(String(d?.id)!==id||!cleanText(d.name))throw new Problem('商品编号或标题与页面不符。',422);
  if(d.is_adult||d.is_placeholder||/R[- ]?18\b/i.test(d.name))throw new Problem('仅支持一般公开商品。',403);
  const sku=trimItem({...d,shop:null},'');
  return {id,name:sku.title,shop:{name:cleanText(d.shop?.name,160),url:publicShop(d.shop?.url)},
    price:sku.price,variations:sku.variants,parts:[],description:String(d.description||'').trim().slice(0,48000),
    images:itemPhotos(id,Array.isArray(d.images)?d.images:[])};
}

async function parseProductPage(response,job,limit){
  const {id}=job,og={},pictures=[],parts=[],variations=[],rows=[];
  let ld=null,buffer='',card=null,canonical='',store='',shopName='',h='',section=null,insideTitle=false;
  let acc=0,owner=false;
  function structured(value,depth=0){
    if(!value||typeof value!=='object'||depth>4||ld)return;
    if(Array.isArray(value)){for(const v of value)structured(v,depth+1);return}
    const type=value['@type'];
    if([].concat(type).includes('Product')&&(!value.url||productNo(value.url)===id))ld=value;
    else structured(value['@graph'],depth+1);
  }
  function cell(selector,prop,attr){
    return {selector,handler:{
      element(el){
        const row=rows.at(-1);
        if(!row)return;
        const text=el.getAttribute(attr)||el.getAttribute('content');
        if(text)row[prop+'Attr']=text;
      },
      text(t){
        const row=rows.at(-1);
        if(row&&row[prop].length<500)row[prop]+=t.text;
      }
    }};
  }
  const rewriter=new HTMLRewriter()
    .on('title',{text(t){if(h.length<600)h+=t.text}})
    .on('link[rel="canonical"]',{element(el){canonical=el.getAttribute('href')}})
    .on('meta[property]',{element(el){
      const k=el.getAttribute('property');
      if(['og:title','og:description','og:url','og:image','product:price:amount'].includes(k))
        og[k]=decodeHTML(el.getAttribute('content'));
    }})
    .on('script[type="application/ld+json"]',{
      element(el){buffer='';el.onEndTag(()=>{try{structured(JSON.parse(buffer))}catch{}buffer=''})},
      text(t){if(buffer.length<512000)buffer+=t.text}
    })
    .on('[data-item]',{element(el){
      if(card)return;
      const data=attrJSON(el.getAttribute('data-item'));
      if(String(data?.id)===id)card=data;
    }})
    .on('a[href*=".booth.pm"]',{
      element(el){
        const url=publicShop(el.getAttribute('href'));
        owner=!!url&&!store;
        if(owner){store=url;el.onEndTag(()=>{owner=false})}
      },
      text(t){if(owner&&shopName.length<160)shopName+=t.text}
    })
    .on('img[src*="/i/"]',{element(el){if(pictures.length<120)pictures.push(el.getAttribute('src'))}})
    .on('a[href*="booth.pximg.net"]',{element(el){if(pictures.length<120)pictures.push(el.getAttribute('href'))}})
    .on('section.shop__text',{
      element(el){
        if(parts.length>=50||acc>=96000)return;
        const p={label:'',body:''};
        section=p;
        el.onEndTag(()=>{
          section=null;insideTitle=false;
          p.label=cleanText(decodeHTML(p.label),160);
          p.body=decodeHTML(p.body).trim().slice(0,16000);
          if(p.body)parts.push(p);
        });
      },
      text(t){
        if(!section||acc>=96000||!t.text)return;
        const k=insideTitle?'label':'body';
        if(section[k].length<(insideTitle?300:16000)){section[k]+=t.text;acc+=t.text.length}
      }
    })
    .on('section.shop__text h2',{element(el){insideTitle=true;el.onEndTag(()=>{insideTitle=false})}})
    .on('section.shop__text br',{element(){if(section&&section.body.length<16000)section.body+='\n'}})
  ;
  const variationRow={
      element(el){
        const row={id:el.getAttribute('data-variation-id')||'',name:'',price:'',text:''};
        rows.push(row);
        el.onEndTag(()=>{
          rows.pop();
          row.name=row.nameAttr||row.name;
          row.price=row.priceAttr||row.price;
          if(!row.name||variations.length>=100)return;
          const name=cleanText(decodeHTML(row.name));
          const prices=decodeHTML(row.price||row.text).normalize('NFKC').match(/¥\s*[\d,]+|[\d,]+\s*円|無料/g)||[];
          const price=prices.length===1?prices[0]:cleanText(row.price);
          if(name&&price)variations.push({name,price,id:row.id});
        });
      },
      text(t){const r=rows.at(-1);if(r&&r.text.length<1000)r.text+=t.text}
    };
  rewriter.on('li',variationRow).on('div.variation-item',variationRow)
    .on('div[data-variation-id]:not(.variation-item)',variationRow);
  for(const {selector,handler} of [
    cell('.variation-name','name','data-variation-name'),
    cell('.variation__name','name','data-variation-name'),
    cell('[data-variation-name]:not(.variation-name):not(.variation__name)','name','data-variation-name'),
    cell('.variation-price','price','data-variation-price'),
    cell('.variation__price','price','data-variation-price'),
    cell('[data-variation-price]:not(.variation-price):not(.variation__price)','price','data-variation-price')
  ])rewriter.on(selector,handler);
  const reader=rewriter.transform(response).body.getReader();
  let size=0;
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>limit)throw new Problem('商品页面超过读取上限。',413);
    }
  }finally{reader.cancel().catch(()=>{})}
  const denied=/just a moment|access denied|attention required|年齢確認|年齡確認|年龄确认/i.test(h);
  if(denied||card?.is_adult||card?.is_placeholder)throw new Problem('BOOTH 需要验证，未提取商品。',403);
  const refs=[canonical,og['og:url'],ld?.url].map(productNo).filter(Boolean);
  if(refs.some(n=>n!==id))throw new Problem('返回了其他商品的页面。',409);
  if(!refs.length&&!card&&!ld)throw new Problem('未找到公开的商品资料。',422);
  const pageTitle=String(og['og:title']||decodeHTML(h)).replace(/\s+-\s+BOOTH\s*$/i,'');
  const brand=ld?.brand,shop=card?.shop||{};
  const name=ld?.name||card?.name||pageTitle.replace(/\s+-\s+[^\n]*?$/,'');
  const byline=pageTitle.startsWith(name+' - ')?pageTitle.slice(name.length+3):'';
  const offers=[].concat(ld?.offers||[]).filter(Boolean);
  const result=basicItem({id,name,
    shop:{name:shop.name||brand?.name||(typeof brand==='string'?brand:'')||byline||decodeHTML(shopName),
      url:publicShop(shop.url)||publicShop(brand?.url)||store},
    description:card?.description||ld?.description||og['og:description']||'',
    price:card?.price??offers[0]?.price??offers[0]?.lowPrice??og['product:price:amount']??'',
    variations:card?.variations??card?.variants??card?.item_variations,
    images:[].concat(card?.images||[],ld?.image||[],og['og:image']||[],pictures)
  },id);
  result.parts=parts;
  if(variations.length>result.variations.length||variations.length===result.variations.length&&result.variations.some(v=>!v.name)){
    result.variations=variations;
  }
  if(!result.variations.length&&offers.length>1){
    result.variations=trimItem({id,name,variations:offers},'').variants;
  }
  return result;
}

async function lookupProduct(id,locale,report){
  const base='https://booth.pm/'+locale+'/items/'+id;
  report('正在请求 BOOTH 公开商品页');
  try{
    return await get(base,'商品页',4*1024*1024,{id,locale,report,timeout:13000});
  }catch(pageError){
    // No alternate fetch on access restrictions, rate limits or mismatched IDs.
    if(![502,504,422,413].includes(pageError.status))throw pageError;
    report('网页资料不完整，正在获取商品基本信息');
    let raw;
    try{raw=await get(base+'.json','商品',2*1024*1024)}
    catch(error){
      if([403,429].includes(error.status))throw error;
      throw new Problem(pageError.message+' 商品基本信息也未能返回。',pageError.status);
    }
    let d;
    try{d=JSON.parse(raw)}catch{throw new Problem('BOOTH 未返回有效商品资料。',422)}
    return {...basicItem(d,id),warning:'已读取基本资料，正文可能不完整。'};
  }
}

// Only remember validated public cover URLs. Never accept a URL from the client.
async function productData(origin,id,locale,ctx,report){
  const result=await lookupProduct(id,locale,report);
  if(result.images.length&&ctx?.waitUntil){
    const key=origin+'/cache/v4/covers/'+locale+'/'+id;
    try{ctx.waitUntil(caches.default.put(key,Response.json(result.images.map(p=>p.original),
      {headers:{'Cache-Control':'public, max-age=300'}})).catch(()=>{}))}catch{}
  }
  return {...result,revision:4,images:result.images.map(({thumb})=>({thumb}))};
}
async function productImage(origin,id,index,locale){
  const key=origin+'/cache/v4/covers/'+locale+'/'+id;
  let urls;
  try{urls=await (await caches.default.match(key))?.json()}catch{}
  if(!Array.isArray(urls)){
    const result=await lookupProduct(id,locale,()=>{});
    urls=result.images.map(p=>p.original);
  }
  const src=cover(urls[Number(index)],id);
  if(!src)throw new Problem('未找到该封面，请重新获取商品。',404);
  return get(src,'图片',12*1024*1024);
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
function readerStream(task){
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
      report('读取服务 v4 已连接');
      task(report).then(data=>send({data}),e=>{
        send({error:e instanceof Problem?e.message:'读取服务未能完成解析。',status:e.status||502});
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
    if(url.pathname==='/')return welcome();
    if(url.search||request.headers.get('Origin')!==site)return unavailable('请在幕间手记中使用。',403);
    if(url.pathname==='/v1/status')return json({reader:'coccoc-booth',version:1,revision:4});
    const item=url.pathname.match(/^\/v1\/item\/([1-9]\d{0,9})(?:\/image\/([0-9]|[1-3][0-9]))?$/);
    const shop=url.pathname.match(/^\/v1\/(?:shop|catalog)\/([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\/([1-9]\d{0,3})$/);
    if(!item&&!shop)return unavailable('不支持的请求。',404);
    try{
      if(env.BOOTH_LIMIT){
        const {success}=await env.BOOTH_LIMIT.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'});
        if(!success)return unavailable('请求过于频繁，请稍后再试。',429);
      }
      if(item){
        const locale=localeOf(request.headers.get('Accept-Language'));
        if(item[2]!==undefined)return await productImage(url.origin,item[1],item[2],locale);
        const read=report=>productData(url.origin,item[1],locale,ctx,report);
        if(request.headers.get('Accept')?.includes('application/x-ndjson'))return readerStream(read);
        return json(await read(()=>{}));
      }
      if(url.pathname.startsWith('/v1/catalog/'))return readerStream(report=>getDirectory(url,shop[1],+shop[2],report,ctx));
      const base='https://'+shop[1]+'.booth.pm/';
      const path=shop[2]==='1'?'':'items?page='+shop[2];
      return json({html:await get(base+path,'店铺目录',4*1024*1024)});
    }catch(e){
      return e instanceof Problem?unavailable(e.message,e.status):unavailable('读取服务暂时不可用。');
    }
  }
};
