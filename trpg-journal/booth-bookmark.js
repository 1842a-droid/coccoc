async function takeBoothPage(){
  const D=document,L=location,H=L.hostname;
  const ok=/^([a-z0-9-]+\.)?booth\.pm$/.test(H)&&L.protocol==='https:';
  if(!ok)return alert('请在已打开的 BOOTH 公开商品页或店铺中使用书签。');
  const path=L.pathname.replace(/^\/(ja|en|ko|zh-cn|zh-tw|zh-hans|zh-hant)(?=\/|$)/i,'');
  const id=path.match(/^\/items\/([1-9]\d{0,9})\/?$/)?.[1];
  const shop=H.endsWith('.booth.pm')?H.split('.')[0]:'';
  const one=(s,r=D)=>r.querySelector(s),all=(s,r=D)=>Array.from(r.querySelectorAll(s));
  const txt=e=>(e?.innerText||e?.textContent)?.trim()||'',meta=k=>one('meta[property="og:'+k+'"]')?.content||'';
  const clean=(s,n=350)=>String(s?.ja||s?.en||(typeof s==='string'||typeof s==='number'?s:'')).trim().slice(0,n);
  const adult=/R[- ]?18\b/i;
  const price=s=>String(s||'').normalize('NFKC').match(/¥\s*[\d,]+(?:\s*[~〜-]\s*¥?\s*[\d,]+)?|[\d,]+\s*円|無料/)?.[0]||'';
  const send=data=>{
    let value=encodeURIComponent(JSON.stringify(data));
    if(value.length>185000)return alert('这一页资料过长，请改用保存网页导入。');
    L.assign('https://1842a-droid.github.io/coccoc/trpg-journal/index.html?v=55#booth-page='+value);
  };
  if(/年齢確認|年龄确认|年齡確認|Just a moment|Access denied/i.test(D.title))return alert('请在公开的 BOOTH 商品或店铺页面使用。');
  if(id){
    let p={},card={};
    for(const e of all('script[type="application/ld+json"]')){
      try{
        const obj=JSON.parse(e.textContent);
        const hit=[].concat(obj?.['@graph']||obj).find(v=>v?.['@type']==='Product'&&(!v.url||new URL(v.url,L.href).pathname.endsWith('/items/'+id)));
        if(hit){p=hit;break;}
      }catch{}
    }
    for(const el of all('[data-item]')){
      try{const v=JSON.parse(el.dataset.item);if(String(v.id)===id){card=v;break;}}catch{}
    }
    const heading=meta('title')||D.title;
    const title=clean(p.name||card.name||txt(one('.item-name,.item__name')||one('h2'))||heading.replace(/ - [^-]+ - BOOTH$/i,''));
    if(!title||adult.test(title)||card.is_adult||card.is_placeholder||!(p.name||card.name||one('section.shop__text,.variation-name,.item-name')||meta('type').includes('product')))return alert('未识别到一般公开商品。请等商品显示后再点书签。');
    const a=all('a[href*=".booth.pm"]').find(e=>/^https:\/\/[a-z0-9-]+\.booth\.pm\/$/i.test(e.href)&&txt(e));
    const by=clean(card.shop?.name||p.brand?.name||(typeof p.brand==='string'?p.brand:'')||txt(a)||heading.replace(title,'').replace(/^ - | - BOOTH$/g,''),160);
    const store=card.shop?.url||p.brand?.url||a?.href||'';
    const slug=String(store).match(/^https:\/\/([a-z0-9-]+)\.booth\.pm/i)?.[1]||shop;
    const parts=[];
    let limit=11500;
    for(const e of all('section.shop__text').slice(0,40)){
      if(limit<=0)break;
      const label=txt(one('h2',e)).slice(0,140);
      let body=txt(e);
      if(label&&body.startsWith(label))body=body.slice(label.length).trim();
      if(body){parts.push({label,body:body.slice(0,limit)});limit-=body.length;}
    }
    const variants=[];
    for(const row of all('li,.variation-item,[data-variation-id]').slice(0,400)){
      const name=one('.variation-name,.variation__name,[data-variation-name]',row);
      if(row.querySelectorAll('.variation-name,.variation__name,[data-variation-name]').length>1)continue;
      const lines=txt(row).split(/\n+/).map(t=>t.trim()).filter(Boolean);
      const k=lines.findIndex(t=>/^(ダウンロード商品|下载商品|下載商品|数字商品|数位商品|數位商品|Digital|Download|倉庫から発送|自宅から発送)/i.test(t));
      if(!name&&k<0)continue;
      const label=clean(name?.dataset.variationName||txt(name)||(k>0?lines[k-1]:''),200);
      const tag=one('.variation-price,.variation__price,[data-variation-price],.price,[itemprop="price"]',row);
      const amount=tag?.dataset.variationPrice||tag?.getAttribute('content')||price(txt(tag))||price(lines.slice(Math.max(0,k)).join(' '));
      if(amount&&variants.length<80)variants.push({id:row.dataset.variationId||'',name:label,price:clean(amount,40)});
    }
    const raw=card.variations||card.variants||card.item_variations;
    const source=Array.isArray(raw)&&raw.length>variants.length?raw:variants;
    const offers=[].concat(p.offers||[]);
    const versions=(source.length?source:offers).slice(0,80).map(v=>({id:clean(v?.id,60),name:clean(v?.name||v?.variation_name,200),price:clean(v?.price?.amount??v?.price??v?.price_jpy,40)}));
    const images=[];
    for(const u of [].concat(p.image||[],meta('image'),all('a[href*="booth.pximg.net"],img[src*="booth.pximg.net"]').map(e=>e.href||e.currentSrc||e.src))){
      const url=String(u?.url||u);
      if(/^https:\/\/booth\.pximg\.net\/[\w./-]+\.(?:jpg|jpeg|png|webp|gif)$/i.test(url)&&url.includes('/i/'+id+'/')&&url.length<500&&!images.includes(url)&&images.length<12)images.push(url);
    }
    const summary=clean(card.description||p.description||meta('description'),4000);
    return send({id,title,shop:by,slug,summary,parts,variants:versions,price:clean(card.price??offers[0]?.price??offers[0]?.lowPrice,60),images});
  }
  if(!shop||!/^\/?(items\/?)?$/.test(path))return alert('请打开 BOOTH 商品页或店铺首页再使用。');
  const list=new Map(),skip=new Set();
  let owner=txt(one('h1'))||D.title.replace(/ - BOOTH$/i,'');
  function collect(doc){
  for(const e of all('[data-item]',doc)){
    try{
      const v=JSON.parse(e.dataset.item),n=String(v.id);
      if(!/^[1-9]\d{0,9}$/.test(n)||!v.name||list.size>=100)continue;
      if(v.is_adult||v.is_placeholder||adult.test(v.name)||v.shop?.url&&new URL(v.shop.url).hostname!==H){skip.add(n);continue;}
      owner=v.shop?.name||owner;
      list.set(n,{id:n,title:clean(v.name),price:clean(v.price,60),category:clean(v.category?.name,50)});
    }catch{}
  }
  for(const a of all('a[href*="/items/"]',doc)){
    let u;try{u=new URL(a.getAttribute("href"),L.href);}catch{continue;}
    const n=u.pathname.match(/^\/(?:[a-z-]+\/)?items\/([1-9]\d{0,9})\/?$/i)?.[1];
    if(!n||![H,'booth.pm'].includes(u.hostname)||list.has(n)||skip.has(n)||list.size>=100)continue;
    const title=clean(txt(a)||one('img',a)?.alt||a.title);
    const row=txt(a.closest('li,article,.item-card,.shop-item')||a.parentElement);
    if(title&&!adult.test(title+row)&&!/^https?:/i.test(title))list.set(n,{id:n,title,price:price(row)});
  }
  }
  const number=Number(new URL(L.href).searchParams.get('page'))||1;
  let pages=0,complete=false,doc=D;
  try{
    for(let page=1;page<=80;page++){
      if(number!==page){
        await new Promise(r=>setTimeout(r,850));
        const url=new URL(page===1?'/':'/items?page='+page,L.origin);
        const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),16000);
        try{
          const res=await fetch(url,{credentials:'omit',mode:'same-origin',redirect:'error',signal:stop.signal});
          if(!res.ok)break;
          const t=D.createElement('template');
          t.innerHTML=await res.text();
          doc=t.content;
          if(!one('[data-item],.shop-item,.item-card',doc))break;
        }finally{clearTimeout(timer)}
      }else doc=D;
      const before=list.size;
      collect(doc);
      pages++;
      if(list.size>=100||encodeURIComponent(JSON.stringify(Array.from(list.values()))).length>=160000||(!list.size&&page>1))break;
      const more=all('link[rel~="next"],a[rel~="next"],a[href*="page="]',doc).some(a=>{
        try{
          const u=new URL(a.getAttribute('href'),L.href);
          return u.origin===L.origin&&/^\/(?:[a-z-]+\/)?(?:items\/?)?$/.test(u.pathname)&&Number(u.searchParams.get('page'))===page+1;
        }catch{return false}
      });
      if(!more){complete=true;break}
      if(page>1&&list.size===before)break;
    }
  }catch{}
  if(!complete)collect(D);
  if(!list.size)return alert('本页没有找到公开的商品，请等商品显示后再试。');
  const items=Array.from(list.values());
  while(encodeURIComponent(JSON.stringify(items)).length>178000){items.pop();complete=false}
  send({slug:shop,shop:clean(owner,160),list:items,pages,complete});
}

// The bookmark is self-contained. It never loads code from another origin.
const launch='void ('+takeBoothPage.toString().replace(/\s*\n\s*/g,' ')+')()';
const bookmark='javascript:'+encodeURIComponent(launch);
const drag=document.getElementById('drag'),copy=document.getElementById('copy');
const message=document.getElementById('result'),raw=document.getElementById('raw');
drag.href=bookmark;
drag.onclick=e=>{
  e.preventDefault();
  message.textContent='电脑请拖到书签栏。手机请用下方的复制按钮。';
};
raw.value=bookmark;
const small=String.raw`javascript:void(function(){var h=location.hostname.match(/^(?:([\w-]+)\.)?booth\.pm$/),m=location.pathname.match(/\/items\/(\d+)/);if(h&&(m||h[1]))location.assign('https://1842a-droid.github.io/coccoc/trpg-journal/index.html?v=55#booth'+(m?'='+m[1]:'-shop='+h[1]))})()`;
document.getElementById('copyShort').onclick=async()=>{
  try{await navigator.clipboard.writeText(small);message.textContent='短书签已复制，替换书签网址即可。'}
  catch{raw.hidden=false;raw.value=small;raw.focus();raw.select();message.textContent='请复制下方短书签。'}
};
copy.onclick=async()=>{
  raw.value=bookmark;
  try{
    await navigator.clipboard.writeText(bookmark);
    message.textContent='已复制。请编辑书签，把原网址全部替换成刚复制的内容。';
    copy.textContent='已复制 ✓';
  }catch{
    raw.hidden=false;
    raw.focus();
    raw.select();
    raw.setSelectionRange(0,raw.value.length);
    message.textContent='浏览器没能自动复制。请在下方全选并复制书签代码。';
  }
};
const tab=document.getElementById('method');
function choose(active){
  document.querySelectorAll('button[data-method]').forEach(button=>{
    const selected=button.dataset.method===active;
    button.setAttribute('aria-pressed',String(selected));
    document.getElementById(button.dataset.method).hidden=!selected;
  });
  document.getElementById('mobileCopy').hidden=active==='desktop';
}
tab.onclick=e=>{if(e.target.dataset.method)choose(e.target.dataset.method)};
choose(/iPad|iPhone|iPod/i.test(navigator.userAgent)?'ios':/Android/i.test(navigator.userAgent)?'android':'desktop');
