'use strict';
let byAuthor = '',
  authorStars = [],
  authorNotes = {};
// Keep private notes separate from the display name used for exports.
function validNotes(v){
  const out=Object.create(null);
  if(v&&typeof v==='object'&&!Array.isArray(v))
    for(const [key,value] of Object.entries(v)){
      const name=key.trim().slice(0,160);
      const note=(typeof value==='string'?value:typeof value?.note==='string'?value.note:'').trim().slice(0,2000);
      const alias=typeof value?.alias==='string'?value.alias.trim().slice(0,80):'';
      if(name&&(note||alias))out[name]={alias,note};
    }
  return out;
}
function displayCreator(name){
  return name && authorNotes[name]?.alias || name || '';
}
function creatorChoice(name){
  const shown=displayCreator(name);
  return shown===name?name:shown+'（'+name+'）';
}
function editAuthorNote(name){
  if(!name)return false;
  const panel=document.createElement('dialog');
  panel.className='authorEditor';
  panel.setAttribute('aria-labelledby','noteTitle');
  panel.innerHTML='<form class="stack"><h3 id="noteTitle">作者备注</h3>'+
    '<p class="sub">原名　'+esc(name)+'</p>'+
    field('显示名',input('authorAlias',authorNotes[name]?.alias,'留空显示原名','maxlength="80"'))+
    '<p class="sub">显示名用于卡片、清单和导出图片。原名、店铺链接和收藏保持不变。</p>'+
    field('私人备注','<textarea rows="4" id="privateMemo" maxlength="2000">'+esc(authorNotes[name]?.note)+'</textarea>')+
    '<p class="sub">备注不会出现在图片和清单中。两项都会随备份和手动同步保存。</p>'+
    '<div role="alert" class="sub"></div><div class="row"><button type="button">取消</button>'+
    '<button class="primary" type="submit">保存</button></div></form>';
  document.body.append(panel);
  return new Promise(resolve=>{
    const form=panel.querySelector('form'),cancel=form.querySelector('button'),submit=form.querySelector('.primary');
    panel.onclose=()=>{panel.remove();resolve(panel.returnValue==='saved')};
    cancel.onclick=()=>panel.close();
    panel.oncancel=e=>{if(submit.disabled)e.preventDefault()};
    form.onsubmit=async e=>{
      e.preventDefault();
      if(submit.disabled)return;
      const alias=id('authorAlias').value.trim(),note=id('privateMemo').value.trim();
      const next=Object.assign(Object.create(null),authorNotes);
      if(alias||note)next[name]={alias,note};
      else delete next[name];
      submit.disabled=cancel.disabled=true;
      try{
        await write({authorNotes:next});
        authorNotes=next;
        panel.close('saved');
        render();
      }catch(error){
        submit.disabled=cancel.disabled=false;
        panel.querySelector('[role=alert]').textContent=error.message||'保存失败，请重试';
      }
    };
    panel.showModal();
  });
}
function noteButton(name){
  const has=!!(authorNotes[name]?.alias||authorNotes[name]?.note);
  return '<button type="button" class="link noteBtn" title="'+(has?'编辑':'添加')+'作者备注">'+(has?'备注 ✎':'+ 备注')+'</button>';
}
const isShelf = (value) => value === 'want' || value === 'bought';
const validShop = (s) => typeof s === 'string' && /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/.test(s);
const currentTheme = () => (document.documentElement.dataset.theme === 'night' ? 'night' : 'day');
const validStars = (v) =>
  Array.isArray(v)
    ? [...new Set(v.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()))]
    : [];
function setTheme(v) {
  const dark = v === 'night',
    mode = dark ? 'night' : 'day';
  document.documentElement.dataset.theme = mode;
  $('meta[name="theme-color"]').content = dark ? '#1d1e20' : '#faf9f6';
  const b = id('theme');
  b.innerHTML = icon(dark ? 'sun' : 'moon');
  b.title = dark ? '切换日间模式' : '切换夜间模式';
  b.setAttribute('aria-label', b.title);
  try {
    localStorage.setItem('interlude:theme', mode);
  } catch {}
}
function initCatalog() {
  setTheme(currentTheme());
  id('theme').onclick = () => setTheme(currentTheme() === 'night' ? 'day' : 'night');
  id('authors').onclick = authorDialog;
  initLibrary();
}
function starMarkup(i, n) {
  return (
    '<span class="starGlyph">' +
    icon('star', true, 'off') +
    (i <= n ? icon('star', true, 'over') : i - 0.5 === n ? icon('star', true, 'over half') : '') +
    '</span>'
  );
}
function ratingInput() {
  let s = '<output id="score" aria-live="polite"></output>';
  for (let i = 1; i <= 5; i++) {
    s += '<span class="rateSlot"><span class="art"></span>';
    for (let n of [i - 0.5, i])
      s +=
        '<button type="button" title="' +
        n +
        ' 星" aria-label="' +
        n +
        ' 星" value="' +
        n +
        '"></button>';
    s += '</span>';
  }
  return s;
}
function paintRating(n) {
  id('score').textContent = n ? n.toFixed(1) : '';
  $$('.rating .art').forEach((b, i) => (b.innerHTML = starMarkup(i + 1, n)));
  $$('.rating button').forEach((b) => b.setAttribute('aria-pressed', String(+b.value === n)));
}
function knownCreators() {
  return [
    ...new Set(
      [
        ...scope().map((x) => x.creator),
        ...authorStars,
      ].filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b, 'zh'));
}
async function storeAuthors(list) {
  const clean = validStars(list);
  await write({ authorStars: clean });
  authorStars = clean;
}
async function toggleAuthor(name) {
  if (!name) return;
  const on = authorStars.includes(name);
  await storeAuthors(on ? authorStars.filter((v) => v !== name) : [name, ...authorStars]);
  render();
  toast(on ? '已取消收藏作者' : '已收藏作者 · ' + displayCreator(name));
}
function authorButton(name) {
  const on = authorStars.includes(name),
    label = on ? '取消收藏作者' : '收藏作者';
  return '<button type="button" class="icon pin ' +
        (on ? 'on' : '') +
        '" title="' +
        label +
        '" aria-label="' +
        label +
        ' ' +
        esc(displayCreator(name)) +
        '" aria-pressed="' +
        on +
        '">' +
        icon('star', on) +
        '</button>';
}
function creatorLine(x, full = false) {
  if (!x.creator) return '';
  return (
    '<div class="credit"><button type="button" class="link writer" title="查看该作者的模组">' +
    esc(displayCreator(x.creator)) +
    '</button>' +
    authorButton(x.creator) +
    (full ? noteButton(x.creator) : '') +
    (full && x.shopId
      ? '<a class="linkout" target="_blank" rel="noopener" href="https://' +
        x.shopId +
        '.booth.pm/">店铺 ↗</a>'
      : '') +
    '</div>' +
    (full && authorNotes[x.creator]?.note ? '<p class="sub authorNote">' + esc(authorNotes[x.creator].note) + '</p>' : '')
  );
}
function bindAuthor(root, x) {
  const note = root.querySelector('.noteBtn');
  if (note)
    note.onclick = async (e) => {
      e.stopPropagation();
      try {
        if (!(await editAuthorNote(x.creator))) return;
        note.outerHTML = noteButton(x.creator);
        const old = root.querySelector('.authorNote');
        root.querySelector('.writer').textContent=displayCreator(x.creator);
        if(id('detailType'))drawType(id('detailType'),x,prefs.titleFont);
        const text = authorNotes[x.creator]?.note;
        if (old && text) old.textContent = text;
        else if (old) old.remove();
        else if (text) root.querySelector('.credit')?.insertAdjacentHTML('afterend', '<p class="sub authorNote">' + esc(text) + '</p>');
        bindAuthor(root, x);
      } catch (err) { fail(err); }
    };
  const author = root.querySelector('.writer'),
    pin = root.querySelector('.pin');
  if (author)
    author.onclick = (e) => {
      e.stopPropagation();
      if (box.open) closeModal();
      byAuthor = '=' + x.creator;
      id('search').value = '';
      render();
    };
  if (pin)
    pin.onclick = async (e) => {
      e.stopPropagation();
      try {
        await toggleAuthor(x.creator);
        if (root === body && box.open && pin.isConnected) {
          pin.outerHTML = authorButton(x.creator);
          bindAuthor(root, x);
        }
      } catch (err) {
        fail(err);
      }
    };
}
function authorDialog() {
  modal(
    '按作者筛选',
    '<div class="stack"><input id="writerQuery" placeholder="查找作者或店铺" aria-label="查找作者或店铺"><div class="row compact"><button id="anyWriter">全部作者</button>' +
      ('<button id="pinnedWriters">' + icon('star') + '收藏的作者</button>') +
      '<button id="unknownWriter">未填作者</button></div><div id="writers"></div></div>',
  );
  function choose(key) {
    byAuthor = key;
    id('search').value = '';
    closeModal();
    render();
  }
  id('anyWriter').onclick = () => choose('');
  id('unknownWriter').onclick = () => choose('!');
  if (id('pinnedWriters')) id('pinnedWriters').onclick = () => choose('*');
  function redraw() {
    const q = id('writerQuery').value.trim().toLowerCase();
    const list = id('writers');
    list.replaceChildren();
    let tally = new Map();
    for (let x of visibleSource()) tally.set(x.creator, (tally.get(x.creator) || 0) + 1);
    const authors = knownCreators().filter(v=>creatorChoice(v).toLowerCase().includes(q));
    authors.sort((a, b) => Number(authorStars.includes(b)) - Number(authorStars.includes(a)));
    for (const v of authors) {
      const row = document.createElement('div');
      row.className = 'authorRow';
      row.innerHTML =
        '<button type="button" class="link chooseWriter"><span>' +
        esc(displayCreator(v)) +
        '</span><small>' +
        (tally.get(v) || 0) +
        '</small></button>' +
        noteButton(v) +
        authorButton(v) +
        (authorNotes[v]?.note ? '<p class="sub authorNote">' + esc(authorNotes[v].note) + '</p>' : '');
      row.querySelector('.chooseWriter').onclick = () => choose('=' + v);
      const shop = libraryRows().find((x) => x.creator === v && validShop(x.shopId))?.shopId;
      if (shop) {
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'link shopLink';
        open.textContent = '店铺导入 ↗';
        open.onclick = () => shopDialog('https://' + shop + '.booth.pm/', filter);
        row.insertBefore(open, row.querySelector('.pin'));
      }
      const pin = row.querySelector('.pin');
      if (pin) pin.onclick = () => toggleAuthor(v).then(redraw).catch(fail);
      const nb = row.querySelector('.noteBtn');
      if (nb) nb.onclick = () => editAuthorNote(v).then(redraw).catch(fail);
      list.append(row);
    }
    if (!authors.length) list.textContent = '暂无符合条件的作者';
  }
  id('writerQuery').oninput = redraw;
  redraw();
  id('writerQuery').focus();
}
function parseShop(text) {
  const v = String(text || '')
    .trim()
    .toLowerCase();
  const m = v.match(/^(?:https?:\/\/)?([a-z0-9-]+)\.booth\.pm(?:[/?#].*)?$/);
  return m && validShop(m[1]) ? m[1] : '';
}
function likelyScenario(p) {
  const t = p.title.normalize('NFKC');
  if (
    /利用規約|シナリオ規約|規約について|お知らせ|立ち絵素材|素材集|素材セット|グッズ|アクリル|缶バッジ|キーホルダー|BGM集|配信用素材|専用素材|立ち絵のみ|素材のみ|部屋素材|トレーラー素材|ココフォリア部屋|シナリオの扱い|NPC立ち絵|シナリオ集の利用/i.test(
      t,
    )
  )
    return false;
  return (
    /TRPG|Tabletop RPG/i.test(p.category) ||
    /CoC|TRPG|クトゥルフ|タイマン|シナリオ|エモクロア|マダミス|\d+PL|模组|剧本|マーダーミステリー/i.test(
      t,
    )
  );
}
function readShopPage(slug,source){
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
      if (p.is_placeholder) {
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
      const title=Array.from(card.querySelectorAll('a[href*="/items/"]')).filter(a=>numberOf(a)===id)
        .map(a=>a.textContent.trim()).find(t=>t&&!/^(¥|￥|https?:)/.test(t))||
        anchor.getAttribute('title')||anchor.querySelector('img')?.alt||anchor.textContent.trim();
      if(!title||/^https?:/i.test(title))continue;
      const price=text.match(/¥\s*\d[\d,]*(?:\s*[~〜～-]\s*¥?\s*\d[\d,]*)?|\d[\d,]*\s*円|無料/)?.[0]||'';
      list.push({id,title:title.slice(0,350),shop,shopId:slug,price,variants:[],category:/TRPG/i.test(text)?'TRPG':''});
      seen.add(id);
    }
    if(!seen.size)throw Error('未识别到带编号的商品。请全选网页后复制，或导入保存的 HTML / MHTML 文件。');
    return {list,excluded};
}
function shopDialog(url = '', dest = 'want', pickup=null) {
  const canRead=installed();
  modal(
    '按店铺导入',
    '<div id="shopPane" class="stack">' +
      '<div class="row shopUrl">' +
      input('shopURL',parseShop(url)?url:'','https://店铺名.booth.pm/',
        'aria-label="BOOTH 店铺网址" autocomplete="off" autocapitalize="off" inputmode="url" enterkeyhint="go"') +
      '<button id="readShop">读取店铺</button><button id="stopShop" hidden>停止读取</button></div>'+
      '<div id="shopSource" class="stack">'+
      '<span class="sub" id="readerProgress" role="status" hidden></span>'+
      '<p class="sub" id="shopMsg" role="status">自动翻页，预选可能的模组，跳过已有商品。</p>'+
      '<button type="button" id="shopSession" hidden>按 BOOTH 登录状态补读</button>'+
      '<details id="manualShop"><summary>从店铺页面导入</summary>'+
      '<div class="stack"><p class="sub"><a class="linkout" target="_blank" rel="noopener noreferrer" id="visitShop" hidden>打开店铺 ↗</a> 等商品显示后全选网页并复制，粘贴到下面。也可以选择保存的店铺网页，支持分多页追加。</p>'+
      '<textarea id="shopClipboard" rows="2" aria-label="粘贴店铺页面" placeholder="在这里粘贴复制的店铺页面内容"></textarea>'+
      '<input id="shopFiles" type="file" accept=".html,.htm,.mht,.mhtml" multiple aria-label="选择保存的店铺网页">'+
      '<small class="sub">本机提取商品清单。复制时若丢失链接，请改用网页文件或<a href="./bookmark.html" class="linkout" target="_blank" rel="noopener noreferrer">带回手记书签 ↗</a>。</small></div></details>'+
      '</div><div id="catalog" hidden>'+
      '<div class="shopTools"><label class="shopSearch">'+icon('search')+
      '<input id="shopQuery" type="search" enterkeyhint="search" autocomplete="off" placeholder="搜索店内标题、编号或链接" aria-label="搜索店内商品"></label>'+
      '<button id="shopBulk" aria-controls="bulkTools" aria-expanded="false">批量'+icon('chevron')+'</button></div>'+
      '<div id="bulkTools" class="shopPanel" hidden>'+
      '<div class="shopActions"><button id="likely">仅选模组</button><button id="every">全选</button><button id="none">清空</button></div>'+
      '<div class="between bulkDest"><span id="bulkLabel">统一设置已勾选项</span><select id="shopDest" aria-labelledby="bulkLabel">'+
      opts(folderOptions(),dest)+'</select></div>'+
      '<p id="shopSummary" class="sub"></p>'+
      '<button class="link" id="onlyResults" hidden>只选当前结果，取消其他勾选</button></div>'+
      '<div class="checklist" id="products" aria-label="店内商品"></div>'+
      '<div id="shopExtras" class="shopPanel" hidden>'+
      check('enrich','补全简介和封面',canRead&&prefs.shopEnrich)+
      translationField(canRead&&prefs.shopTranslate&&!!translatorPrefs.mode)+
      '<p class="sub">只开翻译时不下载封面。两项都关闭时只导入基本资料。补全或翻译需启用 BOOTH 读取脚本，每次最多 120 件。</p></div>'+
      '<div class="shopEnd"><div id="picked" aria-live="polite"></div>'+
      '<button id="extraToggle" class="link" aria-expanded="false" aria-controls="shopExtras">'+icon('settings')+'<span>导入选项</span></button>'+
      '<button class="primary" id="bringShop">加入所选</button></div></div></div>',
  );
  const c = new AbortController(),
    signal = c.signal;
  box.classList.add('shopDialog');
  const heading=box.querySelector('h2');
  heading.innerHTML='<span id="storeName">按店铺导入</span><small id="shopCount"></small>';
  const sourceToggle=document.createElement('button');
  sourceToggle.className='link shopSourceToggle';
  sourceToggle.textContent='更多导入';
  sourceToggle.hidden=true;
  sourceToggle.setAttribute('aria-controls','shopSource');
  id('close').before(sourceToggle);
  const sessionButton=id('shopSession');
  const query=id('shopQuery'),source=id('shopSource'),bulk=id('bulkTools'),extras=id('shopExtras');
  const bulkButton=id('shopBulk'),optionsButton=id('extraToggle');
  let stopList,visible=[],currentQuery='';
  const cancelQuery=bindSearch(query,()=>filterShop(),90);
  popupCleanup=()=>{
    c.abort();
    cancelQuery();
    stopList?.();
    sourceToggle.remove();
    box.classList.remove('shopDialog','shopReady','shopWorking');
    box.style.removeProperty('--shopHeight');
    box.style.removeProperty('--shopTop');
  };
  function fitSheet(){
    if(!window.visualViewport)return;
    box.style.setProperty('--shopHeight',Math.round(visualViewport.height)+'px');
    box.style.setProperty('--shopTop',Math.round(visualViewport.offsetTop)+'px');
  }
  window.visualViewport?.addEventListener('resize',fitSheet,{signal});
  window.visualViewport?.addEventListener('scroll',fitSheet,{signal});
  fitSheet();
  const msg = id('shopMsg'),
    button = id('readShop'),
    urlField = id('shopURL'),
    list = id('products'),
    bring = id('bringShop'),
    catalog = id('catalog'),
    destField = id('shopDest'),
    enrich = id('enrich');
  const manual=id('manualShop'),visit=id('visitShop'),clip=id('shopClipboard');
  function showPanel(open){
    for(const [btn,panel] of [[sourceToggle,source],[bulkButton,bulk],[optionsButton,extras]]){
      panel.hidden=open!==panel;
      btn.setAttribute('aria-expanded',String(!panel.hidden));
    }
    sourceToggle.textContent=source.hidden?(skipped?'未读 '+skipped+' 件':'更多导入'):'收起';
    if(open===source&&items.length)manual.open=true;
  }
  sourceToggle.onclick=()=>showPanel(source.hidden?source:null);
  bulkButton.onclick=()=>{
    filterShop();
    showPanel(bulk.hidden?bulk:null);
    count();
  };
  optionsButton.onclick=()=>showPanel(extras.hidden?extras:null);
  query.onfocus=()=>showPanel(null);
  urlField.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();urlField.blur();button.click()}};
  function updateOptions(){
    const translate=!!importEngine();
    optionsButton.querySelector('span').textContent=enrich.checked?
      (translate?'翻译并补全':'补全已开'):(translate?'仅翻译':'导入选项');
    optionsButton.classList.toggle('hasExtras',translate||enrich.checked);
  }
  bindTranslation(signal,updateOptions,{followDefault:false});
  enrich.onchange=updateOptions;
  let items = [],
    seen,
    slug = '',
    next = 1,
    skipped = 0,
    duplicates = 0,
    working = false;
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  function count(){
    let total=0,inView=0;
    const qty=new Map();
    for(const i of items)if(i.checked)total++;
    for(const i of visible)if(i.checked){
      inView++;
      qty.set(i.folder,(qty.get(i.folder)||0)+1);
    }
    const outside=total-inView;
    id('picked').innerHTML='已选 '+total+' 件'+(outside?'<small>含其他 '+outside+' 件</small>':'');
    if(!bulk.hidden)id('shopSummary').textContent=Array.from(qty,([k,n])=>(k?groupName(k):'未分组')+' '+n).join(' · ');
    bring.disabled=working||!total;
    return outside;
  }
  function lock(on){
    working=on;
    box.classList.toggle('shopWorking',on);
    if(on){cancelQuery();showPanel(source);source.scrollTop=0}
    sourceToggle.disabled=urlField.disabled=button.disabled=clip.disabled=id('shopFiles').disabled=on;
    sessionButton.hidden=on||!items.length||document.documentElement.dataset.boothShopRetry!=='1';
    catalog.querySelectorAll('input,button,select').forEach(b=>b.disabled=on);
    count();
  }
  const stopShop=id('stopShop');
  let reading=null;
  stopShop.onclick=()=>reading?.abort();
  function showShopLink(){
    const shop=parseShop(urlField.value);
    visit.hidden=!shop;
    if(shop)visit.href='https://'+shop+'.booth.pm/'+(shop===slug&&next>1?'items?page='+next:'');
    else visit.removeAttribute('href');
  }
  showShopLink();
  function clearShop(){
    cancelQuery();
    stopList?.();
    items=[];
    visible=[];
    query.value=currentQuery='';
    list.replaceChildren();
    catalog.hidden=sourceToggle.hidden=sessionButton.hidden=true;
    box.classList.remove('shopReady');
    id('storeName').textContent='按店铺导入';
    id('shopCount').textContent='';
    showPanel(source);
  }
  urlField.oninput=()=>{
    slug='';
    next=1;
    clearShop();
    showShopLink();
    button.textContent='读取店铺';
    msg.textContent=parseShop(urlField.value)?'':'请输入作者的 BOOTH 店铺网址。';
  };
  function productRow(item){
    const {p}=item;
    const row=document.createElement('div');
    row.className='check productRow';
    const label=document.createElement('label');
    label.className='check';
    const tick=document.createElement('input');
    tick.type='checkbox';
    tick.checked=item.checked;
    const info=document.createElement('span');
    info.innerHTML=esc(p.title)+'<small>'+esc([p.category,'#'+p.id,p.price].filter(Boolean).join(' · '))+'</small>';
    label.append(tick,info);
    const target=destField.cloneNode(true);
    target.removeAttribute('id');
    target.removeAttribute('aria-labelledby');
    target.setAttribute('aria-label',p.title+' 加入位置');
    target.value=item.folder;
    target.disabled=tick.disabled=working;
    tick.onchange=()=>{
      item.checked=tick.checked;
      if(item.checked)target.value=item.folder=destField.value;
      count();
    };
    target.onchange=()=>{
      item.folder=target.value;
      tick.checked=item.checked=true;
      count();
    };
    row.append(label,target);
    return row;
  }
  function drawList(){
    stopList?.();
    stopList=renderPages(list,visible,productRow,32,list);
    if(!visible.length){
      const empty=document.createElement('div');
      empty.className='emptyShop';
      empty.textContent='没有匹配的商品';
      const clear=document.createElement('button');
      clear.className='link';
      clear.textContent='清除搜索';
      clear.onclick=()=>{query.value='';filterShop()};
      empty.append(clear);
      list.append(empty);
    }
    list.scrollTop=0;
    count();
  }
  function filterShop(force=false){
    cancelQuery();
    if(!force&&query.value===currentQuery)return;
    currentQuery=query.value;
    const terms=searchTerms(currentQuery);
    visible=terms.length?items.filter(i=>matchesTerms(terms,i.text,i.p.id)):items;
    id('shopCount').textContent=(terms.length?visible.length+' / ':'')+items.length+' 件';
    id('every').textContent=terms.length?'全选结果':'全选';
    id('none').textContent=terms.length?'清空结果':'清空';
    id('bulkLabel').textContent=terms.length?'设置结果中已选项':'统一设置已勾选项';
    id('onlyResults').hidden=!visible.length||visible.length===items.length;
    drawList();
  }
  function updateRows(){
    const rows=list.querySelectorAll('.productRow');
    rows.forEach((row,index)=>{
      row.querySelector('input').checked=visible[index].checked;
      row.querySelector('select').value=visible[index].folder;
    });
    count();
  }
  for(const k of ['likely','every','none','onlyResults']){
    id(k).onclick=()=>{
      if(k==='onlyResults'){
        const matches=new Set(visible);
        for(const i of items)if(!matches.has(i))i.checked=false;
      }
      for(const i of visible){
        const pick=k==='every'||k==='onlyResults'||(k==='likely'&&i.likely);
        if(pick&&!i.checked)i.folder=destField.value;
        i.checked=pick;
      }
      updateRows();
    };
  }
  destField.onchange=()=>{
    for(const i of visible)if(i.checked)i.folder=destField.value;
    updateRows();
  };
  function beginShop(v){
    clearShop();
    next=1;
    skipped=duplicates=0;
    slug=v;
    seen=new Set(libraryRows().map(r=>String(r.booth)));
  }
  function includeShop(data){
    for(const p of data.list){
      if(!/^[1-9]\d{0,9}$/.test(p.id)||p.shopId!==slug||typeof p.title!=='string')continue;
      const key=String(p.id);
      if(seen.has(key)){duplicates++;continue}
      seen.add(key);
      const likely=likelyScenario(p);
      const text=searchText([p.title,p.category,'#'+key,p.price,detectSPLL(p.title)].join(' '));
      items.push({p:{...p,id:key},text,likely,checked:likely,folder:destField.value});
    }
    skipped+=Number(data.excluded)||0;
    if(!items.length)return;
    id('storeName').textContent=items[0].p.shop||slug;
    if(catalog.hidden){
      box.classList.add('shopReady');
      catalog.hidden=sourceToggle.hidden=false;
      sessionButton.hidden=working||document.documentElement.dataset.boothShopRetry!=='1';
      body.scrollTop=0;
    }
    if(!working||!list.childElementCount){
      filterShop(true);
      if(!working)showPanel(null);
    }
  }
  if(pickup){
    beginShop(parseShop(url));
    includeShop(pickup);
    msg.textContent='书签带回 '+(pickup.pages||1)+' 页，'+items.length+' 件可选，跳过 '+duplicates+' 个重复编号。'+(pickup.complete?'':'可用脚本从首页补读全店，已有编号会跳过。');
    if(!pickup.complete)button.textContent='补读全店';
  }
  function readCopy(raw){
    if(raw.length>32*1024*1024)throw Error('请分开导入，每个页面最多 32 MB。');
    const shop=parseShop(urlField.value);
    if(!shop)throw Error('请先在上方填写店铺网址。');
    const data=readShopPage(shop,unpackBoothPage(raw).html);
    if(slug!==shop||!seen)beginShop(shop);
    const before=items.length;
    includeShop(data);
    showShopLink();
    count();
    msg.textContent='本页新增 '+(items.length-before)+' 件，共 '+items.length+' 件可选，跳过 '+duplicates+' 个重复编号。请核对后加入。';
    if(items.length)button.textContent='读取店铺';
  }
  clip.onpaste=e=>{
    if(working||!e.clipboardData)return;
    const raw=e.clipboardData.getData('text/html')||e.clipboardData.getData('text/plain');
    if(!raw)return;
    e.preventDefault();
    clip.value='';
    try{readCopy(raw)}catch(error){msg.textContent=error.message}
  };
  id('shopFiles').onchange=async e=>{
    const el=e.currentTarget,files=Array.from(el.files);
    if(working||!files.length)return;
    lock(true);
    const errors=[];
    try{
      for(const file of files){
        if(signal.aborted)return;
        try{
          if(file.size>32*1024*1024)throw Error('单页文件不能超过 32 MB。');
          const source=await file.text();
          if(signal.aborted)return;
          readCopy(source);
        }catch(error){errors.push(error.message)}
      }
      if(errors.length)msg.textContent=(items.length?items.length+' 件可选。':'')+errors.length+' 个文件未导入。'+errors[0];
    }finally{
      el.value='';
      if(!signal.aborted){
        lock(false);
        if(items.length){filterShop(true);showPanel(errors.length?source:null)}
      }
    }
  };
  addScriptHelp(id('shopMsg'));
  button.onclick = sessionButton.onclick = async event => {
    const session=event.currentTarget===sessionButton;
    if(!installed()||document.documentElement.dataset.boothShop!=='1'){
      showPanel(source);
      msg.textContent=readerTip();
      return;
    }
    const v = parseShop(urlField.value);
    if (!v) {
      msg.textContent = '请复制作者的店铺首页网址，例如 https://example.booth.pm/ 。';
      return;
    }
    if(session&&slug===v&&seen){
      // Keep the current selection and destinations, append only new IDs.
      next=1;
      skipped=duplicates=0;
    }else if(slug!==v||!next)beginShop(v);
    lock(true);
    manual.open=false;
    const current=new AbortController();
    let failed=false;
    const cancel=()=>current.abort();
    signal.addEventListener('abort',cancel,{once:true});
    reading=current;
    button.hidden=true;
    stopShop.hidden=false;
    try {
      for (let i = 0; next && i < 80; i++) {
        if (i) await delay(800);
        if(current.signal.aborted)throw Error('已停止读取。');
        msg.textContent = '正在读取第 ' + next + ' 页… 已找到 ' + items.length + ' 件新商品';
        const data = await localReader('/shop/' + slug + '/' + next, current.signal);
        if(current.signal.aborted)throw Error('已停止读取。');
        if (!Array.isArray(data?.list)) throw Error('未能识别店铺目录。');
        includeShop(data);
        const page = next;
        next = data.more ? page + 1 : 0;
        msg.textContent =
          '已读取 ' +
          page +
          ' 页，跳过 ' +
          duplicates +
          ' 个重复编号、' +
          skipped +
          ' 件未读商品。' +
          (skipped?'如有 R18 商品，请用同一浏览器打开店铺，按提示完成年龄确认后重读。也可通过单个商品链接或编号导入。':'') +
          (!next && !items.length
            ? (skipped?'':'没有可加入的新商品。')
            : next
              ? '可继续读取后续页。'
              : '请核对预选结果。');
      }
    } catch (e) {
      if(!signal.aborted){
        failed=true;
        showShopLink();
        manual.open=!current.signal.aborted;
        msg.textContent=(current.signal.aborted?'已停止读取。':'第 '+next+' 页 · '+e.message)+(items.length?' 已读取的商品仍可导入。':'');
      }
    } finally {
      signal.removeEventListener('abort',cancel);
      reading=null;
      stopShop.hidden=true;
      button.hidden=false;
      if (!signal.aborted) {
        button.textContent = next ? (next===1?'重试':'继续读取') : '重新读取';
        lock(false);
        if(items.length){filterShop(true);showPanel(failed?source:null)}
      }
    }
  };
  bring.onclick = async () => {
    if(working)return;
    filterShop();
    const selection=items.filter(i=>i.checked);
    if(!selection.length)return;
    const outside=count();
    if(outside&&!confirm('已选 '+selection.length+' 件，其中 '+outside+' 件不在当前搜索结果中。要一起加入吗？'))return;
    const mode=importEngine();
    const issue=missingEngine(mode);
    if(issue){showPanel(extras);return toast(issue)}
    if(mode==='local')prepareNative().catch(()=>{});
    const withDetails=enrich.checked,full=withDetails||!!mode;
    if(full&&!installed()){
      showPanel(extras);
      return toast('请先启用 BOOTH 读取脚本，或关闭补全和翻译。');
    }
    if (full && selection.length > 120) {
      showPanel(extras);
      toast('一次最多补全或翻译 120 件。关闭两项后可一次加入全部。');
      return;
    }
    const drafts = [];
    let incomplete = 0, untranslated=0;
    lock(true);
    try {
      for (const {p,folder:target} of selection) {
        if (signal.aborted) return;
        let draft = draftOf(readProduct(p), drafts.length);
        if (full) {
          if (drafts.length) await delay(900);
          if (signal.aborted) return;
          msg.textContent =
            (withDetails?'正在补全 ':'正在读取简介 ') + (drafts.length + 1) + ' / ' + selection.length + ' · ' + p.title;
          try {
            const detail = await fetchItem(p.id, signal);
            if(withDetails){
              draft = {...draftOf(detail, drafts.length),price:detail.price||draft.price,
                variants:detail.variants.length?detail.variants:draft.variants,spll:detail.spll||draft.spll};
              if(detail.images.length)draft.image=await fetchArt(detail,0,signal);
            }else{
              draft.story=detail.story;
            }
            if (detail.warning) incomplete++;
          } catch (e) {
            if (signal.aborted) return;
            incomplete++;
          }
        }
        if (mode && !(await translateDraft(draft,mode,signal,m=>{
          if(!signal.aborted)msg.textContent=(drafts.length+1)+' / '+selection.length+' · '+m;
        }))) untranslated++;
        drafts.push(normalize({ ...draft, groups: idsFor(target), shopId: slug }));
      }
      if (signal.aborted) return;
      await save([...drafts, ...local]);
      if (signal.aborted) return;
      closeModal();
      reset(drafts.every(x=>x.groups[0]===drafts[0].groups[0])?drafts[0].groups[0]:'all');
      toast(
        '已按选择加入 ' +
          drafts.length +
          ' 个模组' +
          (incomplete ? '，其中 ' + incomplete + ' 个资料不完整' : '') + (untranslated?'，'+untranslated+' 个未翻译':''),
      );
    } catch (e) {
      if (!signal.aborted) {
        lock(false);
        msg.textContent = e.message;
      }
    }
  };
}
async function deleteRecords(rows) {
  if (!rows.length || rows.some((r) => r.demo)) return;
  const ids = new Set(rows.map((r) => r.id));
  const what = rows.length === 1 ? '《' + rows[0].title + '》' : rows.length + ' 条选中记录';
  if (
    !confirm(
      '确认从本机删除' +
        what +
        '？此操作无法撤销。',
    )
  )
    return;
  await save(
    local.filter((r) => !ids.has(r.id)),
    [...new Set([...removed, ...ids])],
  );
  resetSelection();
  closeModal();
  toast('已从本机删除 ' + rows.length + ' 条');
}
