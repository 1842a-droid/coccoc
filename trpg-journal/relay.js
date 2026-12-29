'use strict';
const relayStorage='interlude:booth-relay';
const defaultRelay='https://coccoc-booth.18163163042a.workers.dev';
const deployBooth='https://deploy.workers.cloudflare.com/?url=https://github.com/1842a-droid/coccoc/tree/main/worker';
function relayOrigin(value){
  let raw=String(value||'').trim();
  if(!raw)return '';
  if(!raw.includes('://'))raw='https://'+raw;
  let url;
  try{url=new URL(raw)}catch{throw Error('请填写完整的 Worker 地址。')}
  if(url.protocol!=='https:'||url.port||url.username||url.password||url.search||url.hash||url.pathname!=='/'||
    !/^[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/i.test(url.hostname))
    throw Error('请填入 https://名称.账号.workers.dev ，无需添加路径或密钥。');
  return url.origin;
}
function loadRelay(){
  try{return relayOrigin(localStorage.getItem(relayStorage)??defaultRelay)}catch{return defaultRelay}
}
let boothRelay=loadRelay();

const shopVersions=new WeakMap();

function readShopResult(packet,slug){
  if(!Array.isArray(packet?.list)||packet.list.length>200)throw Error('店铺目录格式不正确。');
  const list=[],seen=new Set();
  for(const p of packet.list){
    if(!p||!/^[1-9]\d{0,9}$/.test(p.id)||p.shopId!==slug||typeof p.title!=='string'||
       !p.title.trim()||seen.has(String(p.id))||/R[- ]?18\b/i.test(p.title))continue;
    seen.add(String(p.id));
    list.push({id:String(p.id),title:p.title.slice(0,350),shop:String(p.shop||slug).slice(0,160),
      shopId:slug,category:String(p.category||'').slice(0,80),price:String(p.price??'').slice(0,80),
      variants:boothVariants({variants:Array.isArray(p.variants)?p.variants.slice(0,100):[]})});
  }
  const excluded=Number.isSafeInteger(packet.excluded)?packet.excluded:0;
  if(!list.length&&!excluded)throw Error('目录未返回商品。');
  return {list,more:packet.more===true,excluded};
}

async function readDirectoryResponse(response,announce){
  if(!response.body||!response.headers.get('content-type')?.includes('application/x-ndjson'))
    throw Error('请确认 Worker 已更新到 v3。');
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let text='',bytes=0;
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      bytes+=value.byteLength;
      if(bytes>4*1024*1024)throw Error('目录超过单页大小上限。');
      text+=decoder.decode(value,{stream:true});
      const lines=text.split('\n');
      text=lines.pop();
      for(const line of lines){
        if(!line.trim())continue;
        const event=JSON.parse(line);
        if(event.error){
          const error=Error(String(event.error).slice(0,160));
          error.status=Number(event.status)||502;
          throw error;
        }
        if(event.data)return event.data;
        if(event.progress)announce(String(event.progress).slice(0,120));
      }
    }
    throw Error('目录传输提前结束。');
  }finally{reader.cancel().catch(()=>{})}
}

async function requestRelay(origin,path,signal){
  const cancel=new AbortController(),stop=()=>cancel.abort();
  if(signal?.aborted)throw Error('已取消');
  signal?.addEventListener('abort',stop,{once:true});
  const directory=path.startsWith('/catalog/'),legacy=path.startsWith('/shop/');
  let stage='',received=false;
  const announce=info=>{stage=info;const el=id('readerProgress');if(el&&!signal?.aborted)el.textContent=info+'…'};
  const timeout=setTimeout(stop,path==='/status'?10000:directory?49000:legacy?42000:37000);
  try{
    const res=await fetch(origin+'/v1'+path,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',
      redirect:'error',cache:'no-store',signal:cancel.signal});
    received=true;
    if(!res.ok){
      let problem;
      try{problem=(await res.json())?.error}catch{}
      const err=Error(typeof problem==='string'?problem.slice(0,170):'读取服务返回 HTTP '+res.status+'。');
      err.status=res.status;
      if(err.message.includes('要求跳转、登录或验证'))err.message='云端收到跳转或拒绝访问，未取得公开资料。';
      throw err;
    }
    if(directory)return await readDirectoryResponse(res,announce);
    if(legacy)announce('正在接收旧版 Worker 返回的店铺整页');
    if(path.includes('/image/'))return await res.blob();
    if(!res.headers.get('content-type')?.includes('application/json'))throw Error('地址未运行手记的 BOOTH 服务。');
    return await res.json();
  }catch(e){
    if(signal?.aborted)throw Error('已取消');
    if(cancel.signal.aborted){
      if(path==='/status')throw Error('连接读取服务超时，请切换网络。');
      if(legacy)throw Error('旧版 Worker 读取整页超时，请将读取服务更新到 v3。');
      if(directory)throw Error(!received?'目录请求没有收到 Worker 响应。':(stage||'接收目录')+'时连接超时。');
      throw Error(path.includes('/image/')?'接收封面超时。':'接收商品资料超时。');
    }
    if(e.name==='TypeError')throw Error('无法连接读取服务，请核对 Worker 地址、部署状态及当前网络。');
    if(e.name==='SyntaxError')throw Error('读取服务返回格式不正确，请核对部署版本。');
    throw e;
  }finally{clearTimeout(timeout);signal?.removeEventListener('abort',stop)}
}
function relayItem(d,no){
  if(d?.id!==no||typeof d.name!=='string'||!d.name||d.is_adult||d.is_placeholder)throw Error('商品资料不完整。');
  const template=document.createElement('template');
  template.innerHTML=typeof d.html==='string'?d.html:'';
  const root=template.content,parts=[];
  for(const el of root.querySelectorAll('section.shop__text')){
    const h=el.querySelector('h2'),label=h?.textContent.trim()||'';
    h?.remove();
    for(const b of el.querySelectorAll('br'))b.replaceWith('\n');
    const body=el.textContent.trim();
    if(body)parts.push({label,body:body.slice(0,16000)});
  }
  return {
    id:no,title:d.name,shop:String(d.shop?.name||''),shopId:parseShop(d.shop?.url),
    price:d.price??'',summary:String(d.description||''),variants:boothVariants(d,root),parts,
    warning:!d.html?'未能读取商品正文，已保留基本资料。':'',
    images:Array.isArray(d.images)?d.images.slice(0,40).map(p=>({thumb:String(p?.thumb||'')})):[]
  };
}
function relayShop(slug,page,source,offline=false){
    const base='https://'+slug+'.booth.pm/';
    const template = document.createElement('template');
    template.innerHTML = source;
    const root = template.content,
      list = [],
      seen = new Set();
    let excluded = 0;
    const cards = root.querySelectorAll('[data-item]');
    const owner=parseShop(root.querySelector('link[rel="canonical"]')?.getAttribute('href')||root.querySelector('[property="og:url"]')?.content);
    if(owner&&owner!==slug)throw Error('店铺网址和复制的页面不一致。');
    for (const card of cards) {
      let p;
      try {
        p = JSON.parse(card.getAttribute('data-item'));
      } catch {
        continue;
      }
      const id = String(p?.id);
      if (
        !/^[1-9]\d{0,9}$/.test(id) ||
        !p.name ||
        seen.has(id) ||
        (p.shop?.url && parseShop(p.shop.url)!==slug)
      )
        continue;
      seen.add(id);
      if (p.is_adult || p.is_placeholder || /R[- ]?18\b/i.test(p.name)) {
        excluded++;
        continue;
      }
      list.push({
        id,
        title: String(p.name).slice(0, 350),
        shop: String(p.shop?.name || slug).slice(0, 160),
        price: String(p.price ?? '').slice(0, 80),
        variants: boothVariants(p),
        category: String(p.category?.name?.ja || p.category?.name?.en || '').slice(0, 80),
        shopId: slug,
      });
    }
    // Copied selections often omit data-item but retain links to the products.
    const shop=(root.querySelector('h1')?.textContent.trim()||root.querySelector('title')?.textContent.replace(/\s*-\s*BOOTH\s*$/i,'').trim()||list[0]?.shop||slug).slice(0,160);
    const numberOf=a=>{
      try{
        const u=new URL(a.getAttribute('href'),base);
        if(![slug+'.booth.pm','booth.pm'].includes(u.hostname))return '';
        return parseNo(u.href);
      }catch{return ''}
    };
    for(const anchor of root.querySelectorAll('a[href*="/items/"]')){
      const id=numberOf(anchor);
      if(!id||seen.has(id))continue;
      let card=anchor;
      for(let i=0;i<6&&card.parentElement;i++){
        const row=card.parentElement;
        if(row.matches('body,html,main')||row.childElementCount>25)break;
        const links=Array.from(row.querySelectorAll('a[href*="/items/"]'));
        if(links.length>10||links.some(a=>numberOf(a)&&numberOf(a)!==id))break;
        card=row;
        if(row.matches('li,article,[data-item]'))break;
      }
      const text=card.textContent.normalize('NFKC').trim();
      if(/R[- ]?18\b/i.test(text)){seen.add(id);excluded++;continue}
      const title=Array.from(card.querySelectorAll('a[href*="/items/"]')).filter(a=>numberOf(a)===id)
        .map(a=>a.textContent.trim()).find(t=>t&&!/^(¥|￥|https?:)/.test(t))||
        anchor.getAttribute('title')||anchor.querySelector('img')?.alt||anchor.textContent.trim();
      if(!title||/^https?:/i.test(title))continue;
      const price=text.match(/¥\s*\d[\d,]*(?:\s*[~〜～-]\s*¥?\s*\d[\d,]*)?|\d[\d,]*\s*円|無料/)?.[0]||'';
      list.push({id,title:title.slice(0,350),shop,shopId:slug,price,variants:[],category:/TRPG/i.test(text)?'TRPG':''});
      seen.add(id);
    }
    if(!seen.size)throw Error('未识别到带编号的商品。请全选网页后复制，或导入保存的 HTML / MHTML 文件。');
    if(offline)return {list,more:false,excluded};
    const next = root.querySelector('a[rel~="next"]')?.getAttribute('href');
    let more = false;
    if (next) {
      const u = new URL(next, base);
      if (u.origin !== new URL(base).origin || Number(u.searchParams.get('page')) !== page + 1)
        throw Error('店铺分页格式已变化，请检查下一页。');
      more = true;
    }
    return { list, more, excluded };
  }

async function relayReader(path,signal){
  const progress=id('readerProgress'),image=path.includes('/image/'),shop=path.startsWith('/shop/');
  if(progress){
    progress.textContent='正在读取'+(image?'封面':shop?'店铺目录':'商品资料和正文')+'…';
    progress.hidden=false;
  }
  try{
    const origin=boothRelay;
    const known=signal&&shopVersions.get(signal);
    let revision=known?.origin===origin?known.revision:0;
    if(shop&&(path.endsWith('/1')||!revision)){
      if(progress)progress.textContent='正在连接读取服务…';
      const state=await requestRelay(origin,'/status',signal);
      if(state?.reader!=='coccoc-booth'||state.version!==1)throw Error('读取服务地址或版本不正确。');
      revision=Number(state.revision)||1;
      if(signal)shopVersions.set(signal,{origin,revision});
      if(progress)progress.textContent='服务 v'+revision+' 已连接，正在读取店铺目录…';
    }
    if(shop&&revision>=3){
      const packet=await requestRelay(origin,path.replace('/shop/','/catalog/'),signal);
      return readShopResult(packet,path.split('/')[2]);
    }
    const data=await requestRelay(origin,path,signal);
    if(image)return data;
    const [,kind,ref,page]=path.split('/');
    if(kind==='shop')return relayShop(ref,Number(page),data?.html||'');
    return relayItem(data,ref);
  }finally{if(progress)progress.hidden=true}
}

function openReaderSettings(address=boothRelay,parentSignal){
  if(id('relayPanel'))return;
  if(!box.open)setDrawer(false);
  const panel=document.createElement('dialog'),life=new AbortController();
  panel.id='relayPanel';
  panel.setAttribute('aria-labelledby','relayHeading');
  panel.innerHTML='<div class="modalHead"><h2 id="relayHeading">BOOTH 导入设置</h2>'+
    '<button type="button" class="icon" aria-label="关闭" id="relayClose">'+icon('x')+'</button></div>'+
    '<div class="translatorBody stack">'+
    '<p class="sub">手记已提供默认读取服务，粘贴 BOOTH 链接即可导入。手机和电脑都无需安装扩展。</p>'+
    field('读取服务地址',input('relayURL',address,'https://名称.账号.workers.dev','inputmode="url" spellcheck="false" autocomplete="off"'))+
    '<button type="button" id="relayDefault" class="link">恢复默认地址</button>'+
    '<p class="sub">只向该地址请求公开的商品、封面或店铺目录。自定义地址仅保存在当前浏览器，请只连接可信服务。</p>'+
    '<details><summary>使用自己的 Worker 或油猴脚本</summary><div class="sub">'+
    '登录 Cloudflare 后，<a class="linkout" href="'+deployBooth+'" target="_blank" rel="noopener noreferrer">部署 BOOTH 服务 ↗</a>。部署完成后打开生成的 workers.dev 网址，点击「在幕间手记中启用」，也可以直接把地址填到上方。'+
    '<br>已有油猴时可以继续使用<a class="linkout" href="./booth-reader.user.js" target="_blank" rel="noopener">读取脚本 ↗</a>。也可从文件或文本手动导入。</div></details>'+
    '<div class="sub" id="relayMessage" role="status"></div></div>'+
    '<div class="translatorFoot formEnd"><button class="link" id="relayOff">停用服务</button>'+
    '<button class="primary" id="relayConnect">连接并保存</button></div>';
  document.body.append(panel);
  const url=id('relayURL'),status=id('relayMessage'),connect=id('relayConnect'),off=id('relayOff');
  off.hidden=!boothRelay;
  const resetURL=id('relayDefault');
  url.oninput=()=>{resetURL.hidden=url.value.trim().replace(/\/+$/,'')===defaultRelay};
  resetURL.onclick=()=>{url.value=defaultRelay;url.oninput();status.textContent='已填入默认地址，点击「连接并保存」即可启用。'};
  url.oninput();
  function close(){life.abort();panel.close();panel.remove()}
  parentSignal?.addEventListener('abort',close,{once:true,signal:life.signal});
  function commit(origin,revision){
    try{
      if(origin===defaultRelay)localStorage.removeItem(relayStorage);
      else localStorage.setItem(relayStorage,origin);
    }catch{throw Error('无法保存地址，请允许浏览器存储。')}
    boothRelay=origin;
    close();
    document.dispatchEvent(new Event('interlude:booth-change'));
    toast(origin?'已连接 BOOTH 读取服务 v'+revision+(revision<3?'，建议更新到 v3。':'。'):'已停用服务，可使用脚本或手动导入。');
  }
  off.onclick=()=>{try{commit('')}catch(e){status.textContent=e.message}};
  panel.oncancel=e=>{e.preventDefault();close()};
  id('relayClose').onclick=close;
  connect.onclick=async()=>{
    try{
      const origin=relayOrigin(url.value);
      if(!origin)throw Error('请先填写 Worker 地址。');
      connect.disabled=url.disabled=off.disabled=resetURL.disabled=true;
      status.textContent='正在连接读取服务…';
      const response=await requestRelay(origin,'/status',life.signal);
      if(response?.reader!=='coccoc-booth'||response.version!==1)throw Error('请使用幕间手记专用的 BOOTH 服务。');
      if(!life.signal.aborted)commit(origin,Number(response.revision)||1);
    }catch(e){status.textContent=e.message}
    finally{connect.disabled=url.disabled=off.disabled=resetURL.disabled=false}
  };
  url.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();connect.click()}};
  panel.showModal();
}
function setupRelayLink(){
  if(!location.hash.startsWith('#booth-reader='))return;
  const raw=new URLSearchParams(location.hash.slice(1)).get('booth-reader');
  history.replaceState(null,'',location.pathname+location.search);
  try{openReaderSettings(relayOrigin(raw))}catch(e){toast(e.message)}
}
