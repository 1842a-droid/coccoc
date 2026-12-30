// ==UserScript==
// @name         幕间手记 · BOOTH 读取
// @namespace    https://1842a-droid.github.io/coccoc/
// @version      1.5.2
// @updateURL    https://1842a-droid.github.io/coccoc/trpg-journal/booth-reader.user.js
// @downloadURL  https://1842a-droid.github.io/coccoc/trpg-journal/booth-reader.user.js
// @noframes
// @description  在幕间手记中按需读取 BOOTH 商品资料与封面（含 R18 商品）。资料不全或手动补读时可使用本浏览器的 BOOTH 会话。
// @match        https://1842a-droid.github.io/coccoc/trpg-journal/*
// @connect      booth.pm
// @connect      booth.pximg.net
// @grant        GM_xmlhttpRequest
// @grant        GM.xmlHttpRequest
// @run-at       document-end
// ==/UserScript==
(function () {
  'use strict';
  const origin = 'https://1842a-droid.github.io';
  if (
    window.top !== window ||
    location.origin !== origin ||
    !/^\/coccoc\/trpg-journal\/(?:index\.html)?$/.test(location.pathname)
  )
    return;
  const request =
    typeof GM_xmlhttpRequest === 'function'
      ? GM_xmlhttpRequest
      : typeof GM !== 'undefined' && typeof GM.xmlHttpRequest === 'function'
        ? GM.xmlHttpRequest.bind(GM)
        : null;
  const root = document.documentElement;
  if (!request) {
    root.dataset.boothReader = 'no-api';
    return;
  }
  if (root.dataset.boothReaderProtocol === '2') return;
  const images = new Map();
  // A bookmark opens a fresh page without an editor click. Permit only one
  // anonymous first-image read for that draft, never a product or shop request.
  let firstDraft=true;
  let shopRun=null;
  let coverAccess = null, shopAccess = false,
    until = 0,
    quota = 0,
    active = false;
  function allow(e) {
    if (!e.isTrusted || !e.target?.closest) return;
    if(e.type==='click'&&e.target.closest('#stopShop,#close')){shopRun=null;return}
    let b = e.target.closest('#getItem,#runBatch,#readShop,#shopSession,#bringShop,#pasteData,#localFile,[data-photo],#fbooth');
    if(e.type==='keydown'&&e.key==='Enter'&&!e.isComposing&&e.target.id==='shopURL')b=document.getElementById('readShop');
    if(e.type==='click' && e.target.closest('#restoreCovers')){
      const ids=document.getElementById('restoreCovers').dataset.items||'';
      coverAccess=new Set(ids.split(',').filter(n=>/^[1-9]\d{0,9}$/.test(n)));
      shopAccess=false;quota=coverAccess.size;until=Date.now()+3600000;
      return;
    }
    if (!b || !b.closest('dialog[open]') || (e.type === 'keydown' && e.key !== 'Enter')) return;
    coverAccess = null;
    shopAccess = b.id === 'readShop'||b.id === 'shopSession';
    const large = shopAccess||b.id==='runBatch'||b.id==='bringShop';
    until = Date.now() + (large ? 900000 : 65000);
    quota = shopAccess ? 80 : b.id === 'bringShop' ? 240 : b.id === 'runBatch' ? 40 : 2;
    shopRun=shopAccess?{remaining:80,session:b.id==='shopSession'}:null;
  }
  document.addEventListener('close',e=>{if(e.target?.id==='box')shopRun=null},true);
  document.addEventListener('paste', allow, true);
  document.addEventListener('click', allow, true);
  document.addEventListener('keydown', allow, true);
  function load(url, kind, responseType='blob', account=false) {
    const pic = kind === '封面';
    const wait = kind === '商品正文' ? 8000 : 18000;
    const site = pic ? 'booth.pximg.net' : 'booth.pm';
    const result=new Promise((resolve, reject) => {
      let handle,
        done = false;
      function finish(data, error) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (error) reject(Error(error));
        else resolve(data);
      }
      const fail = (msg) => finish(null, msg);
      const network = () => fail(kind + '请求失败，请检查网络和脚本的站点授权（' + site + '）。');
      function expired() {
        if (done) return;
        fail(kind + '请求超时。请检查油猴对 ' + site + ' 的访问权限。');
        try {
          handle?.abort?.();
        } catch {}
      }
      // Anonymous requests use fetch in Chrome, which can ignore GM's timeout.
      const timer = setTimeout(expired, wait);
      function receive(r) {
        if (done) return;
        try {
          if (r.status !== 200) {
            if (!r.status) return network();
            return fail(
              r.status === 404
                ? '商品或图片不存在。'
                : kind + '请求返回 HTTP ' + r.status + '，请打开 BOOTH 确认能否公开访问。',
            );
          }
          if (r.finalUrl && new URL(r.finalUrl).origin !== new URL(url).origin)
            return fail('商品需要跳转或登录。');
          if (!pic) {
            const text = r.responseText ?? r.response;
            if (typeof text !== 'string' || !text.trim()) return fail(kind + '返回内容为空。');
            return finish(text);
          }
          let b = r.response;
          if (Object.prototype.toString.call(b)==='[object ArrayBuffer]') {
            const header = new Uint8Array(b,0,Math.min(12,b.byteLength));
            const kind=header[0]===255&&header[1]===216?'jpeg':header[0]===137&&header[1]===80?'png':
              String.fromCharCode(...header.slice(0,3))==='GIF'?'gif':String.fromCharCode(...header.slice(8,12))==='WEBP'?'webp':'';
            if(kind)b=new Blob([b],{type:'image/'+kind});
          }
          if (!b || !b.size || b.size > 12582912 || !/^image\/(jpe?g|png|gif|webp)$/i.test(b.type))
            return fail('未能取得 JPG、PNG、GIF 或 WebP 图片。');
          const reader = new FileReader();
          reader.onload = () => finish(reader.result);
          reader.onerror = () => fail('图片解析失败。');
          reader.readAsDataURL(b);
        } catch {
          fail(kind + '返回格式异常。');
        }
      }
      try {
        handle = request({
          method: 'GET',
          url,
          // R18 items need BOOTH's age-confirmation cookie. Normally only that
          // cookie is sent; account=true falls back to this browser's BOOTH cookies.
          anonymous: !account,
          ...(pic || account ? {} : { cookie: 'adult=t', headers: { Cookie: 'adult=t' } }),
          redirect: 'error',
          timeout: wait,
          ...(pic ? { responseType } : {}),
          onload: receive,
          onerror: network,
          ontimeout: expired,
          onabort: network,
        });
        handle?.catch?.(network);
      } catch {
        network();
      }
    });
    return result.catch(e=>{
      if(pic&&responseType==='blob'&&/未能取得|格式异常/.test(e.message))return load(url,kind,'arraybuffer',account);
      throw e;
    });
  }
  function valid(u, n) {
    try {
      let a = new URL(u);
      return (
        a.origin === 'https://booth.pximg.net' &&
        !a.username &&
        !a.password &&
        !a.search && !a.hash && /^\/[\w./-]+$/.test(a.pathname) &&
        a.pathname.includes('/i/' + n + '/') &&
        /\.(?:jpe?g|png|webp|gif)$/i.test(a.pathname)
      );
    } catch {
      return false;
    }
  }
  function yen(value) {
    const s=String(value??'').normalize('NFKC').trim();
    if (/^(無料|免费|free)$/i.test(s))return 0;
    const m=s.match(/^(?:JPY|¥)?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.00?)?\s*(?:円|日元|JPY)?$/i);
    if(!m)return null;
    const n=Number(m[1].replaceAll(',',''));
    return Number.isSafeInteger(n)?n:null;
  }
  
  // The reader and the offline importer use the same parser. Match names and
  // prices within a single offer, never by zipping two independent lists.
  function boothVariants(product,root){
    function read(raw){
      if(!Array.isArray(raw))return [];
      const rows=[],seen=new Set();
      for(const v of raw){
        if(!v||typeof v!=='object')continue;
        const rawPrice=v.price?.amount??v.price?.value??v.price??v.price_jpy??v.priceJpy??v.amount;
        const price=yen(rawPrice);
        if(price===null)continue;
        const id=String(v.id??v.variation_id??v.variationId??'');
        const value=v.name||v.variation_name||v.variationName||v.label||v.title||'';
        const name=String(value?.ja??value?.['zh-cn']??value?.en??(typeof value==='string'?value:''))
          .replace(/\s+/g,' ').trim().slice(0,350);
        const ref=/^[a-z0-9_-]{1,90}$/i.test(id)?id:'';
        const key=ref?'id:'+ref:JSON.stringify([name,price]);
        if(seen.has(key))continue;
        seen.add(key);
        rows.push({id:ref,name,price});
      }
      return rows;
    }
    const raw=product?.variations??product?.variants??product?.item_variations;
    const json=read(raw);
    if(!root)return json;
    const markup=[];
    const names='.variation-name,[data-variation-name],.variation__name';
    for(const label of root.querySelectorAll(names)){
      const name=label.getAttribute('data-variation-name')||label.textContent;
      let row=label.parentElement;
      for(let depth=0;row&&depth<7;row=row.parentElement,depth++){
        if(row.querySelectorAll(names).length!==1)break;
        const el=row.querySelector('.variation-price,.variation__price,[data-variation-price],.price,[itemprop="price"]');
        const text=el?.getAttribute('data-variation-price')??el?.getAttribute('content')??el?.textContent;
        let price=yen(text);
        if(price===null){
          const copy=row.cloneNode(true);
          copy.querySelectorAll(names+',del,s,script,style').forEach(n=>n.remove());
          const hits=copy.textContent.normalize('NFKC').match(/¥\s*\d[\d,]*|\d[\d,]*\s*円/g)||[];
          if(hits.length===1)price=yen(hits[0]);
        }
        if(price!==null){
          const id=row.getAttribute('data-variation-id')||row.querySelector('[name="variation_id"],[name="cart_item[variation_id]"]')?.value||'';
          markup.push({id,name,price});
          break;
        }
        if(row.matches('li,.variation-item,[data-variation-id]'))break;
      }
    }
    const html=read(markup);
    if(!json.length)return html.length?html:read(product?.offers);
    if(html.length>json.length&&json.every(v=>html.some(h=>h.price===v.price&&(!v.name||v.name===h.name))))return html;
    for(const v of json){
      if(v.name)continue;
      const matches=html.filter(h=>v.id&&h.id?v.id===h.id:v.price===h.price);
      if(matches.length===1)v.name=matches[0].name;
    }
    if(html.length===json.length&&json.some(v=>!v.name)&&html.every(h=>h.name)&&
       html.map(h=>h.price).sort().join(',')===json.map(v=>v.price).sort().join(','))return html;
    return json;
  }
  async function item(n, progress, photosOnly=false) {
    const link = 'https://booth.pm/ja/items/' + n;
    progress('商品资料');
    let json;
    try {
      json = await load(link + '.json', '商品资料');
      if (!/^\s*\{/.test(json)) throw Error('年龄确认');
    } catch (e) {
      if (/不存在/.test(e.message)) throw e;
      // Age gate or redirect: retry once with this browser's BOOTH cookies.
      progress('商品资料');
      json = await load(link + '.json', '商品资料', 'blob', true);
    }
    let d;
    try {
      d = JSON.parse(json);
    } catch {
      throw Error('BOOTH 没有返回商品 JSON，请打开商品页确认能否公开访问。');
    }
    if (!d || String(d.id) !== n || !d.name || d.is_placeholder)
      throw Error('商品资料不完整，可能已下架；R18 商品请先在浏览器打开 BOOTH 完成年龄确认。');
    let pics = (d.images || []).filter(Boolean).map(p=>({original:valid(p.original,n)?p.original:p.resized,resized:p.resized})).filter((p) => valid(p.original, n)).slice(0, 40);
    images.set(
      n,
      pics.map((p) => p.original),
    );
    if(photosOnly)return;
    let sections = [], variants = boothVariants(d),
      warning = '';
    progress('商品正文');
    try {
      let raw = await load(link, '商品正文');
      if (!raw.includes('shop__text') && /年齢確認|adult/i.test(raw)) {
        progress('商品正文');
        raw = await load(link, '商品正文', 'blob', true);
      }
      const template = document.createElement('template');
      template.innerHTML = raw;
      variants = boothVariants(d,template.content);
      for (let el of template.content.querySelectorAll('section.shop__text')) {
        let h = el.querySelector('h2');
        const label = h?.textContent.trim() || '';
        h?.remove();
        for (let b of el.querySelectorAll('br')) b.replaceWith('\n');
        let body = el.textContent.trim();
        if (body) sections.push({ label, body: body.slice(0, 16000) });
      }
    } catch {
      warning = '未能获取商品正文，已保留基本资料。';
    }
    return {
      warning,
      id: n,
      title: d.name,
      shop: d.shop?.name || '',
      shopId: String(d.shop?.url || '').match(/^https:\/\/([a-z0-9-]+)\.booth\.pm\//)?.[1] || '',
      summary: String(d.description || '').trim(),
      price: d.price ?? '',
      variants,
      parts: sections,
      images: pics.map((p) => ({ thumb: valid(p.resized, n) ? p.resized : p.original })),
    };
  }
  const shopHint='请用同一浏览器打开 BOOTH 店铺，按提示完成年龄确认，确认商品可见后重试。';
  function shopRow(p,slug){
    if(!p||p.is_placeholder||typeof p.name!=='string'||!p.name.trim()||
       typeof p.shop?.url!=='string'||p.shop.url.replace(/\/?$/, '/')!=='https://'+slug+'.booth.pm/')return null;
    return {
      id:String(p.id),title:p.name.trim().slice(0,350),
      shop:String(p.shop.name||slug).slice(0,160),
      price:String(p.price??'').slice(0,80),variants:boothVariants(p),
      category:String(p.category?.name?.ja||p.category?.name?.en||'').slice(0,80),shopId:slug
    };
  }
  // Only follow BOOTH's own pagination. A placeholder may have no title or shop.
  function parseDirectory(source,slug,page){
    const base='https://'+slug+'.booth.pm/';
    const template=document.createElement('template');
    template.innerHTML=source;
    const root=template.content,rows=new Map();
    let unknown=0;
    for(const card of root.querySelectorAll('[data-item]')){
      let p;
      try{p=JSON.parse(card.getAttribute('data-item'))}catch{continue}
      if(!p||p.shop?.url&&String(p.shop.url).replace(/\/?$/, '/')!==base)continue;
      const id=String(p.id);
      if(!/^[1-9]\d{0,9}$/.test(id)){
        if(p.is_placeholder)unknown++;
        continue;
      }
      const row=shopRow(p,slug);
      if(row)rows.set(id,row);
      else if(!rows.has(id)&&(p.is_placeholder||!p.name||!p.shop?.url))rows.set(id,null);
    }
    const more=Array.from(root.querySelectorAll('a[rel~="next"],a[href*="page="],link[rel~="next"]')).some(a=>{
      try{
        const u=new URL(a.getAttribute('href'),base);
        return u.origin===new URL(base).origin&&/^\/(?:[a-z-]+\/)?(?:items\/?)?$/.test(u.pathname)&&Number(u.searchParams.get('page'))===page+1;
      }catch{return false}
    });
    return {rows,unknown,more};
  }
  async function shopPage(slug,page,progress,run){
    const url='https://'+slug+'.booth.pm/'+(page===1?'':'items?page='+page);
    function check(){
      if(!run||run!==shopRun||!shopAccess||Date.now()>until)throw Error('店铺读取已停止，请重新点击读取。');
    }
    async function read(account){
      check();
      progress('店铺目录');
      const html=await load(url,'店铺目录','blob',account);
      check();
      return parseDirectory(html,slug,page);
    }
    let first;
    try{first=await read(run?.session===true)}
    catch(e){
      check();
      if(run.session||/不存在|HTTP 429|超时/.test(e.message))throw e;
    }
    // Some script managers ignore cookie overrides on anonymous requests.
    // Keep successful rows even if the browser-session retry is incomplete.
    let result=first;
    if(!run.session&&(!first||!first.rows.size||first.unknown||[...first.rows.values()].includes(null))){
      try{
        const retry=await read(true);
        if(!first||!first.rows.size&&!first.unknown)result=retry;
        else if(retry.rows.size||retry.unknown){
          const before=first.rows.size;
          for(const [id,row] of retry.rows)if(row||!first.rows.has(id))first.rows.set(id,row);
          first.unknown=Math.max(0,first.unknown-(first.rows.size-before));
          first.more=first.more||retry.more;
        }
      }catch(e){
        check();
        if(!first||!first.rows.size&&!first.unknown)throw Error(e.message+' '+shopHint);
        if(/HTTP 429|超时/.test(e.message))run.remaining=0;
      }
    }
    const {rows,unknown,more}=result;
    if(!rows.size&&!unknown)throw Error('未识别到店铺商品。'+shopHint);
    // Only listed numeric IDs. Never request images or full text during discovery.
    for(const [id,row] of rows){
      if(row||!run.remaining)continue;
      check();
      run.remaining--;
      await new Promise(resolve=>setTimeout(resolve,650));
      check();
      progress('商品资料');
      try{
        const json=await load('https://booth.pm/ja/items/'+id+'.json','商品资料','blob',true);
        const item=JSON.parse(json);
        if(String(item?.id)===id)rows.set(id,shopRow(item,slug));
      }catch(e){
        if(/HTTP (?:403|429)|超时|请求失败/.test(e.message)){run.remaining=0;break}
      }
    }
    check();
    const list=[...rows.values()].filter(Boolean);
    return {list,more,excluded:unknown+rows.size-list.length};
  }
  async function handle(data, send) {
    if (!data || typeof data !== 'object') return;
    const { path, key } = data;
    const m =
      typeof path === 'string' && path.match(/^\/item\/([1-9]\d{0,9})(?:\/image\/(\d{1,2}))?$/);
    const shop =
      typeof path === 'string' &&
      path.match(/^\/shop\/([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\/([1-9]\d{0,3})$/);
    if ((!m && !shop) || typeof key !== 'string' || !key || key.length > 80) return;
    const respond = (value, error) => send({ key, value, error });
    const progress = (stage) => send({ key, stage });
    const draft=firstDraft&&m&&m[2]==='0'&&valid(data.photo,m[1])&&
      document.querySelector('dialog[open] #fbooth')?.value===m[1]&&
      document.querySelector('dialog[open] #fetchArea [data-photo="0"]')&&
      !coverAccess&&!shopAccess&&(quota<=0||Date.now()>until);
    if(draft)firstDraft=false;
    if (shopAccess !== !!shop) return respond(null, '请点击对应的读取按钮。');
    if (active) return respond(null, '上一次读取还在进行，请稍后再试。');
    if (!draft && (Date.now() > until || quota <= 0)) return respond(null, '请在表单内再次点击获取。');
    if (coverAccess && (!m || m[2]!=='0' || !coverAccess.delete(m[1])))
      return respond(null,'请重新点「补齐 BOOTH 封面」。');
    active = true;
    if(!draft)quota--;
    try {
      if (shop) {
        respond(await shopPage(shop[1],+shop[2],progress,shopRun));
      } else if (m[2] === undefined) respond(await item(m[1], progress));
      else {
        if(coverAccess&&!images.get(m[1])?.[0])await item(m[1],progress,true);
        const url = !coverAccess&&data.photo&&valid(data.photo,m[1]) ? data.photo : images.get(m[1])?.[+m[2]];
        if (!url) throw Error('该商品没有可用封面，请重新获取。');
        progress('封面');
        try{respond(await load(url,'封面'))}
        catch(e){
          const thumb=data.thumb;
          if(!valid(thumb,m[1])||thumb===url||!(/不存在|未能取得/.test(e.message)))throw e;
          respond(await load(thumb,'封面'));
        }
      }
    } catch (err) {
      respond(null, err.message || '读取失败');
    } finally {
      active = false;
    }
  }

  // Restrict communication to this document. Strings work across isolated script worlds.
  document.addEventListener('interlude:request', (e) => {
    if (e.target !== document || typeof e.detail !== 'string' || e.detail.length > 1800) return;
    let data;
    try {
      data = JSON.parse(e.detail);
    } catch {
      return;
    }
    handle(data, (reply) =>
      document.dispatchEvent(
        new CustomEvent('interlude:response', { detail: JSON.stringify(reply) }),
      ),
    );
  });
  // Support older copies of the page without sending progress as a final result.
  window.addEventListener('message', (e) => {
    if (
      e.origin !== origin ||
      (e.source !== window && e.source !== document.defaultView) ||
      e.data?.kind !== 'interlude-request'
    )
      return;
    handle(e.data, (reply) => {
      if (!reply.stage) window.postMessage({ kind: 'interlude-response', ...reply }, origin);
    });
  });
  root.dataset.boothCovers = '1';
  root.dataset.boothVariants = '1';
  root.dataset.boothShop = '1';
  root.dataset.boothShopRetry = '1';
  root.dataset.boothAutoCover = '1';
  root.dataset.boothAdult = '1';
  root.dataset.boothReaderVersion = '1.5.2';
  root.dataset.boothReaderProtocol = '2';
  root.dataset.boothReader = '1';
})();
