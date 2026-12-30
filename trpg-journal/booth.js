'use strict';
function detectSPLL(raw) {
  const s=String(raw||'').normalize('NFKC');
  const m=s.match(/SPLL(?:E(?=\s*[:#]))?\s*(?:No\.?|编号|番号|第)?\s*[:#.\-・]?\s*([a-z]{0,3})[ \t-]*(\d{3,12})(?!\d)/i);
  return m?(m[1]+m[2]).toUpperCase():'';
}
function recordSPLL(r){
  const value=String(r.spll??'').trim().normalize('NFKC');
  return detectSPLL(value)||value.replace(/^spll\s*[:#-]?\s*/i,'')||
    detectSPLL([r.original,r.title,r.sourceStory,r.story].join('\n'));
}
function parseNo(text) {
  let s = text.trim().normalize('NFKC');
  if (/^#?[1-9]\d{0,9}$/.test(s)) return s.replace('#', '');
  let m = s.match(
    /^(?:https?:\/\/)?(?:[a-z\d-]+\.)?booth\.pm\/(?:[a-z-]+\/)?items\/([1-9]\d{0,9})(?:\.json)?\/?(?:[?#].*)?$/i,
  );
  return m?.[1] || '';
}
function readProduct(item) {
  const tidy = (s) =>
    String(s || '')
      .replace(/\r/g, '')
      .replace(/[\t ]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  const parts = item.parts || [],
    all = tidy(
      [item.summary, ...parts.map((p) => [p.label, p.body].join('\n'))]
        .filter(Boolean)
        .join('\n\n'),
    );
  let info = all.normalize('NFKC'),
    title = tidy(item.title);
  const group = (re) => info.match(re)?.[1]?.trim() || '';
  let author = group(
    /(?:^|\n)[\s■◆●□◎・【\[]*(?:シナリオ(?:作者|執筆|制作|製作|原作|担当|ライター|作)|執筆者|作者|原作|著者|作|文責|Written by|Author)(?:[】\]:／| \t]+)([^\n]{1,65})(?:\n|$)/im,
  );
  const timing = group(/(?:推定|想定|所要|プレイ|目安|セッション)?時間[】\]:\s]*([^\n]{1,85})/i);
  const expected = (
    timing.match(
      /(?:約|およそ)?\s*\d+(?:[.]\d+)?(?:\s*[～〜~\-–]\s*\d+)?\s*(?:時間半?|分|h(?:ours?)?)/i,
    )?.[0] || ''
  ).trim();
  let players =
    group(/((?:\d+\s*[-~～〜]\s*)?\d+\s*PL)\b/i) ||
    group(/(?:参加人数|プレイ人数|推奨人数|人数)[】\]:\s]*((?:\d+\s*[-~～〜]\s*)?\d+\s*人)/i);
  if (!players)
    players = group(/(\d+\s*PL)/i) || (/タイマン|ひとり\+KP|ソロシナリオ/i.test(info) ? '1PL' : '');
  let system = /CoC|クトゥルフ|Cthulhu/i.test(title + info) ? 'CoC' : '';
  if (system) {
    let edition = (title + ' ' + info)
      .normalize('NFKC')
      .match(/(?:CoC\s*|第\s*)?([67])\s*(?:th|版)/i)?.[1];
    if (edition) system += ' ' + edition + '版';
  }
  let story =
    parts.find((p) =>
      /あらすじ|粗筋|導入文|イントロダクション|ストーリー|物語の始まり|故事简介|剧情简介|synopsis/i.test(
        p.label,
      ),
    )?.body || '';
  if (!story)
    story =
      all.match(
        /(?:^|\n)[\s【「〔■◇◆□●✧\[]*(?:あらすじ|粗筋|ストーリー|物語の始まり|synopsis)[ \t　】」〕\]:：]*\n?([\s\S]+?)(?=\n\s*(?:【[^】]+】|[■◆◇□]\s*\S)|$)/i,
      )?.[1] || '';
  const admin =
    /内容物|素材|ファイル|規約|禁止事項|封入|収録内容|注意事項|更新履歴|頒布物|権利表記|免責|確認ください|クレジット|商品内容|ダウンロード|ご利用|事前情報|購入前|利用範囲|禁止|値段|更新情報/i;
  const useful = parts.filter((p) => !admin.test(p.label));
  let clean = tidy(
    [item.summary, ...useful.map((p) => p.label + '\n' + p.body)]
      .join('\n\n')
      .split('\n')
      .filter((l) => !/著作権|KADOKAWA|二次創作物|^https?:|®|copyright|SPLL[:：]|無断転載/i.test(l))
      .join('\n'),
  );
  if (!story)
    story = useful
      .filter((p) => /編|導入|舞台|背景|story/i.test(p.label))
      .map((p) => p.body)
      .join('\n\n');
  if (!story) story = clean || item.summary || '';
  const cleanTitle = title
    .replace(/【(?:新?クトゥルフ神話TRPG|[^】]*(?:SPLL|CoC)[^】]*)】/gi, '')
    .replace(/^(?:CoC(?:\s*[67](?:th|版))?|クトゥルフ神話TRPG)\s*(?:シナリオ)?\s*/i, '')
    .replace(/\s*SPLL\s*[:：]\s*[A-Z]?\d+\s*$/i, '')
    .replace(/^「(.+)」$/, '$1')
    .trim();
  const variants=boothVariants(item);
  const loss = group(/(?:ロスト率|ロスト可能性)[】\]:\s]*([^\n]{1,45})/);
  return {
    id: item.id,
    warning: typeof item.warning === 'string' ? item.warning : '',
    original: title,
    title: cleanTitle || title,
    creator: item.shop || author,
    shopId: validShop(item.shopId) ? item.shopId : '',
    shop: item.shop || '',
    players,
    expected,
    system,
    variants,
    price: variants.length?rangeLabel(variants):String(item.price ?? ''),
    spll:recordSPLL({spll:item.spll,title,story:all}),
    loss,
    story: tidy(story),
    images: item.images || [],
  };
}
function matchesRecord(no, skip) {
  return libraryRows().find((x) => x.booth === no && x.id !== skip);
}
function installed() {
  return document.documentElement.dataset.boothReader === '1';
}
function readerTip(){
  return document.documentElement.dataset.boothReader==='no-api'?'脚本未获得跨站请求权限，请检查 Via 或油猴授权。':'链接获取需要 BOOTH 读取脚本。安装并启用后请刷新手记。';
}
function addScriptHelp(el,always=false){
  const needsShopUpdate=el.id==='shopMsg'&&document.documentElement.dataset.boothShopRetry!=='1';
  if(!always&&!needsShopUpdate&&installed()&&document.documentElement.dataset.boothCovers ==='1'&&document.documentElement.dataset.boothAutoCover==='1')return;
  const link='https://1842a-droid.github.io/coccoc/trpg-journal/booth-reader.user.js';
  const info=document.createElement('div');
  info.className='sub scriptHelp';
  info.innerHTML='<span>'+(installed()?(needsShopUpdate?'请更新 BOOTH 读取脚本，旧版店铺目录可能漏掉 R18 商品。':'请更新 BOOTH 读取脚本。'):readerTip())+'</span> <a class="linkout" href="'+link+'" target="_blank" rel="noopener">安装脚本 ↗</a> <button type="button" class="link">复制 Via 脚本链接</button>';
  info.querySelector('button').onclick=async()=>{
    try{await navigator.clipboard.writeText(link);toast('已复制脚本网址')}
    catch{prompt('请复制脚本网址',link)}
  };
  el.after(info);
}
async function localReader(path,signal,photo='',thumb=''){
  if(!installed())throw Error(readerTip());
  if (signal?.aborted) throw Error('已取消');
  const key = crypto.randomUUID(),
    modern = document.documentElement.dataset.boothReaderProtocol === '2',
    progress = id('readerProgress');
  const data = await new Promise((resolve, reject) => {
    let timer;
    function arm(ms, message) {
      clearTimeout(timer);
      timer = setTimeout(() => finish(null, message), ms);
    }
    function abort() {
      finish(null, '已取消');
    }
    function finish(v, err) {
      clearTimeout(timer);
      window.removeEventListener('message', onmsg);
      document.removeEventListener('interlude:response', onreply);
      signal?.removeEventListener('abort', abort);
      if (progress) progress.hidden = true;
      if (err) reject(Error(err));
      else resolve(v);
    }
    function onmsg(e) {
      if (
        e.origin === location.origin &&
        e.source === window &&
        e.data?.kind === 'interlude-response' &&
        e.data.key === key
      )
        finish(e.data.value, e.data.error);
    }
    function onreply(e) {
      if (e.target !== document || typeof e.detail !== 'string') return;
      let reply;
      try {
        reply = JSON.parse(e.detail);
      } catch {
        return;
      }
      if (reply?.key !== key) return;
      if (['店铺目录', '商品资料', '商品正文', '封面'].includes(reply.stage)) {
        if (progress) {
          progress.textContent = '正在读取' + reply.stage + '…';
          progress.hidden = false;
        }
        arm(23000, reply.stage + '未能及时返回，请检查油猴的联网权限。');
        return;
      }
      finish(reply.value, reply.error);
    }
    signal?.addEventListener('abort', abort, { once: true });
    if (modern) {
      document.addEventListener('interlude:response', onreply);
      arm(2000, '读取脚本未回应。请保存当前内容后刷新手记，检查油猴是否重复启用了脚本。');
      document.dispatchEvent(
        new CustomEvent('interlude:request', { detail: JSON.stringify({ path, key, photo, thumb }) }),
      );
    } else {
      window.addEventListener('message', onmsg);
      arm(30000, '读取超时，请复制页面内容导入。');
      window.postMessage({ kind: 'interlude-request', path, key }, location.origin);
    }
  });
  if (!path.includes('/image/')) return data;
  if (typeof data !== 'string' || !/^data:image\/(jpeg|png|gif|webp);base64,/.test(data))
    throw Error('图片格式不支持');
  return (await fetch(data)).blob();
}
function unpackBoothPage(raw,withImages=false) {
  let attachments = new Map();
  if (/multipart\/related/i.test(raw.slice(0, 3500))) {
    let token = raw.slice(0, 3500).match(/boundary=["']?([^"'\r\n;]+)/i)?.[1];
    if (!token) throw Error('未找到网页文件分隔符');
    let html = '';
    for (let part of raw.split('--' + token.trim())) {
      const j = part.search(/\r?\n\r?\n/);
      if (j === -1) continue;
      const headers = part.slice(0, j),
        body = part.slice(j).trim(),
        type = headers.match(/content-type:\s*([^\s;]+)/i)?.[1];
      if (type === 'text/html' && !html) {
        if (/quoted-printable/i.test(headers)) {
          let bytes = body
            .replace(/=\r?\n/g, '')
            .replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
          html = new TextDecoder().decode(Uint8Array.from(bytes, (b) => b.charCodeAt(0)));
        } else if (/base64/i.test(headers))
          html = new TextDecoder().decode(Uint8Array.from(atob(body), (b) => b.charCodeAt(0)));
        else html = body;
      } else if (withImages && /^image\/(jpeg|png|gif|webp)$/i.test(type) && /base64/i.test(headers)) {
        let src = headers.match(/content-location:\s*([^\s]+)/i)?.[1];
        if (src?.startsWith('https://booth.pximg.net/'))
          attachments.set(src, 'data:' + type + ';base64,' + body.replace(/\s/g, ''));
      }
    }
    raw = html;
  }
  return {html:raw,attachments};
}
function webpage(source) {
  const {html:raw,attachments}=unpackBoothPage(source,true);
  const template = document.createElement('template');
  template.innerHTML = raw;
  const root = template.content,
    product = Array.from(root.querySelectorAll('script[type="application/ld+json"]'))
      .map((s) => {
        try {
          return JSON.parse(s.textContent);
        } catch {
          return null;
        }
      })
      .find((o) => o?.['@type'] === 'Product');
  let n = parseNo(product?.url || root.querySelector('[property="og:url"]')?.content || '');
  if (!n || !product?.name) throw Error('未找到商品资料');
  let parts = Array.from(root.querySelectorAll('section.shop__text'), (el) => {
    let h = el.querySelector('h2'),
      label = h?.textContent.trim() || '';
    h?.remove();
    el.querySelectorAll('br').forEach((b) => b.replaceWith('\n'));
    return { label, body: el.textContent.trim() };
  });
  let images = [],
    seen = new Set();
  let urls = [
    ...attachments.keys(),
    ...[].concat(product.image||[]).map(pic=>pic?.url||pic),
    ...(raw.match(
      /https:\/\/booth\.pximg\.net\/[\w-]+\/i\/\d+\/[\w.-]+_base_resized\.(?:jpg|png|jpeg|webp|gif)/g,
    ) || []),
  ];
  for (let url of urls) {
    if (
      typeof url !== 'string' ||
      !url.startsWith('https://booth.pximg.net/') ||
      !url.includes('/i/' + n + '/')
    )
      continue;
    let k = url.split('/').pop();
    if (seen.has(k)) {
      let before = images.find((z) => z.thumb.endsWith(k));
      if (
        before &&
        attachments.has(url) &&
        attachments.get(url).length > (before.data || '').length
      ) {
        before.thumb = url;
        before.data = attachments.get(url);
      }
      continue;
    }
    seen.add(k);
    images.push({ thumb: url, data: attachments.get(url) });
  }
  return readProduct({
    id: n,
    title: product.name,
    shop: product.brand?.name||(typeof product.brand==='string'?product.brand:''),
    shopId:parseShop(product.brand?.url),
    summary: product.description,
    parts,
    variants: boothVariants(product,root),
    price: product.offers?.price != null ? '¥ ' + product.offers.price : '',
    images,
  });
}
function fromContent(raw) {
  const product = raw.trim().startsWith('{') ? boothLocal(JSON.parse(raw)) : webpage(raw);
  product.fromFile = true;
  return product;
}
function itemLocale(value){
  const lang=String(value).match(/booth\.pm\/(ja|en|ko|zh-cn|zh-tw|zh-hans|zh-hant)\/items\//i)?.[1];
  return lang?.toLowerCase()||'ja';
}

// Plain-text clipboards often lose every URL, including the current page's.
// Use the number already in the form. Pair each price with its own sale row.
function copiedProductText(text,heading=''){
  const lines=String(text).split(/\r?\n/).map(s=>s.replace(/^[•●\s]+/,'').trim()).filter(Boolean);
  const norm=s=>String(s||'').normalize('NFKC').replace(/\s+/g,' ').trim();
  const delivery=/^(?:ダウンロード商品|下载商品|下載商品|数字商品|數位商品|Digital(?: Goods| Product)?|Download(?:able)?(?: Product| Item)?|自宅から発送|倉庫から発送|实物商品|實體商品|다운로드 상품)$/i;
  const button=/^(?:[¥￥]|https?:|[（(]?\d+(?:[.,]\d+)?\s*[kmg]b|無料ダウンロード|ギフトとして贈る|「ギフトとして贈る」とは|カートに入れる|ダウンロード|加入购物车|添加到购物车|購物車|加入購物車|赠送礼物|免费(?:下载|下載)|作为礼物|作為禮物|加关注|关注|フォロー|Add to Cart|Gift|Free Download|Sign in|Log in|ログイン|売り切れ|在庫なし)|\.(?:zip|rar|pdf|7z|png|jpg|txt)(?:\s|$)/i;
  const footer=/^(?:商品公開日時|商品の発送について|タグ|この作品をシェア|この商品をシェア|このショップの他の商品|この商品を見た人|あんしんBOOTHパック|商品发布时间|商品公開時間|此商店的其他商品|标签|標籤|猜你喜欢|Related items|Tags$|更多商品|BOOTH Apps|プライバシーポリシー)/i;
  const prices=[];
  for(let i=0;i<lines.length&&i<350;i++){
    const l=norm(lines[i]);
    if(footer.test(l))break;
    if(!/^(?:¥\s*[\d,]+|[\d,]+\s*円|JPY\s*[\d,]+|無料|免费|Free)$/i.test(l))continue;
    const price=yen(l);
    if(price!==null)prices.push({i,price});
  }
  const first=prices[0]?.i??Math.min(30,lines.length);
  let t=heading?lines.findIndex(l=>norm(l)===norm(heading)):-1;
  if(t<0) t=lines.slice(0,first).findIndex(l=>/SPLL\s*[:#]?\s*[a-z]?\d+|CoC\s*[67]?|TRPG|シナリオ|クトゥルフ|マダミス/i.test(norm(l))&&!button.test(norm(l)));
  if(t<0&&first>=2&&prices.length)t=first-(delivery.test(norm(lines[first-1]))?3:2);
  const title=heading||lines[t]||'';
  const store=t>0&&!button.test(norm(lines[t-1]))?lines[t-1]:'';
  const variants=[];
  let end=t;
  for(const {i,price} of prices){
    if(i<=t)continue;
    const hasType=delivery.test(norm(lines[i-1]));
    const at=i-(hasType?2:1);
    const label=lines[at]||'';
    if(variants.length&&(!hasType||i-end>30))break;
    if(hasType&&at>end&&label.length<250&&!button.test(norm(label))&&norm(label)!==norm(title))
      variants.push({name:label,price});
    end=i;
  }
  const desc=[];
  if(end>t&&t>=0){
    for(const line of lines.slice(end+1)){
      if(footer.test(line))break;
      if(button.test(line)||delivery.test(line)||/^(?:[+♡♥]|[0-9,]+|お気に入り|シェア|分享|收藏)$/.test(line))continue;
      desc.push(line);
      if(desc.length>=240)break;
    }
  }
  return {title,shop:store,variants,price:prices.length===1?yenLabel(prices[0].price):'',
    summary:desc.join('\n').slice(0,16000),hasPrice:prices.length>0};
}
function copiedProduct(text,html,expected){
  if(text.length+html.length>12*1024*1024)throw Error('复制内容太大，请选择保存的商品网页。');
  const raw=text.replace(/^\s*(?:pretty[- ]?print|美观打印|美化输出|美化格式|格式化)\s*(?=\{)/i,'');
  if(/^\s*(?:\{|<!doctype|<html|<head)/i.test(raw))return fromContent(raw);
  const template=document.createElement('template');
  template.innerHTML=html;
  const root=template.content;
  root.querySelectorAll('script,style,form input,nav,footer').forEach(el=>el.remove());
  const heading=root.querySelector('.item-name,.item__name')||
    Array.from(root.querySelectorAll('h2')).find(h=>!h.closest('section.shop__text'));
  const title=heading?.textContent.trim()||'';
  const data=copiedProductText(text,title);
  if(!data.title||(!data.hasPrice&&!root.querySelector('section.shop__text'))||
    /^(?:年齢確認|年龄确认|ログイン|[¥￥])/i.test(data.title))
    throw Error('没有识别到公开商品。请在商品页全选复制，或复制商品 JSON。');
  const pictures=[],seen=new Set();
  let number=parseNo(root.querySelector('link[rel="canonical"]')?.getAttribute('href')||root.querySelector('[property="og:url"]')?.content||'');
  for(const a of root.querySelectorAll('img[src],a[href]')){
    const src=a.getAttribute('src')||a.getAttribute('href')||'';
    const m=src.match(/^https:\/\/booth\.pximg\.net\/[\w./-]+\/i\/([1-9]\d{0,9})\/([\w.-]+\.(?:jpe?g|png|gif|webp))$/i);
    if(!m)continue;
    if(!number)number=m[1];
    if(m[1]!==number||seen.has(m[2])||pictures.length>=40)continue;
    seen.add(m[2]);pictures.push({thumb:src});
  }
  const no=number||expected;
  if(!no)throw Error('手机没有复制到编号，请先输入 BOOTH 编号，再粘贴商品页。');
  const author=Array.from(root.querySelectorAll('a[href]')).find(el=>
    /^https:\/\/[a-z0-9-]+\.booth\.pm\/?(?:[?#].*)?$/i.test(el.getAttribute('href'))&&el.textContent.trim());
  const parts=Array.from(root.querySelectorAll('section.shop__text')).slice(0,50).map(el=>{
    const h=el.querySelector('h2'),label=h?.textContent.trim()||'';
    h?.remove();
    for(const br of el.querySelectorAll('br'))br.replaceWith('\n');
    return {label,body:el.textContent.trim().slice(0,16000)};
  }).filter(p=>p.body);
  const versions=boothVariants({},root);
  const p=readProduct({id:no,title:data.title.slice(0,350),shop:(author?.textContent.trim()||data.shop).slice(0,160),
    shopId:parseShop(author?.getAttribute('href')),parts,summary:parts.length?'':data.summary,
    price:data.price,variants:versions.length>=data.variants.length?versions:data.variants,images:pictures,
    warning:'已从复制的页面提取，请核对编号、作者和版本价格。'});
  p.fromFile=true;
  p.fromCopy=true;
  return p;
}
// Direct browser fallback for public BOOTH resources, with normal CORS
// checks. Never include login cookies or forward arbitrary query parameters.
function itemPages(no,source){
  if(!/^[1-9]\d{0,9}$/.test(no))throw Error('BOOTH 编号无效。');
  const locale=itemLocale(source),shop=parseShop(source);
  const main='https://booth.pm/'+locale+'/items/'+no;
  return {page:shop?'https://'+shop+'.booth.pm/items/'+no:main,json:main+'.json'};
}
function directFailure(message,stop=false){
  const error=Error(message);
  error.stop=stop;
  return error;
}
async function browserDownload(url,signal,photo=false){
  if(signal?.aborted)throw directFailure('已取消',true);
  const c=new AbortController(),abort=()=>c.abort();
  signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(abort,photo?9000:6500);
  try{
    const res=await fetch(url,{mode:'cors',credentials:'omit',redirect:'error',
      referrerPolicy:'no-referrer',signal:c.signal});
    if(!res.ok){
      if(res.status===429)throw directFailure('BOOTH 暂时限流，请稍后再试。',true);
      if(res.status===401||res.status===403)throw directFailure('该页面需要在 BOOTH 中确认访问权限。',true);
      if(res.status===404)throw directFailure('没有找到这件商品。');
      throw directFailure('BOOTH 暂时无法返回资料。');
    }
    const limit=photo?12*1024*1024:5*1024*1024;
    if(Number(res.headers.get('content-length'))>limit)throw directFailure('文件过大。',true);
    const data=await res.blob();
    if(data.size>limit)throw directFailure('文件过大。',true);
    return photo?data:await data.text();
  }catch(e){
    if(signal?.aborted)throw directFailure('已取消',true);
    if(c.signal.aborted)throw directFailure('连接 BOOTH 超时。',true);
    if(e instanceof TypeError)throw directFailure(photo?'浏览器未能读取封面，已保留商品资料。':'浏览器无法直接读取 BOOTH，可能是跨站限制或网络问题。');
    throw e;
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}
function publicPhoto(value,no){
  if(typeof value!=='string')return '';
  try{
    const u=new URL(value);
    if(u.origin==='https://booth.pximg.net'&&!u.username&&!u.password&&
       u.pathname.includes('/i/'+no+'/')&&/\.(?:jpe?g|webp|png|gif)$/i.test(u.pathname))return u.href;
  }catch{}
  return '';
}
async function fetchItem(no,signal) {
  const item=await localReader('/item/'+no,signal);
  if(String(item?.id)!==no||typeof item.title!=='string')throw Error('返回的商品编号或名称不正确。');
  return readProduct(item);
}
function thumbHTML(p, i) {
  let u = p.images[i]?.thumb || '';
  return /^https:\/\/booth\.pximg\.net\/[\w./-]+$/.test(u)
    ? '<img alt="商品图 ' +
        (i + 1) +
        '" loading="lazy" referrerpolicy="no-referrer" src="' +
        esc(u) +
        '">'
    : String(i + 1);
}
async function fetchArt(p, i, signal) {
  if (i < 0 || !p.images[i]) return '';
  if (p.images[i].data) return imageData(await (await fetch(p.images[i].data)).blob());
  const external=p.direct||p.fromFile;
  const source=publicPhoto(p.images[i].original,p.id)||publicPhoto(p.images[i].thumb,p.id);
  if(external&&!source)throw Error('图片地址无效。');
  const file=external&&!installed()?await browserDownload(source,signal,true)
    :await localReader('/item/'+p.id+'/image/'+i,signal,external?source:'',publicPhoto(p.images[i].thumb,p.id));
  if (!/^image\/(jpeg|webp|gif|png)$/.test(file.type) || file.size > 12 * 1024 * 1024)
    throw Error('封面文件不可用');
  return imageData(file);
}
function draftOf(p, i = 0) {
  let { title, original, creator, shop, players, system, expected, price, loss, story } = p;
  return {
    title,
    original,
    creator,
    shopId: p.shopId,
    shop,
    players,
    system,
    expected,
    price,
    variants:p.variants,
    loss,
    story,
    booth: p.id,
    design: 0,
    groups: [],
    updated: Date.now(),
    spll:p.spll,
    id: uid(),
    rating: 0,
    fav: false,
    date: '',
    image: '',
  };
}
function boothLocal(d) {
  if (!d || !parseNo(String(d.id)) || typeof d.name !== 'string' || d.is_placeholder)
    throw Error('请选择 BOOTH 商品 JSON。');
  return readProduct({
    id: parseNo(String(d.id)),
    title: d.name,
    shop: d.shop?.name || '',
    shopId: parseShop(d.shop?.url || ''),
    summary: d.description || '',
    price: d.price ?? '',
    variants:boothVariants(d),
    parts: [],
    images: (Array.isArray(d.images)?d.images:[]).filter(Boolean).map(a=>({thumb:a.resized||a.original,original:a.original})),
  });
}
// Treat bookmark input like an untrusted file. Never navigate to a supplied
// URL, execute markup, automatically translate, or save a record on receipt.
function openBoothPickup(value){
  if(!value||value.length>185000)throw Error('书签资料过长或不完整。');
  const d=JSON.parse(decodeURIComponent(value));
  const str=(v,max=350)=>typeof v==='string'?v.trim().slice(0,max):'';
  const slug=validShop(d?.slug)?d.slug:'',shop=str(d?.shop,160)||slug;
  const valid=p=>typeof p?.id==='string'&&/^[1-9]\d{0,9}$/.test(p.id)&&!!str(p.title)&&
    !p.is_placeholder;
  if(Array.isArray(d?.list)){
    if(!slug||d.list.length>100)throw Error('店铺或列表无效。');
    const list=d.list.filter(valid).map(p=>({id:p.id,title:str(p.title),shop,shopId:slug,
      category:str(p.category,50),price:str(p.price,60),variants:[]}));
    if(!list.length)throw Error('没有可导入的商品。');
    shopDialog('https://'+slug+'.booth.pm/','want',{list,pages:Number(d.pages)||1,complete:d.complete===true});
    return;
  }
  if(!valid(d))throw Error('未找到可导入的商品。');
  const safeList=(a,n)=>Array.isArray(a)?a.slice(0,n):[];
  const parts=safeList(d.parts,40).map(p=>({label:str(p?.label,140),body:str(p?.body,11500)})).filter(p=>p.body);
  const summary=str(d.summary,4000);
  const images=[...new Map(safeList(d.images,12).map(url=>publicPhoto(url,d.id)).filter(Boolean).map(thumb=>{
    const key=thumb.split('/i/').at(-1);
    return [key,{thumb,original:thumb.replace(/\/c\/[^/]+\//,'/')}];
  })).values()];
  const variants=boothVariants({variants:safeList(d.variants,80).map(p=>({
    id:str(p?.id,60),name:str(p?.name,200),price:str(p?.price,40)
  }))});
  const product=readProduct({
    id:d.id,title:str(d.title),shop,shopId:slug,parts,images,variants,price:str(d.price,60),
    summary:parts.some(p=>p.body.includes(summary))?'':summary,
    warning:'已从 BOOTH 商品页带回，请核对后保存。'
  });
  product.direct=true;
  product.fromCopy=true;
  edit(null,true,product);
}
function boothInput(x, paint, quick) {
  const input = id('fbooth'),
    area = id('fetchArea'),
    go = id('getItem'),
    hint = id('boothHint'),
    submit = id('submit');
  let cancel = new AbortController(),
    current = 0;
  let pending=null;
  const stopPending=()=>{pending?.abort();pending=null};
  popupCleanup = () => {stopPending();cancel.abort()};
  const manual=id('manual'),rawText=id('rawText');
  const visit=document.createElement('a');
  visit.className='linkout';
  visit.target='_blank';
  visit.rel='noopener noreferrer';
  visit.textContent='打开商品页 ↗';
  visit.hidden=true;
  const quickCopy=document.createElement('div');
  quickCopy.className='sub';
  quickCopy.hidden=true;
  const jsonCopy=document.createElement('a');
  jsonCopy.className='linkout';
  jsonCopy.target='_blank';
  jsonCopy.rel='noopener noreferrer';
  jsonCopy.textContent='打开商品 JSON ↗';
  const pickupHelp=document.createElement('a');
  pickupHelp.className='linkout';
  pickupHelp.target='_blank';
  pickupHelp.rel='noopener noreferrer';
  pickupHelp.href='./bookmark.html';
  pickupHelp.textContent='添加「带回手记」书签 ↗';
  quickCopy.append(visit,'，点「带回手记」书签即可导入。',pickupHelp,document.createElement('br'),
    '也可以',jsonCopy,'，全选复制，再粘贴回上面的链接框。');
  hint.after(quickCopy);
  addScriptHelp(hint);
  const rawLink=id('rawLink');
  function linkToItem(no){
    go.textContent=!no&&parseShop(input.value)&&id('shopImport')?'按店铺导入':'获取';
    quickCopy.hidden=true;
    rawLink.hidden=!no;
    if(!no)return;
    const urls=itemPages(no,input.value);
    visit.href=urls.page;
    jsonCopy.href=rawLink.href=urls.json;
  }
  function pasted(p){
    const expected=parseNo(input.value);
    if(expected&&p.id!==expected&&!confirm('复制的商品编号是 #'+p.id+'，和输入的 #'+expected+' 不同。要改用复制的商品吗？'))return;
    current++;
    stopPending();
    go.disabled=false;
    go.textContent='获取';
    submit.disabled=submit.dataset.uploading==='1';
    if(p.fromCopy&&id('autoStory')?.checked){
      id('autoStory').checked=false;
      p.warning+=' 核对简介后可手动翻译。';
    }
    fill(p);
    rawText.value='';
    manual.open=false;
  }
  function pasteItem(e){
    const text=e.clipboardData?.getData('text/plain')||'';
    const html=e.clipboardData?.getData('text/html')||'';
    if(parseNo(text)||(parseShop(text)&&!text.includes('\n'))||(!text&&!html))return false;
    if(!/[\r\n]|^\s*[{<]/.test(text)&&!html.includes('shop__text'))return false;
    e.preventDefault();
    try{pasted(copiedProduct(text,html,parseNo(input.value)))}
    catch(err){
      hint.textContent=err.message;
      manual.open=true;
    }
    return true;
  }
  const picker=id('entryVersions');
  function showVersions(no){
    picker.dataset.booth=no||'';
    versionPicker(x,picker,id('fprice'));
  }
  showVersions(x.booth);
  function offline() {
    let n = parseNo(input.value);
    picker.hidden=!x.variants?.length||picker.dataset.booth!==n;
    linkToItem(n);
    let dup = matchesRecord(n, x.id);
    hint.textContent = n && dup ? '已经记录过《' + dup.title + '》，仍可另记一次。' : '';
  }
  input.oninput = () => {
    current++;
    stopPending();
    editor.halt();
    offline();
    area.replaceChildren();
    go.disabled = false;
    submit.disabled = false;
  };
  offline();
  const editor=storyEditor(x,cancel.signal,quick);
  function fill(p) {
    const v = draftOf(p),
      old = parseNo(input.value),
      dup = matchesRecord(p.id, x.id);
    if (
      (id('ftitle').value || id('fstory').value || x.image) &&
      !confirm('替换模组名、作者、概要等商品信息？你的简评、评分、跑团日期和实际时长会保留。')
    )
      return;
    if (old !== p.id && x.image) {
      x.image = '';
      paint();
    }
    input.value = p.id;
    linkToItem(p.id);
    quickCopy.hidden=true;
    x.shop = p.shop || '';
    x.shopId = p.shopId || '';
    if(!v.spll&&picker.dataset.booth===p.id)v.spll=id('fspll').value;
    for (let k of [
      'title',
      'creator',
      'original',
      'story',
      'players',
      'system',
      'expected',
      'price',
      'spll',
      'loss',
    ])
      id('f' + k).value = v[k] || '';
    if(picker.dataset.booth!==p.id){
      x.variants=[];
      x.variantKey='';
      x.price=p.price;
    }
    if(!x.variants?.length&&x.variantKey!=='manual')x.price=p.price;
    refreshVersions(x,p);
    showVersions(p.id);
    hint.textContent =
      (dup ? '此编号已在手记中。' : '') +
      (x.variants?.length>1?'已读取 '+x.variants.length+' 个版本，可在价格栏选择。':'') +
      (p.warning || '已填入商品资料。') +
      (p.shop ? '已将店铺名填为作者。' : '');
    paint();
    editor.import(v.story);
    // Do not put the other URLs in the DOM until the user asks for them.
    // The automatic import can also reuse its saved image for the first thumbnail.
    const photoButton = i => '<button type="button" data-photo="'+i+'" title="第 '+(i+1)+' 张">'+
      (i===0 ? '首图' : thumbHTML(p,i))+'</button>';
    area.innerHTML = (p.images.length
      ? '<div class="thumbs">'+photoButton(0)+
        (p.images.length>1 ? '<button type="button" class="link" id="morePhotos">查看其余 '+(p.images.length-1)+' 张</button>' : '')+
        '</div><p class="sub" id="photoState"></p>'
      : '') + '<button type="button" class="link" id="useOriginal">使用商品原名</button>';
    id('useOriginal').onclick = () => {
      id('ftitle').value = p.original;
    };
    const strip=area.querySelector('.thumbs'), more=id('morePhotos');
    if(more)more.onclick=()=>{
      more.remove();
      strip.insertAdjacentHTML('beforeend',p.images.slice(1).map((_,i)=>photoButton(i+1)).join(''));
    };
    async function pick(i) {
      const previousImage=x.image,previousDesign=x.design;
      let seq = ++current;
      submit.disabled = true;
      go.disabled = true;
      const photo = id('photoState');
      photo.textContent = '已填入资料，正在读取封面… ';
      const skip=document.createElement('button');
      skip.className='link';
      skip.type='button';
      skip.textContent='跳过封面';
      skip.onclick=()=>{
        current++;
        stopPending();
        photo.textContent='已跳过封面，可保存资料。';
        go.disabled=false;
        submit.disabled=submit.dataset.translating==='1'||submit.dataset.uploading==='1';
      };
      photo.append(skip);
      if(!pending)pending=new AbortController();
      try {
        let data = await fetchArt(p, i, pending.signal);
        if (seq !== current || !area.isConnected) return;
        if(x.image!==previousImage||x.design!==previousDesign||submit.dataset.uploading==='1'){
          photo.textContent='已保留手动选择的封面。';
          return;
        }
        x.image = data;
        paint();
        strip.querySelectorAll('[data-photo]').forEach(b=>{
          const active=Number(b.dataset.photo)===i;
          b.classList.toggle('selected',active);
          if(active&&i===0){
            const img=document.createElement('img');
            img.alt='商品图 1';img.src=data;b.replaceChildren(img);
          }
        });
        photo.textContent = '已选择第 ' + (i + 1) + ' 张，保存后封面留在本机。';
      } catch (e) {
        if (seq === current && area.isConnected){
          if(i===0)strip.querySelector('[data-photo="0"]').innerHTML=thumbHTML(p,0);
          photo.textContent = (p.direct&&document.documentElement.dataset.boothAutoCover!=='1'
            ?'请更新 BOOTH 读取脚本，以自动保存首图。':e.message || '封面读取失败。') + '可以重试、换图或手动上传。';
        }
      } finally {
        if (seq === current) {
          submit.disabled = submit.dataset.translating==='1'||submit.dataset.uploading==='1';
          go.disabled = false;
        }
      }
    }
    if(!strip)return;
    strip.onclick=e=>{
      const b=e.target.closest('[data-photo]');
      if(!b)return;
      const i=Number(b.dataset.photo);
      if(!installed() && (p.direct||p.fromFile) && !p.images[i].data){
        const u=p.images[i].thumb;
        if(/^https:\/\/booth\.pximg\.net\//.test(u))
          window.open(u.replace(/\/c\/[^/]+\//, '/'), '_blank', 'noopener,noreferrer');
        return;
      }
      pick(i);
    };
    pick(0);
  }
  go.onclick = async () => {
    let no = parseNo(input.value);
    if (!no) {
      if (parseShop(input.value) && id('shopImport')) {
        id('shopImport').click();
        return;
      }
      hint.textContent = '请输入商品编号或完整的 BOOTH 商品链接。';
      return;
    }
    editor.halt();
    stopPending();
    pending=new AbortController();
    linkToItem(no);
    let seq = ++current;
    go.disabled = true;
    submit.disabled = true;
    hint.textContent = '正在读取 #' + no + ' …';
    go.textContent='获取中…';
    let p;
    try {
      p = await fetchItem(no, pending.signal, input.value);
    } catch (e) {
      if (area.isConnected && seq === current) {
        hint.textContent=e.message;
        quickCopy.hidden=false;
        visit.hidden=false;
      }
    }
    if (!area.isConnected || seq !== current) return;
    go.disabled = false;
    go.textContent='获取';
    submit.disabled = submit.dataset.uploading==='1';
    if (p) fill(p);
  };
  rawText.onpaste=pasteItem;
  input.onpaste = e => {
    if(pasteItem(e))return;
    setTimeout(() => {
      if (area.isConnected && parseNo(input.value) && !x.image && !id('ftitle').value && !go.disabled) go.click();
    }, 0);
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      go.click();
    }
  };
  id('pasteData').onclick = () => {
    try {
      pasted(copiedProduct(rawText.value,'',parseNo(input.value)));
    } catch (err) {
      toast(err.message||'请粘贴公开商品页面、完整 JSON 或 HTML。');
    }
  };
  id('localFile').onchange = async (e) => {
    let f = e.target.files[0];
    if (!f) return;
    try {
      const data=await readItemFile(f);
      if(area.isConnected)pasted(data);
    } catch {
      toast('请选 BOOTH 商品页 HTML、MHTML 或 JSON。');
    }
  };
  return pasted;
}
async function readItemFile(file){
  if(!file||file.size>32*1024*1024)throw Error('单个商品网页不能超过 32 MB。');
  return fromContent(await file.text());
}
function batchDialog(dest = 'played') {
  modal(
    '批量导入 BOOTH',
    '<div class="stack">' +
      '<span class="sub" id="readerProgress" role="status" hidden></span>' +
      destinationField('batchDest', dest) + translationField() +
      '<textarea rows="4" id="batchText" aria-label="批量商品链接或编号" placeholder="每行一条商品链接或编号，最多 20 条，自动跳过重复编号"></textarea>'+
      '<details><summary>或从文件导入</summary><input id="batchFiles" type="file" multiple accept=".json,.html,.htm,.mhtml,.mht" aria-label="选择商品文件"></details>'+
      '<div class="between">'+
      check('batchPics', '一并保存封面', true) +
      '<button id="runBatch">获取资料</button></div><div id="results" class="stack"></div><div class="between"><span class="sub" id="bState"></span><button class="primary" id="applyBatch" disabled>导入所选</button></div></div>',
  );
  addScriptHelp(id('batchText'));
  let controller = new AbortController();
  popupCleanup = () => controller.abort();
  bindTranslation(controller.signal);
  let signal = controller.signal,
    saveBtn = id('applyBatch'),
    run = id('runBatch'),
    boxlist = id('results'),
    status = id('bState'),
    drafts = [];
  run.onclick = async () => {
    const links=!!id('batchText').value.trim();
    if(links&&id('batchFiles').files.length)return toast('请只填写链接或只选择文件。');
    const lines = links?id('batchText')
      .value.split(/[，,\s]+/)
      .filter(Boolean):Array.from(id('batchFiles').files);
    if (!lines.length || lines.length > 20) return toast(links?'请填写 1 到 20 条链接或编号。':'请选择 1 到 20 个商品文件。');
    const withArt = id('batchPics').checked, mode=importEngine();
    const issue=missingEngine(mode);
    if(issue)return toast(issue);
    if(mode==='local')prepareNative().catch(()=>{});
    const select=id('autoStory'),load=id('translationSetup');
    select.disabled=load.disabled=true;
    run.disabled = saveBtn.disabled = true;
    boxlist.replaceChildren();
    drafts = [];
    let seen = new Set(libraryRows().map((r) => r.booth));
    for (let [i, s] of lines.entries()) {
      if (signal.aborted) return;
      let n = links?parseNo(s):'', product,
        row = document.createElement('div');
      row.className = 'sub';
      boxlist.append(row);
      status.textContent = i + 1 + ' / ' + lines.length;
      if(!links){
        try{
          product=await readItemFile(s);
          if(signal.aborted)return;
          n=product.id;
        }catch{
          row.textContent=s.name+' · 未识别到商品资料';
          continue;
        }
      }
      if (!n || seen.has(n)) {
        row.textContent = n ? '#' + n + ' · 重复，已跳过' : String(s).slice(0, 36) + ' · 链接有误';
        continue;
      }
      seen.add(n);
      row.textContent = '#' + n + ' · 读取中…';
      try {
        let p = product || await fetchItem(n, signal, s),
          x = draftOf(p, i),
          warn = p.warning ? ' · 仅基本资料' : '';
        if (signal.aborted) return;
        if (withArt && p.images.length)
          try {
            x.image = await fetchArt(p, 0, signal);
          } catch {
            warn += ' · 缺封面';
          }
        if(mode){
          let reason='';
          const ok=await translateDraft(x,mode,signal,m=>{
            if(signal.aborted)return;
            reason=m;row.textContent='#'+n+' · '+m;
          });
          if(signal.aborted)return;
          if(!ok)warn+=' · '+esc(reason||'未翻译');
        }
        row.innerHTML = check('pick' + i, esc(x.title) + ' · #' + n + ' · '+esc(x.price)+
          (x.variants?.length>1?' · '+x.variants.length+' 个版本':'')+warn, true);
        drafts.push([x, row.querySelector('input')]);
      } catch (e) {
        row.textContent = '#' + n + ' · ' + e.message;
      }
    }
    if(signal.aborted)return;
    select.disabled=load.disabled=false;
    run.disabled = false;
    saveBtn.disabled = !drafts.length;
    status.textContent = '可导入 ' + drafts.length + ' 篇';
  };
  saveBtn.onclick = async () => {
    let next = drafts
      .filter(([, box]) => box.checked)
      .map(([x]) => normalize({ ...x, groups: idsFor(id('batchDest').value) }));
    if (!next.length) return toast('至少选择一篇');
    try {
      saveBtn.disabled = true;
      await save([...next, ...local]);
      closeModal();
      reset(next[0].groups[0]);
      toast('已导入 ' + next.length + ' 个模组');
    } catch (e) {
      saveBtn.disabled = false;
      fail(e);
    }
  };
}
function lacksCover(r){
  return !r.demo&&!r.image&&!(r.design>5)&&/^[1-9]\d{0,9}$/.test(r.booth);
}
function missingCovers(){return unique(libraryRows().filter(lacksCover).map(r=>r.booth))}
async function restoreCovers(){
  const numbers=missingCovers();
  if(!numbers.length)return toast('没有缺封面且带 BOOTH 编号的模组');
  modal('补齐 BOOTH 封面','<div class="stack"><p class="sub" id="coverInfo">只补缺图，保留手动选择的封面、标题、分组与评价。</p><progress id="restoreProgress" style="width:100%" value="0" max="'+numbers.length+'"></progress><p id="restoreNote" role="status"></p><div id="failedCovers" class="sub"></div><div class="formEnd"><button id="stopCovers">停止</button></div></div>');
  const c=new AbortController(),stop=id('stopCovers'),bar=id('restoreProgress'),note=id('restoreNote'),failed=id('failedCovers');
  popupCleanup=()=>c.abort();
  stop.onclick=closeModal;
  if(!installed()||document.documentElement.dataset.boothCovers!=='1'){
    bar.hidden=true;note.textContent='待补 '+numbers.length+' 个商品，请安装或更新读取脚本。';
    addScriptHelp(note,true);stop.textContent='关闭';return;
  }
  let saved=0,done=0,errors=[],pending=[],halt='';
  async function flush(){
    if(!pending.length)return;
    const added=new Map(pending);
    const changed=libraryRows().filter(x=>lacksCover(x)&&added.has(x.booth)).map(x=>({...x,image:added.get(x.booth),updated:Date.now()}));
    if(changed.length)await save(mergeLocal(changed));
    saved+=changed.length;pending=[];
  }
  stop.onclick=()=>{stop.disabled=true;c.abort()};
  try{
    for(const n of numbers){
      if(c.signal.aborted)break;
      note.textContent='正在补齐 '+(done+1)+' / '+numbers.length+' · BOOTH #'+n;
      try{
        const file=await localReader('/item/'+n+'/image/0',c.signal);
        if(c.signal.aborted)break;
        const image=await imageData(file);
        if(c.signal.aborted)break;
        pending.push([n,image]);
      }catch(e){
        if(c.signal.aborted)break;
        errors.push('#'+n+' '+e.message);
        if(/HTTP (429|403|401)|再次点击获取|请重新点/.test(e.message))halt='已暂停，请稍后再试。';
      }
      bar.value=++done;
      if(pending.length>=6)await flush();
      if(halt)break;
      if(done<numbers.length)await new Promise(r=>setTimeout(r,850));
    }
    if(note.isConnected)await flush();
  }catch(e){halt=e.message}
  if(!note.isConnected)return;
  note.textContent=(halt||(c.signal.aborted?'已停止。':'完成。'))+'已补齐 '+saved+' 篇，剩余 '+missingCovers().length+' 个商品。';
  failed.textContent=errors.slice(0,8).join('　');
  stop.disabled=false;stop.textContent='完成';stop.onclick=closeModal;
}
