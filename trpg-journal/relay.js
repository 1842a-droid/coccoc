'use strict';
// Fixed application endpoint. Nothing in the URL, storage or an imported file can override it.
const boothRelay='https://coccoc-booth.18163163042a.workers.dev';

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

async function readReaderStream(response,announce,kind){
  if(!response.body||!response.headers.get('content-type')?.includes('application/x-ndjson'))
    throw Error('BOOTH 暂未返回有效数据。');
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let text='',bytes=0;
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      bytes+=value.byteLength;
      if(bytes>4*1024*1024)throw Error(kind+'超过大小上限。');
      text+=decoder.decode(value,{stream:true});
      const lines=text.split('\n');
      text=lines.pop();
      for(const line of lines){
        if(!line.trim())continue;
        const event=JSON.parse(line);
        if(event.error){
          throw boothFailure(Number(event.status)||502,kind,event.error);
        }
        if(event.data)return event.data;
        if(event.progress)announce(String(event.progress).slice(0,120));
      }
    }
    throw Error(kind+'传输提前结束。');
  }finally{reader.cancel().catch(()=>{})}
}

// A 403 in the relay protocol can also represent a redirect, a page gate,
// or the relay's own checks. Display only recognized causes, never raw bodies.
function boothFailure(status,kind,reason=''){
  const detail=typeof reason==='string'?reason.slice(0,240):'';
  let message='',stop=false;
  if(status===403||status===401){
    const refused=detail.match(/^BOOTH 拒绝了云端的(商品页|商品|店铺目录|图片)请求（HTTP (403|401)）/);
    const moved=detail.match(/^BOOTH (商品页|商品|店铺目录|图片)跳到其他页面（HTTP (30[12378])）/);
    const resource=name=>({商品页:'商品页',商品:'商品 JSON 接口',店铺目录:'店铺目录',图片:'封面'})[name];
    if(refused){
      message='BOOTH 的'+resource(refused[1])+'拒绝了云端请求（HTTP '+refused[2]+'）。';
      stop=refused[2]==='401';
    }else if(moved){
      message='BOOTH 的'+resource(moved[1])+'发生跳转（HTTP '+moved[2]+'），未继续读取。';
      stop=true;
    }else if(detail.includes('请在幕间手记中使用')){
      message='手记的读取服务未通过来源校验，请从手记主页重新打开。';
      stop=true;
    }else if(detail.includes('仅支持一般公开商品')){
      message='该商品未通过公开商品检查，无法自动导入。';
      stop=true;
    }else if(detail.includes('需要验证')||detail.includes('进行验证')){
      message='BOOTH 页面要求验证或限制了公开展示。';
      stop=true;
    }else{
      message=kind+'请求被拒绝（HTTP '+status+'），未返回具体原因。';
    }
  }else if(status===429)message='请求过于频繁，请稍后再试。';
  else if(status===404)message='没有找到公开的'+kind+'。';
  else if(status===504)message=kind+'读取超时。';
  else if(status===422)message='已收到页面，但无法识别'+kind+'。';
  else message=kind+'获取失败（HTTP '+status+'）。';
  const e=Error(message);
  e.status=status;
  e.stop=stop;
  return e;
}
async function requestRelay(path,signal,locale='ja'){
  const cancel=new AbortController(),stop=()=>cancel.abort();
  if(signal?.aborted)throw Error('已取消');
  signal?.addEventListener('abort',stop,{once:true});
  const directory=path.startsWith('/catalog/');
  let stage='',received=false;
  const announce=info=>{
    if(!/^(?:正在|连接中断|已收到|网页资料)/.test(info)||/https?:|workers\.dev/i.test(info))return;
    stage=info;const el=id('readerProgress');if(el&&!signal?.aborted)el.textContent=info+'…';
  };
  const item=path.startsWith('/item/'),photo=item&&path.includes('/image/'),detail=item&&!photo;
  const headers=item?{'Accept-Language':locale}:{};
  if(detail)headers.Accept='application/x-ndjson, application/json';
  let timeout=setTimeout(stop,directory?46000:detail?27000:18000);
  try{
    const res=await fetch(boothRelay+'/v1'+path,{headers,mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',
      redirect:'error',cache:'no-store',signal:cancel.signal});
    received=true;
    if(detail){
      clearTimeout(timeout);
      timeout=setTimeout(stop,30000);
    }
    if(!res.ok){
      let reason='';
      if(res.headers?.get('content-type')?.includes('application/json')){
        try{reason=(await res.json())?.error}catch{}
      }
      throw boothFailure(res.status,directory?'店铺目录':photo?'封面':'商品资料',reason);
    }
    if(directory||detail&&res.headers.get('content-type')?.includes('application/x-ndjson'))
      return await readReaderStream(res,announce,directory?'目录':'商品资料');
    if(path.includes('/image/'))return await res.blob();
    if(!res.headers.get('content-type')?.includes('application/json'))throw Error('没有收到有效的商品资料。');
    return await res.json();
  }catch(e){
    if(signal?.aborted)throw Error('已取消');
    if(cancel.signal.aborted){
      if(directory)throw Error((stage||'读取店铺目录')+'时连接超时。');
      if(photo)throw Error('封面读取超时，已保留商品资料。');
      throw Error(!received?'读取商品资料超时。':(stage||'接收商品资料')+'时连接超时。');
    }
    if(e.name==='TypeError')throw Error('暂时无法获取 BOOTH 资料，请检查网络。');
    if(e.name==='SyntaxError')throw Error('返回的 BOOTH 资料不完整。');
    throw e;
  }finally{clearTimeout(timeout);signal?.removeEventListener('abort',stop)}
}
function relayItem(d,no){
  if(d?.id!==no||typeof d.name!=='string'||!d.name||d.is_adult||d.is_placeholder)throw Error('商品资料不完整。');
  if(d.revision>=4){
    const parts=Array.isArray(d.parts)?d.parts.slice(0,50).map(p=>({
      label:String(p?.label||'').slice(0,160),body:String(p?.body||'').slice(0,16000)
    })).filter(p=>p.body):[];
    return {
      id:no,title:d.name.slice(0,350),shop:String(d.shop?.name||'').slice(0,160),shopId:parseShop(d.shop?.url),
      summary:String(d.description||'').slice(0,48000),price:d.price??'',parts,variants:boothVariants(d),
      images:Array.isArray(d.images)?d.images.slice(0,40).map(p=>({thumb:String(p?.thumb||'')})):[],
      warning:typeof d.warning==='string'?d.warning:''
    };
  }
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

async function relayReader(path,signal,locale='ja'){
  const product=path.match(/^\/item\/([1-9]\d{0,9})(?:\/image\/([0-9]|[1-3][0-9]))?$/);
  const shop=path.match(/^\/shop\/([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\/([1-9]\d{0,3})$/);
  if(!product&&!shop)throw Error('BOOTH 链接格式有误。');
  const image=product?.[2]!==undefined;
  const progress=id('readerProgress');
  if(progress){
    progress.textContent='正在读取'+(image?'封面':shop?'店铺目录':'商品资料')+'…';
    progress.hidden=false;
  }
  try{
    if(shop){
      const packet=await requestRelay('/catalog/'+shop[1]+'/'+shop[2],signal);
      return readShopResult(packet,shop[1]);
    }
    const data=await requestRelay(path,signal,locale);
    return image?data:relayItem(data,product[1]);
  }finally{if(progress)progress.hidden=true}
}
