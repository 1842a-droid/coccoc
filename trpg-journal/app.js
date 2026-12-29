'use strict';
const $ = (sel) => document.querySelector(sel),
  id = (k) => document.getElementById(k),
  $$ = (sel) => Array.from(document.querySelectorAll(sel));
const paths = {

  menu:'M3 6h18M3 12h18M3 18h18',
  library:'M4 4h4v16H4zM11 4v16M14 5l4-1 4 15-4 1z',
  inbox:'M3 14l3-10h12l3 10v6H3ZM3 14h5l2 3h4l2-3h5',
  folder:'M2 6a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z',
  users:'M15 21v-2a6 5 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M17 4a3 3 0 0 1 0 6M18 14q4 1 4 6',
  check:'M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1M7 12l3 3 7-7',
  tick:'M5 12l5 5 9-10',chevron:'M9 6l6 6-6 6',
  car:'M3 11l2-6q.3-1 2-1h10q1.7 0 2 1l2 6M4 11h16q2 0 2 2v5H2v-5q0-2 2-2M5 18v2h2v-2m10 0v2h2v-2M6 14h2m8 0h2M2 9h2m16 0h2',
  upload:'M4 15v5h16v-5M12 15V3m-5 5 5-5 5 5',
  moon: 'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  more: 'M4 12h.6M12 12h.6M20 12h.6',
  import: 'M3 5h18v15H3ZM3 10h18M9 10v10',
  plus: 'M12 4v16M4 12h16',
  x: 'M5 5l14 14M19 5L5 19',
  export: 'M4 14v6h16v-6M12 3v12m-5-5 5 5 5-5',
  settings:
    'M9 3l.6-1h4.8l.8 2.6 2.2 1.3 2.7-.5 2.2 4-1.9 2v2l1.9 2-2.3 4-2.6-.6-2.3 1.3-.7 2H9.6l-.8-2.3-2-1-2.8.5-2.3-4 2-2v-2.5l-2-2 2.3-4 2.8.7 2-1.2Z M15.6 12a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 1 1 7.2 0',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  sort: 'M4 5h12M4 10h9M4 15h5M18 8v12m-3-3 3 3 3-3',
  grid: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
  list: 'M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12',
  heart: 'M12 21C8 17 2 13 2 8.5 2 3 8 1 12 6c4-5 10-3 10 2.5C22 13 16 17 12 21Z',
  star: 'M12 2l3 6.5 7 1-5 5 1 7-6-3.4-6 3.4 1-7-5-5 7-1Z',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  book: 'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  crown: 'M3 6l5 5 4-7 4 7 5-5-2 11H5ZM6 21h12',
  date: 'M3 5h18v16H3ZM7 3v5M17 3v5M3 11h18',
  lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 7v-3',
  pen: 'M14 5l5 5M4 15L17 2l5 5L9 20l-6 1Z',
  pic: 'M3 3h18v18H3ZM3 17l6-6 5 5 3-3 4 4M15 8h1',
};
function icon(k, fill = false, cl = '') {
  return (
    '<svg class="' +
    cl +
    '" aria-hidden="true" viewBox="0 0 24 24" fill="' +
    (fill ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    paths[k] +
    '"/></svg>'
  );
}
$$('[data-icon]').forEach((b) => b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon)));
const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
const uid = () => crypto.randomUUID(),
  today = () =>
    new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const sample = [
  [
    '群星沉眠之夜',
    '2026-05-23',
    'PL',
    4,
    5,
    '双人 · 秘匿',
    '夏夜，你们收到了两张没有署名的车票。终点是一座十年前便已废弃的海边车站。',
    '最喜欢站台上交换秘密的那一幕。明明都知道末班车快来了，两个人却谁也不肯先把话说完。',
    '2PL',
  ],
  [
    '春日来信',
    '2026-04-19',
    'KP',
    6,
    4,
    '青春 · 校园',
    '毕业典礼前一天，空无一人的教室里出现了四封信。寄件人填的都是十年后的自己。',
    '四个人读信时的反应完全不同。带团时可以给毕业留言多留些时间，这桌最后写了整整一页。',
    '4PL',
  ],
  [
    '雾中回廊',
    '2026-03-12',
    'PL',
    5,
    4,
    '推理 · 悬疑',
    '迷雾笼罩着旧宅。每当整点钟声响起，长廊尽头就会多出一扇门。',
    '线索藏在不同人的证词里，复盘时才发现自己从第一幕就在帮凶手圆谎。',
    '3PL',
  ],

  ['落日航线','2026-02-17','PL',3,4.5,'双人 · 公路片','在日落之前，沿着海岸线找到那座停运的电台。','沿海公路的最后一段很适合放慢节奏。','2PL'],
  ['紫藤花未眠','','',0,0,'校园 · 秘匿','每到深夜，旧校舍里的紫藤就会开花。','','4PL'],
  ['深海来客','','',0,0,'推理 · 深海','你们从海底研究站收到了来自陆地的求救信号。','','3PL'],
].map(([title, date, role, hours, rating, tags, story, review, players], i) => ({
  title,
  date,
  role,
  hours: hours?String(hours):'',
  rating:i===1?4.5:rating,
  tags,
  story,
  review,
  players,

  groups: i<4?[role,'played',...(i===2?['bought']:[])]:[i===4?'want':'bought'],
  creator:['深蓝观测所','四月通信','林间书屋','海盐放映室','花时社','蓝鲸电台'][i],
  price:['¥ 800','¥ 500','¥ 1,200','¥ 600','¥ 400','¥ 750'][i],
  updated:6-i,
  demo: true,
  id: 'example' + i,
  system: 'CoC 6版',
  fav: i === 0 || i === 3,
  design: i,
}));
const defaults = {
  name: '幕间手记',
  view: 'grid',
  cols: 3,
  accent: '#7355b8',
  titleFont: 1,
  bodyFont: 0,
  showDemo: true,
};
let prefs = { ...defaults },
  db,
  local = [],
  published = [],
  removed = [],
  pubOK = false,
  filter = 'all',
  examples = false,
  onlineView = false,
  posterPrefs = {},
  popupCleanup = null;
const box = id('box'),
  body = id('body');
function modal(title, html, wide = false) {
  setDrawer(false);
  id('deleteNow')?.remove();
  popupCleanup?.();
  popupCleanup = null;
  box.classList.toggle('wide', wide);
  $('h2').textContent = title;
  body.innerHTML = html;
  body.scrollTop = 0;
  if (!box.open) box.showModal();
  id('close').focus({ preventScroll: true });
}
function closeModal() {
  id('deleteNow')?.remove();
  popupCleanup?.();
  popupCleanup = null;
  box.close();
  body.replaceChildren();
}
id('close').onclick = closeModal;
box.oncancel = (e) => {
  e.preventDefault();
  closeModal();
};
let nt;
function toast(s) {
  let t = id('toast');
  (box.open ? box : document.body).append(t);
  t.style.position = box.open ? 'absolute' : 'fixed';
  t.textContent = s;
  clearTimeout(nt);
  nt = setTimeout(() => (t.textContent = ''), 3400);
}
function download(blob, name) {
  if (!blob) throw Error('没有可保存的文件');
  let a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const asJSON = (o) => new Blob([JSON.stringify(o)], { type: 'application/json' });
const rawFields = [
  'id',
  'title',
  'system',
  'players',
  'hours',
  'date',
  'role',
  'tags',
  'booth',
  'story',
  'review',
  'image',
  'author',
  'creator',
  'shop',
  'original',
  'price',
  'expected',
  'loss',
  'shopId',
  'sourceStory','spll','buyNote',
];
function normalize(x,treeData=folders) {
  if (!x || typeof x.title !== 'string') throw Error('记录格式不正确');
  const r = {};
  for (const k of rawFields) r[k] = String(x[k] ?? '').trim();
  if (!/^[a-zA-Z0-9_-]{1,90}$/.test(r.id)) r.id = uid();
  if (!r.title) r.title = '未命名模组';
  if (!/^data:image\/(png|webp|jpeg|gif);base64,[A-Za-z0-9+/=]+$/.test(r.image)) r.image = '';
  r.role = ['KP','PL','其他'].includes(r.role)?r.role:'';
  r.groups = membership(x,treeData);
  r.tags = tagsOf(r.tags).join(' · ');
  r.spll = r.spll.replace(/^splle?\s*[:：#]?\s*/i,'') || detectSPLL(r.original+' '+r.title+' '+r.story);
  r.updated = Number.isFinite(x.updated)?x.updated:Number(x.added)||Date.parse(r.date)||0;
  r.shared = !isShelf(x.shelf) && x.shared===true;
  r.creator = r.creator || r.shop;
  if (!validShop(r.shopId)) r.shopId = '';
  r.rating =
    Number.isInteger(x.rating * 2) && typeof x.rating === 'number' && x.rating >= 0 && x.rating <= 5
      ? x.rating
      : 0;
  r.design = CoverArt.valid(x.design) ? x.design : 0;
  r.booth = (r.booth.match(/items\/(\d+)/) || r.booth.match(/^#?(\d+)$/))?.[1] || '';
  restoreVersions(r,x);
  r.fav = x.fav === true;
  return r;
}
function useDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('trpg-journal:' + location.pathname.replace(/index\.html$/, ''), 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => {
      db = req.result;
      resolve();
    };
    req.onerror = () => reject(req.error);
  });
}
function read(key) {
  return new Promise((res, rej) => {
    const q = db.transaction('kv').objectStore('kv').get(key);
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
function write(obj) {
  return new Promise((res, rej) => {
    if (!db) {
      rej(Error('无法写入本机，请允许浏览器存储'));
      return;
    }
    let t = db.transaction('kv', 'readwrite');
    for (let [k, v] of Object.entries(obj)) t.objectStore('kv').put(v, k);
    t.oncomplete = res;
    t.onabort = () => rej(Error('保存失败，请检查浏览器剩余空间'));
  });
}
function records() {
  return libraryRows();
}
function libraryRows() {
  const map = new Map(published.map((x) => [x.id, x]));
  for (let k of removed) map.delete(k);
  for (let x of local) map.set(x.id, x);
  return [...map.values()];
}
async function save(next, del = removed) {
  await write({ local: next, removed: del });
  local = next;
  removed = del;
  onlineView = false;
  render();
}
function saveOne(x) {
  x={...x,updated:Date.now()};
  return save(
    [x, ...local.filter((y) => y.id !== x.id)],
    removed.filter((k) => k !== x.id),
  );
}
function fail(e) {
  toast(e.message || '操作失败，请重试');
}
function opts(arr, v) {
  return arr
    .map(
      ([k, t]) =>
        '<option value="' +
        esc(k) +
        '" ' +
        (String(k) === String(v) ? 'selected' : '') +
        '>' +
        esc(t) +
        '</option>',
    )
    .join('');
}
const optionsFont = (v) =>
  opts(
    fontList.map(([l], i) => [i, l]),
    v,
  );
const field = (label, html) =>
  '<label class="field"><span>' + label + '</span>' + html + '</label>';
const input = (k, v = '', ph = '', extra = '') =>
  '<input id="' + k + '" value="' + esc(v) + '" placeholder="' + esc(ph) + '" ' + extra + '>';
function check(k, label, v) {
  return (
    '<label class="check"><input type="checkbox" id="' +
    k +
    '" ' +
    (v ? 'checked' : '') +
    '>' +
    label +
    '</label>'
  );
}
function stars(n) {
  return n
    ? '<span class="stars" title="' +
        n +
        ' 星" role="img" aria-label="' +
        n +
        ' 星">' +
        [1, 2, 3, 4, 5].map((i) => starMarkup(i, n)).join('') +
        '</span>'
    : '';
}

function meta(x) {
  const data=[x.system,x.players,x.hours?duration(x.hours):x.expected].filter(Boolean);
  return `<div class="meta">${x.groups.filter(folder).map(k=>`<span style="--tint:${folder(k).color}">${esc(groupName(k))}</span>`).join('')}${esc(data.join(' · '))}</div>`;
}
function duration(s) {
  return /^[0-9.]+$/.test(s) ? s + ' h' : s;
}
function coverHTML(x) {
  return x.image
    ? '<img loading="lazy" class="cover" src="' + x.image + '" alt="">'
    : '<canvas class="cover" width="900" height="494" aria-hidden="true"></canvas>';
}
function scope() {
  return onlineView ? published : examples ? sample.map(x=>({...x,groups:cleanGroups(x.groups)})) : records();
}
function sorted(arr) {
  return [...arr].sort((a, b) => {
    switch (id('sort').value) {
      case 'rating':
        return b.rating - a.rating;
      case 'title':
        return a.title.localeCompare(b.title, 'zh');

      case 'asc':return a.date.localeCompare(b.date);
      case 'desc':return b.date.localeCompare(a.date);
      default:return b.updated-a.updated;
    }
  });
}
let coverObserver;
function render() {
  examples=!onlineView&&!records().length&&!removed.length&&prefs.showDemo&&pubOK;
  const all=scope(), rows=shown();
  for(const k of selected)if(!all.some(x=>x.id===k))selected.delete(k);
  const hours=all.reduce((n,x)=>n+(Number(x.hours)||0),0);
  id('journalName').textContent=prefs.name;
  id('counts').textContent=`${all.length} 个模组　·　${+hours.toFixed(1)} 小时`;
  renderRail(rows);
  id('demoBar').hidden = !(examples || onlineView);
  $('#demoBar span').textContent = onlineView
    ? '访客视图 · 仅显示已上传的公开记录'
    : '虚构示例 · 新建模组后自动隐藏';
  id('hideDemo').textContent = onlineView ? '返回本机' : '隐藏示例';
  for (let v of ['grid', 'list']) id(v).classList.toggle('active', prefs.view === v);
  const cards = id('cards');
  coverObserver?.disconnect();
  if (rows.length > 15 && typeof IntersectionObserver !== 'undefined') {
    coverObserver = new IntersectionObserver(
      (entries, obs) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || !entry.target.isConnected) continue;
          const i = Number(entry.target.dataset.rowIndex);
          drawType(entry.target, rows[i], prefs.titleFont, i);
          obs.unobserve(entry.target);
        }
      },
      { rootMargin: '500px' },
    );
  } else coverObserver = null;
  cards.className = prefs.view;
  cards.replaceChildren();
  for (let [ix, x] of rows.entries()) {
    let c = document.createElement('article');
    c.className = 'card';
    c.tabIndex = 0;
    c.setAttribute('aria-label', x.title + '，查看记录');
    c.dataset.key=x.id;
    const pills=tagsOf(x.tags);
    const stamp=x.date?.replaceAll('-','.')||x.price||(x.booth?'#'+x.booth:'');
    c.innerHTML=`<div class="artwork${x.image?'':' typeArtwork'}">${coverHTML(x)}
      <button class="pick" title="选择模组" aria-label="选择 ${esc(x.title)}">${icon('tick')}</button>
      <button class="heart ${x.fav?'on':''}" aria-label="${x.fav?'取消收藏':'收藏'}">${icon('heart',x.fav)}</button>
      </div><div class="cardBody">
      <div class="nameRow"><h3 title="${esc(x.title)}">${esc(x.title)}</h3>
      ${!onlineView&&!x.demo?`<button class="icon quickEdit" title="编辑模组" aria-label="编辑 ${esc(x.title)}">${icon('pen')}</button>`:''}</div>
      <div class="byline">${creatorLine(x)}<small>${esc([x.system,x.players].filter(Boolean).join(' · '))}</small></div>
      <div class="pills">${x.groups.filter(folder).map(k=>`<button data-group="${k}" style="--tint:${folder(k).color}">${esc(groupName(k))}</button>`).join('')}${pills.map(t=>`<button data-label="${esc(t)}"># ${esc(t)}</button>`).join('')}</div>
      <p class="summary">${esc(x.review||x.story||x.buyNote||'')}</p>
      <div class="cardEnd">${stars(x.rating)||`<span>${esc(x.booth?'BOOTH #'+x.booth:'暂无评分')}</span>`}<span>${esc(stamp)}</span></div></div>`;
    if (!x.image) {
      const canvas = c.querySelector('canvas');
      if (coverObserver) {
        canvas.dataset.rowIndex = ix;
        coverObserver.observe(canvas);
      } else drawType(canvas, x, prefs.titleFont, ix);
    }
    c.onclick=()=>selecting?togglePick(x):detail(x);
    c.onkeydown=e=>{if(e.key==='Enter'&&e.target===c)c.click()};
    c.querySelector('.pick').onclick=e=>{e.stopPropagation();togglePick(x)};
    for(const b of c.querySelectorAll('[data-group],[data-label],.quickEdit'))b.onclick=e=>{
      e.stopPropagation();
      if(b.dataset.group)changeView(b.dataset.group);
      else if(b.dataset.label)chooseTag(b.dataset.label);
      else edit(x);
    };
    bindAuthor(c, x);
    c.querySelector('a')?.addEventListener('click', (e) => e.stopPropagation());
    c.querySelector('.heart').onclick = (e) => {
      e.stopPropagation();
      if (onlineView) return toast('访客预览下无法修改收藏');
      if (x.demo) {
        sample.find(y=>y.id===x.id).fav = !x.fav;
        render();
      } else saveOne({ ...x, fav: !x.fav }).catch(fail);
    };
    cards.append(c);
  }

  refreshSelection(rows);
  if(!rows.length){
    const searching=byAuthor||byTag||id('search').value;
    cards.innerHTML=`<div class="empty">${icon('inbox')}${searching?'没有匹配的模组':onlineView?'暂无公开模组':'这里还没有模组'}
       ${searching?'<button id="reset">清除筛选</button>':onlineView?'':'<button id="first">新建模组</button>'}</div>`;
    if(id('first'))id('first').onclick=()=>edit();
    if(id('reset'))id('reset').onclick=()=>changeView(filter);
  }
}
id('hideDemo').onclick = () => {
  if (onlineView) onlineView = false;
  else {
    prefs.showDemo = false;
    write({ prefs }).catch(fail);
  }
  reset();
};
id('home').onclick = () => {
  onlineView = false;
  reset();
  window.scrollTo(0, 0);
};
id('search').oninput = render;
id('sort').onchange = render;
for (let v of ['grid', 'list'])
  id(v).onclick = () => {
    prefs.view = v;
    render();
    write({ prefs }).catch(fail);
  };
function sourceLine(x) {
  const info = [
    x.original && x.original !== x.title ? x.original : '',

    selectedVariant(x)?.name, x.price, x.spll?'SPLL:'+x.spll:'',
    x.expected ? '预计 ' + x.expected : '',
    x.loss ? '撕卡率 ' + x.loss : '',
  ].filter(Boolean);
  return info.length ? '<div class="sub">' + info.map(esc).join('　') + '</div>' : '';
}
function detail(x) {
  modal(
    x.demo ? '示例模组' : '模组详情',
    '<div class="stack">' +
      (x.image ? '<img class="detailCover" alt="模组封面" src="' + x.image + '">' : '<canvas id="detailType" class="detailCover" width="900" height="494"></canvas>') +
      '<div><div class="between"><h3 class="detailTitle">' +
      esc(x.title) +
      '</h3>' +
      stars(x.rating) +
      '</div>' +
      creatorLine(x, true) +
      meta(x) +
      sourceLine(x) +
      '<div class="sub">' +
      [x.date, x.tags, x.author ? '手记 / ' + x.author : ''].filter(Boolean).map(esc).join('　') +
      (x.booth
        ? '　<a class="linkout" target="_blank" rel="noopener" href="https://booth.pm/zh-cn/items/' +
          x.booth +
          '">BOOTH #' +
          x.booth +
          ' ↗</a>'
        : '') +
      '</div></div>' +
      [
        ['模组概要', x.story],
        ['个人简评', x.review],
        ['简介原文', x.sourceStory!==x.story?x.sourceStory:''],
        ['购买备注', x.buyNote],
      ]
        .map(([k, v]) =>
          v ? '<div class="detailLabel">' + k + '</div><p class="detail">' + esc(v) + '</p>' : '',
        )
        .join('') +
      '<div class="formEnd">' +
      (onlineView || x.demo ? '' : '<button id="deleteNow" class="link red">删除</button>') +
      (onlineView
        ? ''
        : '<button id="edit">' + icon('pen') + (x.demo ? '用作模板' : '编辑记录') + '</button>') +
      '<button id="single" class="primary">' + icon('export') + '导出图片</button>' +
      '</div></div>',
  );
  if(id('detailType'))drawType(id('detailType'),x,prefs.titleFont);
  if (id('deleteNow')) {
    id('close').before(id('deleteNow'));
    id('deleteNow').onclick = () => deleteRecords([x]).catch(fail);
  }
  if (id('edit')) id('edit').onclick = () => edit(x);
  bindAuthor(body, x);
  if (id('single')) id('single').onclick = () => studio(x);
}
async function imageData(file) {
  let im;
  try{im=await createImageBitmap(file,{imageOrientation:'from-image'})}
  catch{
    const url=URL.createObjectURL(file);
    try{im=await picture(url)}finally{URL.revokeObjectURL(url)}
  }
  let s = Math.min(1, 1500 / im.width, 2400 / im.height);
  let cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(s * im.width));
  cv.height = Math.max(1, Math.round(s * im.height));
  let c = cv.getContext('2d');
  c.fillStyle = 'white';
  c.fillRect(0, 0, cv.width, cv.height);
  c.drawImage(im, 0, 0, cv.width, cv.height);
  im.close?.();
  return cv.toDataURL('image/jpeg', 0.88);
}
id('new').onclick = () => edit();
id('quick').onclick = () => {
  edit(null, true);
  id('fbooth').focus();
};
function showMenu(toggle) {
  if(toggle)id('restoreCovers').dataset.items=missingCovers().join(',');
  id('menu').hidden = !toggle;
  id('more').setAttribute('aria-expanded', String(toggle));
}
id('more').onclick = () => showMenu(id('menu').hidden);
document.addEventListener('click', (e) => {
  if (!e.target.closest('#more')) showMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') showMenu(false);
});


function edit(src,quick=false,pickup=null) {
  const fresh=!src||src.demo;
  const x=fresh?{id:uid(),groups:idsFor(currentFolder()),tags:byTag,design:0,
    system:'CoC 6版',fav:filter==='fav',rating:0,shared:false,creator:byAuthor.startsWith('=')?byAuthor.slice(1):''}:{...src};
  const f = (k, l, p = '', extra = '') => field(l, input('f' + k, x[k], p, extra)),
    a = (k, l, p) =>
      field(
        l,
        '<textarea id="f' + k + '" rows="4" placeholder="' + p + '">' + esc(x[k]) + '</textarea>',
      );
  modal(

    quick?'从 BOOTH 导入':fresh?'新建模组':'编辑模组',
    '<form class="stack" id="entry">' +
    '<details class="importBox" '+(quick?'open':'')+'><summary>BOOTH 导入'+(!quick&&x.booth?' · #'+x.booth:'')+'</summary>'+
      '<div class="reader"><div class="between"><b>BOOTH</b>' +
      (fresh
        ? '<div class="row"><button type="button" class="link" id="shopImport">按店铺导入</button><button type="button" class="link" id="batch">批量导入 ↗</button></div>'
        : '') +
      '</div>' +
      '<div class="row">' +
      input(
        'fbooth',
        x.booth,
        '粘贴链接、编号或商品页内容',
        'autocomplete="off" aria-label="BOOTH 链接或编号"',
      ) +
      '<button type="button" id="getItem">获取</button></div><div class="sub" id="boothHint" role="status"></div><div id="fetchArea"></div>' +
      translationField() +
      '<span id="readerProgress" class="sub" hidden role="status"></span>' +
      '<details id="manual"><summary>其他方式 · 书签、文件或 JSON</summary><div class="stack"><a class="linkout" target="_blank" rel="noopener noreferrer" href="./bookmark.html">添加「带回手记」书签 ↗</a><p class="sub">选择保存的商品网页，或粘贴页面内容、JSON 或 HTML。<a id="rawLink" class="linkout" target="_blank" rel="noopener" hidden>打开商品 JSON ↗</a></p><input type="file" id="localFile" accept=".json,.html,.htm,.mhtml,.mht"><textarea id="rawText" rows="2" placeholder="粘贴商品页内容、JSON 或 HTML"></textarea><button type="button" id="pasteData">从内容提取</button></div></details></div>' +
      '</details>'+
      f('title', '模组名称 *', '可填写中文译名', 'required') +
      f('creator', '模组作者', '默认使用 BOOTH 店铺名', 'list="knownCreators"') +
      '<datalist id="knownCreators">' +
      knownCreators()
        .map((v) => '<option value="' + esc(v) + '"></option>')
        .join('') +
      '</datalist>' +

      '<div><b>文件夹</b><div class="chips" id="groupPick">'+groupChips(x.groups)+'</div></div>'+
      a('review', '个人简评', '写下评价或想法…') +
      '<div class="between scoreRow"><b>个人评分<small>左半星 · 右整星</small></b><div class="row rating">' +
      ratingInput() +
      '</div></div>' +
      f('tags', '标签', '逗号分隔，例如 HO1，青梅竹马，秘匿') +

      '<div class="chips suggest">'+tagSuggestions()+'</div>'+
      a('story', '模组概要', '粘贴 BOOTH 公开简介…') +

      '<div id="storyDock"></div>'+storyTools()+
      '<details><summary>商品信息 · 价格与 SPLL</summary><div class="stack">'+
      '<div class="versionPicker" id="entryVersions" hidden></div>'+
      '<div class="two">'+f('price','日元价格','¥ 800')+f('spll','SPLL 编号','E……')+'</div>'+
      f('original', '商品原名') +
      a('buyNote', '购买备注（仅本机）', '例如等再贩、想和谁拼团…') +

      '</div></details><details><summary>跑团信息 · 日期、人数与时长</summary><div class="stack">'+
      '<div class="two">'+
      f('date', '跑团日期', '', 'type="date"') +
      f('system', '规则', 'CoC 6版') +
      f('players', '人数', '2PL') +
      f('hours', '实际时长（小时）', '4.5', 'inputmode="decimal"') +
      f('expected', '预计时长') +
      f('loss', '撕卡率') +
      '</div>' +
      f('author', '手记署名', '选填') +

      '</div></details><details id="artDetails"><summary>封面</summary><div class="stack coverEditor">'+
      '<input type="file" id="file" hidden accept="image/jpeg,image/png,image/webp,image/gif"><button id="upload" type="button" class="upload" aria-label="上传或更换封面"></button>'+
      '<div class="coverActions"><button id="randomCover" type="button">随机封面</button><button id="colorCover" type="button">只换配色</button><button id="pickCovers" type="button" aria-expanded="false" aria-controls="artChoices">一次看 6 张</button></div>'+
      '<div id="artChoices" hidden><div id="coverGrid" role="group" aria-label="候选封面"></div><div class="between"><span class="sub">点选预览，保存后生效</span><button class="link" type="button" id="moreCovers">换一批</button></div></div>'+
      '<div class="coverActions minor"><button type="button" class="link" id="prevCover" hidden>‹ 上一张</button><button type="button" class="link" id="nextCover" hidden>下一张 ›</button><button type="button" class="link" id="undoCover" hidden>还原</button><button type="button" class="link" id="uploadLinkArt">上传图片</button><button type="button" class="link" id="clearImg">移除</button></div>'+
      '</div></details><div class="row">'+
      check('ffav', '收藏模组', x.fav) +
      check('fshared', '加入公开清单', x.shared) +
      '</div>'+
      '<div class="formEnd">' +
      (!fresh ? '<button type="button" id="del" class="link red">删除记录</button>' : '') +
      '<button type="button" id="cancel">取消</button><button class="primary" id="submit">保存</button></div></form>',
  );
  const drawNext=CoverArt.deck(),historyArt=[],choices=[];
  const details=id('artDetails'),grid=id('coverGrid'),gallery=id('artChoices');
  let step=-1,frameId,chosenImage=x.image||'';
  function coverRecord(){
    return {...x,title:id('ftitle').value,creator:id('fcreator').value,system:id('fsystem').value,
      players:id('fplayers').value,booth:parseNo(id('fbooth').value)};
  }
  function paintArt(){
    if(!details.open||!details.isConnected)return;
    const record=coverRecord();
    if(!x.image)drawType(id('coverPreview'),record,prefs.titleFont);
    if(!gallery.hidden)for(const [i,b] of Array.from(grid.children).entries()){
      const cacheKey=JSON.stringify([record.title,record.creator,record.system,record.players,record.booth,record.shop,choices[i]]);
      if(b.dataset.painted!==cacheKey){
        drawType(b.firstElementChild,{...record,design:choices[i],image:''},prefs.titleFont);
        b.dataset.painted=cacheKey;
      }
      b.setAttribute('aria-pressed',String(!x.image&&x.design===choices[i]));
    }
  }
  function refreshArt(){
    if(!details.open)return;
    cancelAnimationFrame(frameId);
    frameId=requestAnimationFrame(paintArt);
  }
  function setGallery(open){
    gallery.hidden=!open;
    id('pickCovers').textContent=open?'收起预览':'一次看 6 张';
    id('pickCovers').setAttribute('aria-expanded',String(open));
  }
  const repaint=()=>{
    if(chosenImage!==(x.image||'')){
      chosenImage=x.image||'';historyArt.length=0;step=-1;
      if(x.image){x.design=0;setGallery(false)}
    }
    id('upload').innerHTML=x.image?'<img alt="更换封面" src="'+x.image+'">':
      '<canvas id="coverPreview" width="900" height="494" aria-label="文字封面"></canvas>';
    id('clearImg').hidden=!x.image&&!x.design;
    id('colorCover').hidden=!!x.image||!!x.design&&x.design<CoverArt.BASE;
    id('randomCover').textContent=x.design&&!x.image?'换一张':'随机封面';
    id('prevCover').hidden=step<1;
    id('nextCover').hidden=step+1>=historyArt.length;
    id('undoCover').hidden=step<1;
    refreshArt();paintRating(x.rating);
  };
  function goArt(i){
    if(!historyArt[i])return;
    step=i;Object.assign(x,historyArt[i]);chosenImage=x.image||'';repaint();
  }
  function chooseArt(design){
    if(x.design===design&&!x.image)return;
    if(step<0){historyArt.push({image:x.image||'',design:x.design||0});step=0}
    historyArt.splice(step+1);
    historyArt.push({image:'',design});
    if(historyArt.length>96)historyArt.splice(1,1);
    goArt(historyArt.length-1);
  }
  function showSix(){
    const shown=CoverArt.idFor(coverRecord()),used=new Set();
    choices.length=0;grid.replaceChildren();
    for(let i=0;i<6;i++){
      let seed;
      do{seed=drawNext(shown)}while(used.has(seed%64)||shown>=CoverArt.BASE&&seed%64===shown%64);
      used.add(seed%64);choices.push(seed);
      const b=document.createElement('button');
      b.type='button';b.setAttribute('aria-label','选用第 '+(i+1)+' 张封面');
      b.innerHTML='<canvas width="360" height="198"></canvas>';
      b.onclick=()=>chooseArt(seed);grid.append(b);
    }
    setGallery(true);refreshArt();
  }
  const importBooth=boothInput(x, repaint, quick);

  bindSuggestions(id('ftags'));
  const firstTarget=()=>$('#groupPick input:checked')?.value||'';
  if(!quick)id('ftitle').focus();
  if (id('shopImport'))
    id('shopImport').onclick = () => {
      if (
        (id('ftitle').value || id('freview').value || id('fbuyNote').value) &&
        !confirm('切换到店铺导入将关闭当前表单，是否继续？')
      )
        return;
      shopDialog(id('fbooth').value, firstTarget());
    };
  if (id('batch'))
    id('batch').onclick = () => {
      if (
        (id('ftitle').value || id('freview').value || id('fbuyNote').value) &&
        !confirm('切换到批量导入将关闭当前表单，是否继续？')
      )
        return;
      batchDialog(firstTarget());
    };
  repaint();
  if(pickup)importBooth(pickup);
  id('cancel').onclick = closeModal;
  id('upload').onclick = () => id('file').click();
  details.ontoggle=refreshArt;
  id('uploadLinkArt').onclick=()=>id('file').click();
  id('randomCover').onclick=()=>{
    const current=CoverArt.idFor(coverRecord());
    let seed=drawNext(current);
    if(current>=CoverArt.BASE&&current%64===seed%64)seed=drawNext(current);
    chooseArt(seed);
  };
  id('colorCover').onclick=()=>chooseArt(CoverArt.recolor(CoverArt.idFor(coverRecord())));
  id('prevCover').onclick=()=>goArt(step-1);
  id('nextCover').onclick=()=>goArt(step+1);
  id('undoCover').onclick=()=>goArt(0);
  id('pickCovers').onclick=()=>{
    if(!gallery.hidden)return setGallery(false);
    if(!choices.length)return showSix();
    setGallery(true);refreshArt();
  };
  id('moreCovers').onclick=showSix;
  for(const k of ['ftitle','fcreator','fsystem','fplayers','fbooth'])id(k).addEventListener('input',refreshArt);
  id('clearImg').onclick=()=>chooseArt(0);
  id('file').onchange = async (e) => {
    let f = e.target.files[0],
      button = id('submit');
    if (!f) return;
    e.target.value = '';
    button.dataset.uploading='1';
    button.disabled = true;
    try {
      x.image = await imageData(f);
      if (button.isConnected) repaint();
    } catch {
      toast('图片无法打开，请换用 PNG 或 JPG');
    } finally {
      button.dataset.uploading='0';
      button.disabled = button.dataset.translating==='1'||!!id('getItem')?.disabled;
    }
  };
  $$('.rating button').forEach(
    (b) =>
      (b.onclick = () => {
        x.rating = x.rating === Number(b.value) ? 0 : Number(b.value);
        paintRating(x.rating);
      }),
  );
  if (id('del')) id('del').onclick = () => deleteRecords([src]).catch(fail);
  id('entry').onsubmit = async (e) => {
    e.preventDefault();
    if(id('submit').disabled||id('submit').dataset.translating==='1'||id('submit').dataset.uploading==='1')return;
    for (let k of rawFields) if (id('f' + k)) x[k] = id('f' + k).value.trim();
    if (!x.title) return toast('请填写模组名称');

    x.groups=$$('#groupPick input:checked').map(b=>b.value);
    x.buyNote = id('fbuyNote').value;
    if (!x.booth) {
      x.shop = '';
      x.shopId = '';
    }
    x.shared = id('fshared').checked;
    x.fav = id('ffav').checked;
    if(x.image)x.design=0;
    const boothNumber=parseNo(x.booth);
    if(id('entryVersions').dataset.booth!==boothNumber){
      if(x.variants?.length&&x.variantKey!=='manual')x.price='';
      x.variants=[];
      x.variantKey='';
    }
    let r = normalize({ ...x, booth: boothNumber });
    if (
      r.booth &&
      src?.booth &&
      r.booth !== src.booth &&
      src.shopId === r.shopId &&
      r.shop === src.shop
    ) {
      r.shopId = '';
      r.shop = '';
    }
    if (x.booth && !r.booth) return toast('请填写数字编号或 BOOTH 商品链接');
    if (
      r.booth &&
      r.booth !== src?.booth &&
      matchesRecord(r.booth, r.id) &&
      !confirm('已记录过此模组，仍要另存一次吗？')
    )
      return;
    try {
      await saveOne(r);
      if(fresh&&!shown().some(y=>y.id===r.id))reset(r.groups[0]);
      closeModal();
      toast('已保存到本机');
    } catch (e) {
      fail(e);
    }
  };
}

const uploadBase = 'https://github.com/1842a-droid/coccoc/upload/gh-pages/trpg-journal';
function applyPrefs() {
  let s = document.documentElement.style;
  s.setProperty('--cols', prefs.cols);
  s.setProperty('--p', prefs.accent);
  s.setProperty('--dayAccent', prefs.accent);
  s.setProperty('--light', prefs.accent + '1c');
  s.setProperty('--hero', prefs.accent + '20');
  s.setProperty(
    '--title',
    prefs.titleFont === 1
      ? '"Songti SC","Noto Serif CJK SC","SimSun",serif'
      : fontCSS(prefs.titleFont),
  );
  s.setProperty('--body', fontCSS(prefs.bodyFont));
  document.title = prefs.name + ' · 幕间手记';
  const k = prefs.titleFont;
  Promise.all([
    loadFace(
      k,
      prefs.name +
        records()
          .concat(sample)
          .map((x) => x.title)
          .join(''),
    ),
    loadFace(prefs.bodyFont),
  ])
    .then(() => {
      if (k === prefs.titleFont && k > 1) render();
    })
    .catch(() => toast('部分网络字体加载失败，已使用系统字体'));
}
const fontHelp =
  '<div class="sub">网络字体来自 <a class="linkout" href="https://fonts.zeoseven.com/" target="_blank" rel="noopener">ZeoSeven Fonts ↗</a>，首次使用需要联网。</div>';
function cleanPrefs(p) {
  let a = { ...defaults };
  if (!p) return a;
  if (typeof p.name === 'string' && p.name.trim()) a.name = p.name.trim().slice(0, 36);
  if (/^#[0-9a-f]{6}$/i.test(p.accent)) a.accent = p.accent;
  for (let k of ['titleFont', 'bodyFont'])
    if (Number.isInteger(p[k]) && p[k] < 16 && fontList[p[k]]) a[k] = p[k];
  if ([2, 3, 4].includes(p.cols)) a.cols = p.cols;
  a.view = p.view === 'list' ? 'list' : 'grid';
  a.showDemo = p.showDemo !== false;
  return a;
}
id('restoreCovers').onclick=restoreCovers;
id('syncDevices').onclick=syncDevices;
id('translationSettings').onclick = () => openTranslationSettings();
id('settings').onclick = () => {
  modal(
    '网站设置',
    '<form id="config" class="stack">' +
      '<button type="button" class="between" id="configTranslation">翻译与密钥<span class="sub">' + esc(translatorLabel()) + ' ›</span></button>' +
      field('手记标题', input('setName', prefs.name, '幕间手记', 'maxlength="36" required')) +
      field(
        '桌面每行卡片数',
        '<select id="columns">' +
          opts(
            [
              [2, '2 张'],
              [3, '3 张'],
              [4, '4 张'],
            ],
            prefs.cols,
          ) +
          '</select>',
      ) +
      '<div class="two">' +
      field(
        '标题字体',
        '<select id="titleFont">' +
          opts(
            fontList.slice(0, 16).map(([t], i) => [i, t]),
            prefs.titleFont,
          ) +
          '</select>',
      ) +
      field(
        '正文字体',
        '<select id="bodyFont">' +
          opts(
            fontList.slice(0, 16).map(([t], i) => [i, t]),
            prefs.bodyFont,
          ) +
          '</select>',
      ) +
      '</div>' +
      fontHelp +
      '<div class="row">强调色 <input type="color" id="accent" value="' +
      prefs.accent +
      '"></div>' +
      check('demoCheck', '没有记录时预览虚构示例', prefs.showDemo) +
      '<p class="sub">标题、网站字体、强调色与默认视图会随公开文件一起导出。示例和长图排版偏好仅在本机保留。</p><button class="primary">保存设置</button></form>',
  );
  id('configTranslation').onclick=()=>openTranslationSettings(()=>{
    id('configTranslation').querySelector('span').textContent=translatorLabel()+' ›';
  });
  id('config').onsubmit = async (e) => {
    e.preventDefault();
    let a = cleanPrefs({
      ...prefs,
      name: id('setName').value,
      cols: +id('columns').value,
      titleFont: +id('titleFont').value,
      bodyFont: +id('bodyFont').value,
      accent: id('accent').value,
      showDemo: id('demoCheck').checked,
    });
    try {
      await write({ prefs: a });
      prefs = a;
      applyPrefs();
      render();
      closeModal();
    } catch (err) {
      fail(err);
    }
  };
};
id('data').onclick = () => {
  modal(
    '数据备份',
    '<div class="stack"><h3>本机手记 · ' +
      records().length +
      ' 篇 · 文件夹 ' +
      folders.length +
      ' 项 · 收藏作者 ' +
      authorStars.length +
      ' 位</h3><div class="note warn">完整备份包含模组、文件夹、标签、排版方案、收藏作者、封面和个人偏好。请自己保管，不要上传到公开仓库。</div><p class="sub">记录保存在当前浏览器，换设备、清除站点数据或更换网址之前，请先导出。支持导入旧版「幕间手记.json」。相同记录 ID 保留本机版本，新导入的记录默认不公开。</p><div class="two"><button id="backup">' +
      icon('export') +
      '完整备份</button><button id="import">导入备份</button></div><input id="json" hidden type="file" accept=".json,application/json">' +
      check('styles', '同时恢复新版备份中的网站设置', false) +
      '<p class="sub" id="result"></p></div>',
  );
  id('backup').onclick = () =>
    download(
      asJSON({
        version: 4,
        folders, labels, layouts,
        privateBackup: true,
        prefs,
        posterPrefs,
        theme: currentTheme(),
        authorStars,
        records: libraryRows(),
      }),
      '仅本机-幕间完整备份-' + today() + '.json',
    );
  id('import').onclick = () => id('json').click();
  id('json').onchange = async (e) => {
    let file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    try {
      let data = JSON.parse(await file.text()),
        old = Array.isArray(data),
        all = old ? data : data.records;
      if (!Array.isArray(all)) throw Error('未找到手记数据');

      const full=data.privateBackup===true;
      const imported=full&&Array.isArray(data.folders)?checkTree(data.folders):initialFolders;
      const pristine=!records().length && JSON.stringify(folders)===JSON.stringify(initialFolders);
      const merged=pristine?imported:checkTree([...folders,...imported.filter(f=>!folder(f.id))]);
      const combined=unique([...labels,...(full?validStars(data.labels):[])]);
      const plans=[...layouts,...(full?safeLayouts(data.layouts):[]).filter(p=>!layouts.some(x=>x.name===p.name))];
      let seen = new Set(libraryRows().map((x) => x.id)),
        fresh = [];
      for (let raw of all) {
        let r = normalize(old ? { ...raw, system: raw.info, hours: raw.time } : raw,merged);
        if (seen.has(r.id)) continue;
        seen.add(r.id);
        r.shared = false;
        fresh.push(r);
      }
      const starred = data.privateBackup === true ? validStars(data.authorStars) : [];
      let style = id('styles').checked && data.privateBackup === true;
      if (
        !confirm(
          '将新增 ' +
            fresh.length +
            ' 篇仅本机记录，跳过 ' +
            (all.length - fresh.length) +
            ' 篇重复记录。' +
            (starred.length ? '合并收藏作者。' : '') +
            (style ? '同时恢复网站设置。' : ''),
        )
      ) return;
      const next={
        local:[...fresh,...local],removed:removed.filter(k=>!fresh.some(x=>x.id===k)),
        authorStars:unique([...authorStars,...starred]),folders:merged,labels:combined,layouts:plans
      };
      if(style){ next.prefs=cleanPrefs(data.prefs);next.posterPrefs=cleanPoster(data.posterPrefs) }
      await write(next);
      ({local,removed,authorStars,folders,labels,layouts}=next);
      onlineView=false;
      if(style){
        prefs=next.prefs;posterPrefs=next.posterPrefs;
        if(data.theme)setTheme(data.theme);
        applyPrefs();
      }
      reset();
      closeModal();
      toast('已导入 ' + fresh.length + ' 篇记录');
    } catch (err) {
      fail(err);
    }
  };
};
function publication() {
  const rows = sorted(records());
  modal(
    '公开管理',
    '<div class="stack"><div class="between"><h3 id="pubCount"></h3><button class="link" id="visit">查看线上版本 ↗</button></div>' +
      '<div class="note">只导出勾选的模组，包含封面、标签、标价、编号、署名与简评。文件夹、原文副本和购买备注不公开。请先检查剧透和转载许可。未勾选的本机内容不会写进公开文件。</div>' +
      '<div class="checklist">' +
      (rows
        .map(
          (x, i) =>
            '<label class="check"><input type="checkbox" data-index="' +
            i +
            '" ' +
            (x.shared ? 'checked' : '') +
            '>' +
            esc(x.title) +
            '<small>' +
            esc(x.date) +
            '</small></label>',
        )
        .join('') || '<p class="sub">暂无真实记录，示例不会公开。</p>') +
      '</div>' +
      '<p class="sub">① 保存清单，下载 <b>published.json</b>。<br>② 在 GitHub 上传页用同名文件替换旧版，提交后等待 Pages 更新。访客只会看到已上传的版本。以后取消公开也要重新上传，Git 历史仍会保留旧版本。</p>' +
      '<div class="formEnd compact"><button id="keep">仅保存清单</button><button class="primary" id="release">① 下载公开文件</button></div><a class="btn" id="uploadLink" href="' +
      uploadBase +
      '" target="_blank" rel="noopener">② 打开 GitHub 上传目录 ↗</a><div class="sub" id="pubState"></div></div>',
  );
  const choices = $$('.checklist input');
  function count() {
    let n = choices.filter((c) => c.checked).length;
    id('pubCount').textContent = '公开清单 · ' + n + ' / ' + rows.length + ' 篇';
  }
  choices.forEach((c) => (c.onchange = count));
  count();
  id('visit').onclick = () => {
    if (!pubOK) return toast('尚未读取到线上版本');
    onlineView = true;
    reset();
    closeModal();
  };
  async function commitList(downloadFile) {
    let changed = rows
      .filter((x, i) => x.shared !== choices[i].checked)
      .map((x) => ({ ...x, shared: !x.shared }));
    if (changed.length)
      await save([...changed, ...local.filter((r) => !changed.some((x) => x.id === r.id))]);
    if (!downloadFile) {
      toast('清单已保存，线上版本未改变');
      return;
    }
    if (!pubOK) throw Error('未成功读取线上版本，请联网刷新后再导出');
    let selected = records()
      .filter((r) => r.shared)
      .map(r=>{const {buyNote,sourceStory,groups,variants,variantKey,...entry}=normalize(r);return {...entry,groups:[]}});
    if (!selected.length && !confirm('清单为空，上传将清空线上展示。确定下载吗？')) return;
    let blob = asJSON({
      version: 2,
      settings: { ...cleanPrefs(prefs), showDemo: false },
      records: selected,
    });
    download(blob, 'published.json');
    id('pubState').textContent =
      '已生成 ' +
      selected.length +
      ' 篇，' +
      (blob.size / 1048576).toFixed(2) +
      ' MB。' +
      (blob.size > 24 * 1048576
        ? '文件较大，请通过本地 Git 提交，或减少公开封面。'
        : '请确认上传文件名为 published.json。');
  }
  id('keep').onclick = () => commitList(false).catch(fail);
  id('release').onclick = () => commitList(true).catch(fail);
}
id('publish').onclick = publication;
id('poster').onclick = () => studio();
async function boot() {
  let msg = [],
    remote,
    stored;
  try {
    await useDB();
    await loadLocalKeys();

    let groupData,tagData,planData;
    [local, removed, stored, posterPrefs, authorStars,groupData,tagData,planData] = await Promise.all(
      ['local','removed','prefs','posterPrefs','authorStars','folders','labels','layouts'].map(read)
    );
    folders=checkTree(groupData);labels=validStars(tagData);layouts=safeLayouts(planData);
    authorStars = validStars(authorStars);
    local = (local || []).map(x=>normalize(x));
    removed = removed || [];
    posterPrefs = posterPrefs || {};
  } catch {
    db=null;
    local = [];
    authorStars = [];
    removed = [];
    msg.push('本机存储不可用，请切换至普通浏览器模式。');
  }
  try {
    let req = await fetch('./published.json', {
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    });
    if (!req.ok) throw Error();
    let data = await req.json();
    if (!Array.isArray(data.records) || data.privateBackup) throw Error();
    published = data.records
      .filter((x) => !isShelf(x.shelf))
      .map((x) => ({ ...normalize(x), shared: true }));
    remote = data.settings;
    pubOK = true;
  } catch {
    msg.push('未读取到公开记录，当前只显示本机数据。请检查网络或 published.json。');
  }
  prefs = cleanPrefs(stored || remote);
  applyPrefs();
  render();
  id('notice').textContent = msg.join(' ');
  id('notice').hidden = !msg.length;
  for (let b of $$('header button,aside button,.toolbar button')) b.disabled = false;
}
for (let b of $$('header button,aside button,.toolbar button')) b.disabled = true;
initCatalog();
// Retire the previous optional endpoint without touching journal data.
try { localStorage.removeItem('interlude:booth-relay') } catch {}
if(location.hash.startsWith('#booth-reader='))history.replaceState(null,'',location.pathname+location.search);
boot().then(()=>{
  if(syncInvite){const value=syncInvite;syncInvite='';syncDevices(value);return}
  if(boothPickup){
    try{openBoothPickup(boothPickup)}
    catch{toast('书签资料不完整，请回到 BOOTH 页面重新导入。')}
    finally{boothPickup=''}
    return;
  }
  const shopLink=location.hash.match(/^#booth-shop=([a-z0-9-]{1,63})$/);
  if(shopLink&&validShop(shopLink[1])&&!box.open&&!id('quick').disabled){
    history.replaceState(null,'',location.pathname+location.search);
    shopDialog('https://'+shopLink[1]+'.booth.pm/',currentFolder()||'want');
    id('readShop').focus();
    return;
  }
  const item=location.hash.match(/^#booth=(?:([a-z0-9-]{1,63})\/)?([1-9]\d{0,9})$/);
  if(!item||box.open||id('quick').disabled)return;
  history.replaceState(null,'',location.pathname+location.search);
  id('quick').click();
  const input=id('fbooth');
  input.value=item[1]&&validShop(item[1])?'https://'+item[1]+'.booth.pm/items/'+item[2]:item[2];
  input.dispatchEvent(new Event('input'));
  id('getItem').focus();
});

