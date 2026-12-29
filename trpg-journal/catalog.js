'use strict';
let byAuthor = '',
  authorStars = [],
  authorNotes = {};
// Private notes about an author, keyed by the author name. Never published.
function validNotes(v){
  const out={};
  if(v&&typeof v==='object'&&!Array.isArray(v))
    for(const [k,t] of Object.entries(v))
      if(typeof k==='string'&&k.trim()&&typeof t==='string'&&t.trim())out[k.trim().slice(0,160)]=t.trim().slice(0,2000);
  return out;
}
async function editAuthorNote(name){
  if(onlineView||!name)return false;
  const text=prompt('作者备注 · '+name+'\n（仅本机保存，留空则删除）',authorNotes[name]||'');
  if(text===null)return false;
  const next={...authorNotes};
  if(text.trim())next[name]=text.trim().slice(0,2000);else delete next[name];
  await write({authorNotes:next});
  authorNotes=next;
  toast(text.trim()?'已保存作者备注':'已删除作者备注');
  return true;
}
function noteButton(name){
  if(onlineView)return '';
  const has=!!authorNotes[name];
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
        ...(onlineView ? [] : authorStars),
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
  if (onlineView || !name) return;
  const on = authorStars.includes(name);
  await storeAuthors(on ? authorStars.filter((v) => v !== name) : [name, ...authorStars]);
  render();
  toast(on ? '已取消收藏作者' : '已收藏作者 · ' + name);
}
function authorButton(name) {
  const on = authorStars.includes(name),
    label = on ? '取消收藏作者' : '收藏作者';
  return onlineView
    ? ''
    : '<button type="button" class="icon pin ' +
        (on ? 'on' : '') +
        '" title="' +
        label +
        '" aria-label="' +
        label +
        ' ' +
        esc(name) +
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
    esc(x.creator) +
    '</button>' +
    authorButton(x.creator) +
    (full ? noteButton(x.creator) : '') +
    (full && x.shopId
      ? '<a class="linkout" target="_blank" rel="noopener" href="https://' +
        x.shopId +
        '.booth.pm/">店铺 ↗</a>'
      : '') +
    '</div>' +
    (full && !onlineView && authorNotes[x.creator] ? '<p class="sub authorNote">' + esc(authorNotes[x.creator]) + '</p>' : '')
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
        const text = authorNotes[x.creator];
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
      (onlineView ? '' : '<button id="pinnedWriters">' + icon('star') + '收藏的作者</button>') +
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
    const authors = knownCreators().filter((v) => v.toLowerCase().includes(q));
    if (!onlineView)
      authors.sort((a, b) => Number(authorStars.includes(b)) - Number(authorStars.includes(a)));
    for (const v of authors) {
      const row = document.createElement('div');
      row.className = 'authorRow';
      row.innerHTML =
        '<button type="button" class="link chooseWriter"><span>' +
        esc(v) +
        '</span><small>' +
        (tally.get(v) || 0) +
        '</small></button>' +
        noteButton(v) +
        authorButton(v) +
        (authorNotes[v] && !onlineView ? '<p class="sub authorNote">' + esc(authorNotes[v]) + '</p>' : '');
      row.querySelector('.chooseWriter').onclick = () => choose('=' + v);
      const shop = onlineView
        ? ''
        : libraryRows().find((x) => x.creator === v && validShop(x.shopId))?.shopId;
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
  modal(
    '按店铺导入',
    '<div class="stack">' +
      '<span class="sub" id="readerProgress" role="status" hidden></span>' +
      '<div class="row shopUrl">' +
      input(
        'shopURL',
        parseShop(url) ? url : '',
        'https://店铺名.booth.pm/',
        'aria-label="BOOTH 店铺网址" autocomplete="off"',
      ) +
      '<button id="readShop">读取店铺</button><button id="stopShop" hidden>停止读取</button></div><p class="sub" id="shopMsg" role="status">'+
      '自动翻页，预选可能的模组，跳过已有商品。</p>'+
      '<details id="manualShop"><summary>从店铺页面导入</summary>'+
      '<div class="stack"><p class="sub"><a class="linkout" target="_blank" rel="noopener noreferrer" id="visitShop" hidden>打开店铺 ↗</a> 等商品显示后全选网页并复制，粘贴到下面。也可以选择保存的店铺网页，支持分多页追加。</p>'+
      '<textarea id="shopClipboard" rows="2" aria-label="粘贴店铺页面" placeholder="在这里粘贴复制的店铺页面内容"></textarea>'+
      '<input id="shopFiles" type="file" accept=".html,.htm,.mht,.mhtml" multiple aria-label="选择保存的店铺网页">'+
      '<small class="sub">本机提取商品清单。复制时若丢失链接，请改用网页文件或<a href="./bookmark.html" class="linkout" target="_blank" rel="noopener noreferrer">带回手记书签 ↗</a>。</small></div></details>'+
      '<div id="catalog" hidden class="stack"><div class="between"><b id="storeName"></b><div class="row"><button class="link" id="likely">仅选模组</button><button class="link" id="every">全选</button><button class="link" id="none">清空</button></div></div>' +
      '<div class="between bulkDest"><span>统一设置已勾选项</span><select id="shopDest" aria-label="统一设置已勾选项">' +
      opts(folderOptions(),dest) +
      '</select></div>' +
      '<div class="checklist" id="products"></div>' +
      translationField()+check('enrich','逐个补全简介和封面（较慢，每次最多 120 个）',false)+
      '<p class="sub">保存名称、作者、价格和编号。之后可在编辑页补全资料。</p>' +
      '<div class="between"><span class="sub" id="picked"></span><button class="primary" id="bringShop">加入所选</button></div></div></div>',
  );
  const c = new AbortController(),
    signal = c.signal;
  popupCleanup = () => c.abort();
  const msg = id('shopMsg'),
    button = id('readShop'),
    urlField = id('shopURL'),
    list = id('products'),
    bring = id('bringShop'),
    catalog = id('catalog'),
    destField = id('shopDest'),
    enrich = id('enrich');
  bindTranslation(signal,mode=>{ if(mode)enrich.checked=true });
  enrich.onchange=()=>{ if(!enrich.checked)id('autoStory').checked=false };
  let items = [],
    seen,
    slug = '',
    next = 1,
    skipped = 0,
    duplicates = 0,
    working = false;
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  function count() {
    const checked = items.filter((i) => i.box.checked),
      n = checked.length;
    const summary = folderOptions().map(([k])=>k)
      .map((k) => {
        const qty = checked.filter((i) => i.target.value === k).length;
        return qty ? (k?groupName(k):'未分组') + ' ' + qty : '';
      })
      .filter(Boolean);
    id('picked').textContent =
      '已选 ' + n + ' / ' + items.length + (n ? ' · ' + summary.join(' · ') : '');
    bring.disabled = working || !n;
  }
  function lock(on) {
    working = on;
    urlField.disabled = button.disabled = id('shopClipboard').disabled = id('shopFiles').disabled = on;
    catalog.querySelectorAll('input,button,select').forEach((b) => (b.disabled = on));
    count();
  }
  const stopShop=id('stopShop');
  let reading=null;
  stopShop.onclick=()=>reading?.abort();
  const manual=id('manualShop'),visit=id('visitShop'),clip=id('shopClipboard');
  function showShopLink(){
    const shop=parseShop(urlField.value);
    visit.hidden=!shop;
    if(shop)visit.href='https://'+shop+'.booth.pm/'+(shop===slug&&next>1?'items?page='+next:'');
    else visit.removeAttribute('href');
  }
  showShopLink();
  urlField.oninput = () => {
    slug = '';
    showShopLink();
    next = 1;
    catalog.hidden = true;
    button.textContent = '读取店铺';
    msg.textContent = parseShop(urlField.value)?'':'请输入作者的 BOOTH 店铺网址。';
  };
  for (const k of ['likely', 'every', 'none'])
    id(k).onclick = () => {
      for(const i of items){
        const pick=k==='every'||(k==='likely'&&likelyScenario(i.p));
        if(pick&&!i.box.checked)i.target.value=destField.value;
        i.box.checked=pick;
      }
      count();
    };
  destField.onchange = () => {
    for (const i of items) if (i.box.checked) i.target.value = destField.value;
    count();

  };
  function append(p) {
    const row = document.createElement('div');
    row.className = 'check productRow';
    const label = document.createElement('label');
    label.className = 'check';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = likelyScenario(p);
    box.disabled = working;
    box.onchange = ()=>{if(box.checked)target.value=destField.value;count()};
    const info = document.createElement('span');
    info.innerHTML =
      esc(p.title) +
      '<small>' +
      esc([p.category, '#' + p.id, p.price].filter(Boolean).join(' · ')) +
      '</small>';
    label.append(box, info);
    const target = document.createElement('select');
    target.setAttribute('aria-label', p.title + ' 加入位置');
    target.innerHTML = opts(folderOptions(),destField.value);
    target.onchange = () => {
      box.checked = true;
      count();
    };
    row.append(label, target);
    list.append(row);
    items.push({ p, box, target });
  }
  function beginShop(v){
    items=[];
    next=1;
    skipped=duplicates=0;
    slug=v;
    list.replaceChildren();
    catalog.hidden=true;
    seen=new Set(libraryRows().map(r=>String(r.booth)));
  }
  function includeShop(data){
    for(const p of data.list){
      if(!/^[1-9]\d{0,9}$/.test(p.id)||p.shopId!==slug||typeof p.title!=='string')continue;
      if(seen.has(p.id)){duplicates++;continue}
      seen.add(p.id);
      append(p);
    }
    skipped+=Number(data.excluded)||0;
    if(items.length){
      id('storeName').textContent=items[0].p.shop;
      catalog.hidden=false;
    }
    count();
  }
  if(pickup){
    beginShop(parseShop(url));
    includeShop(pickup);
    id('autoStory').checked=enrich.checked=false;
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
    id('autoStory').checked=enrich.checked=false;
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
    }finally{el.value='';if(!signal.aborted)lock(false)}
  };
  addScriptHelp(id('shopMsg'));
  button.onclick = async () => {
    if(!installed()||document.documentElement.dataset.boothShop!=='1')return msg.textContent=readerTip();
    const v = parseShop(urlField.value);
    if (!v) {
      msg.textContent = '请复制作者的店铺首页网址，例如 https://example.booth.pm/ 。';
      return;
    }
    if(slug!==v||!next)beginShop(v);
    lock(true);
    manual.open=false;
    const current=new AbortController();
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
          ' 个受限商品。' +
          (!next && !items.length
            ? '没有可加入的新商品。'
            : next
              ? '可继续读取后续页。'
              : '请核对预选结果。');
      }
    } catch (e) {
      if(!signal.aborted){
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
      }
    }
  };
  bring.onclick = async () => {
    const selection = items.filter((i) => i.box.checked);
    if (!selection.length || working) return;
    const mode=importEngine();
    const issue=missingEngine(mode);
    if(issue)return toast(issue);
    if(mode==='local')prepareNative().catch(()=>{});
    const full = !!enrich?.checked || !!mode;
    if(full&&!installed())return toast('逐个补全需要读取脚本，可先取消勾选。');
    if (full && selection.length > 120) {
      toast('一次最多补全 120 个。可取消补全，一次加入全部。');
      return;
    }
    const drafts = [];
    let incomplete = 0, untranslated=0;
    lock(true);
    try {
      for (const { p, target } of selection) {
        if (signal.aborted) return;
        let draft = draftOf(readProduct(p), drafts.length);
        if (full) {
          if (drafts.length) await delay(900);
          if (signal.aborted) return;
          msg.textContent =
            '正在补全 ' + (drafts.length + 1) + ' / ' + selection.length + ' · ' + p.title;
          try {
            const detail = await fetchItem(p.id, signal);
            draft = {...draftOf(detail, drafts.length),price:detail.price||draft.price,
              variants:detail.variants.length?detail.variants:draft.variants,spll:detail.spll||draft.spll};
            if (detail.images.length) draft.image = await fetchArt(detail, 0, signal);
            if (detail.warning) incomplete++;
          } catch (e) {
            if (signal.aborted) return;
            incomplete++;
          }
        }
        if (mode && !(await translateDraft(draft,mode,signal,m=>{
          if(!signal.aborted)msg.textContent=(drafts.length+1)+' / '+selection.length+' · '+m;
        }))) untranslated++;
        drafts.push(normalize({ ...draft, groups: idsFor(target.value), shopId: slug }));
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
  if (onlineView || !rows.length || rows.some((r) => r.demo)) return;
  const ids = new Set(rows.map((r) => r.id));
  const released = published.some((x) => ids.has(x.id));
  const what = rows.length === 1 ? '《' + rows[0].title + '》' : rows.length + ' 条选中记录';
  if (
    !confirm(
      '确认从本机删除' +
        what +
        '？此操作无法撤销。' +
        (released ? '线上内容仍会保留，需重新上传公开文件才能撤下。' : ''),
    )
  )
    return;
  await save(
    local.filter((r) => !ids.has(r.id)),
    [...new Set([...removed, ...ids])],
  );
  resetSelection();
  closeModal();
  toast('已从本机删除 ' + rows.length + ' 条' + (released ? '，线上内容未改动' : ''));
}
