'use strict';
const $ = (sel) => document.querySelector(sel),
  id = (k) => document.getElementById(k),
  $$ = (sel) => Array.from(document.querySelectorAll(sel));
const paths = {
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
    '双人 · HO1',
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
    '推理 · HO2',
    '迷雾笼罩着旧宅。每当整点钟声响起，长廊尽头就会多出一扇门。',
    '线索藏在不同人的证词里，复盘时才发现自己从第一幕就在帮凶手圆谎。',
    '3PL',
  ],
].map(([title, date, role, hours, rating, tags, story, review, players], i) => ({
  title,
  date,
  role,
  hours: String(hours),
  rating,
  tags,
  story,
  review,
  players,
  demo: true,
  id: 'example' + i,
  system: 'CoC 6版',
  fav: i === 0,
  design: i,
}));
const defaults = {
  name: '我的跑团手记',
  view: 'grid',
  cols: 3,
  accent: '#97463d',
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
];
function normalize(x) {
  if (!x || typeof x.title !== 'string') throw Error('记录格式不正确');
  const r = {};
  for (const k of rawFields) r[k] = String(x[k] ?? '').trim();
  if (!/^[a-zA-Z0-9_-]{1,90}$/.test(r.id)) r.id = uid();
  if (!r.title) r.title = '未命名模组';
  if (!/^data:image\/(png|webp|jpeg|gif);base64,[A-Za-z0-9+/=]+$/.test(r.image)) r.image = '';
  r.role = ['KP', 'PL', '其他'].includes(r.role) ? r.role : 'PL';
  r.creator = r.creator || r.shop;
  if (!validShop(r.shopId)) r.shopId = '';
  r.shelf = asShelf(x.shelf);
  r.rating =
    Number.isInteger(x.rating * 2) && typeof x.rating === 'number' && x.rating >= 0 && x.rating <= 5
      ? x.rating
      : 0;
  r.design = Number.isInteger(x.design) && x.design >= 0 && x.design < 6 ? x.design : 0;
  r.booth = (r.booth.match(/items\/(\d+)/) || r.booth.match(/^#?(\d+)$/))?.[1] || '';
  r.fav = x.fav === true;
  r.shared = r.shelf === 'played' && x.shared === true;
  if (r.shelf !== 'played') {
    r.date = '';
    r.hours = '';
    r.rating = 0;
    r.added = Number.isFinite(x.added) ? x.added : Date.now();
    r.buyNote = String(x.buyNote || '').trim();
  }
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
  return libraryRows().filter((x) => x.shelf === 'played');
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
  if (isShelf(x.shelf))
    return (
      '<div class="meta"><span class="role">' +
      shelfName(x.shelf) +
      '</span>' +
      [x.system, x.players, x.expected]
        .filter(Boolean)
        .map((v) => '<span>' + esc(v) + '</span>')
        .join('') +
      '</div>'
    );
  return (
    '<div class="meta"><span class="role ' +
    (x.role === 'KP' ? 'kp' : '') +
    '">' +
    esc(x.role) +
    '</span>' +
    [x.system, x.players, x.hours ? icon('clock') + esc(duration(x.hours)) : '']
      .map((v, i) => (v ? '<span>' + (i === 2 ? v : esc(v)) + '</span>' : ''))
      .join('') +
    '</div>'
  );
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
  return onlineView ? published : examples ? sample : records();
}
function sorted(arr) {
  return [...arr].sort((a, b) => {
    switch (id('sort').value) {
      case 'rating':
        return b.rating - a.rating;
      case 'title':
        return a.title.localeCompare(b.title, 'zh');
      case 'asc':
        return isShelf(a.shelf) ? a.added - b.added : a.date.localeCompare(b.date);
      default:
        return isShelf(a.shelf) ? b.added - a.added : b.date.localeCompare(a.date);
    }
  });
}
function shown() {
  let q = id('search').value.trim().toLowerCase();
  return sorted(
    visibleSource().filter(
      (x) =>
        (isShelf(filter) || filter === 'all' || filter === x.role || (filter === 'fav' && x.fav)) &&
        (!byAuthor ||
          (byAuthor === '*'
            ? authorStars.includes(x.creator)
            : byAuthor === '!'
              ? !x.creator
              : x.creator === byAuthor.slice(1))) &&
        [
          x.title,
          x.buyNote,
          x.tags,
          x.booth,
          x.creator,
          x.shop,
          x.original,
          x.system,
          x.story,
          x.review,
          x.players,
          x.date,
          x.author,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q),
    ),
  );
}
function reset(dest = 'all') {
  filter = isShelf(dest) && !onlineView ? dest : 'all';
  byAuthor = '';
  id('search').value = '';
  render();
}
let coverObserver;
function render() {
  examples =
    !onlineView &&
    !isShelf(filter) &&
    !libraryRows().length &&
    !removed.length &&
    prefs.showDemo &&
    pubOK;
  let all = scope(),
    hours = all.reduce((n, x) => n + (/^[\d.]+$/.test(x.hours) ? Number(x.hours) || 0 : 0), 0);
  id('journalName').textContent = prefs.name;
  id('num').textContent = all.length;
  if (isShelf(filter) && id('sort').value === 'rating') id('sort').value = 'desc';
  const rows = shown();
  renderCatalog(rows);
  id('counts').innerHTML = [
    [all.length, '模组'],
    [all.filter((x) => x.role === 'PL').length, 'PL'],
    [all.filter((x) => x.role === 'KP').length, 'KP'],
    [+hours.toFixed(1), '小时'],
  ]
    .map(([v, l]) => '<span><b>' + v + '</b>' + l + '</span>')
    .join('');
  id('demoBar').hidden = !(examples || onlineView);
  $('#demoBar span').textContent = onlineView
    ? '访客视图 · 仅显示已上传的公开记录'
    : '示例预览 · 以下为虚构记录，写下第一篇后自动隐藏';
  id('hideDemo').textContent = onlineView ? '返回本机' : '隐藏示例';
  $$('#filters button').forEach((b) => b.classList.toggle('active', b.dataset.filter === filter));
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
    c.innerHTML =
      coverHTML(x) +
      '<div class="cardBody"><div class="between cardEnd"><span>' +
      (isShelf(x.shelf)
        ? esc(x.price || '价格未填')
        : esc(x.date?.replaceAll('-', '.') || '未记录日期')) +
      '</span>' +
      (isShelf(x.shelf) ? boothLink(x) : stars(x.rating)) +
      '</div><div class="between nameRow"><h3>' +
      esc(x.title) +
      '</h3><button class="icon heart ' +
      (x.fav ? 'on' : '') +
      '" aria-label="' +
      (x.fav ? '取消收藏' : '收藏') +
      '">' +
      icon('heart') +
      '</button></div>' +
      creatorLine(x) +
      meta(x) +
      '<p class="summary">' +
      esc(x.buyNote || x.review || x.story || x.tags || (isShelf(x.shelf) ? '' : '暂未填写简评')) +
      '</p></div>';
    if (!x.image) {
      const canvas = c.querySelector('canvas');
      if (coverObserver) {
        canvas.dataset.rowIndex = ix;
        coverObserver.observe(canvas);
      } else drawType(canvas, x, prefs.titleFont, ix);
    }
    c.onclick = () => detail(x);
    c.onkeydown = (e) => {
      if (e.key === 'Enter' && e.target === c) detail(x);
    };
    bindAuthor(c, x);
    c.querySelector('a')?.addEventListener('click', (e) => e.stopPropagation());
    c.querySelector('.heart').onclick = (e) => {
      e.stopPropagation();
      if (onlineView) return toast('访客预览下无法修改收藏');
      if (x.demo) {
        x.fav = !x.fav;
        render();
      } else saveOne({ ...x, fav: !x.fav }).catch(fail);
    };
    cards.append(c);
  }
  if (!rows.length) {
    cards.innerHTML =
      '<div class="empty">' +
      (visibleSource().length || byAuthor || id('search').value
        ? '没有符合条件的模组<button id="reset">清除筛选</button>'
        : isShelf(filter)
          ? '还没有' + shelfName(filter) + '的模组<button id="first">添加模组</button>'
          : onlineView
            ? '暂时没有公开的记录'
            : '还没有跑团记录<button id="first">写下第一篇</button>') +
      '</div>';
    if (id('first')) id('first').onclick = () => edit();
    if (id('reset')) id('reset').onclick = () => reset(filter);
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
$$('#filters button').forEach(
  (b) =>
    (b.onclick = () => {
      const next = b.dataset.filter;
      if (isShelf(next) !== isShelf(filter)) id('search').value = '';
      filter = next;
      render();
    }),
);
for (let v of ['grid', 'list'])
  id(v).onclick = () => {
    prefs.view = v;
    render();
    write({ prefs }).catch(fail);
  };
function sourceLine(x) {
  const info = [
    x.original && x.original !== x.title ? x.original : '',

    x.price,
    x.expected ? '预计 ' + x.expected : '',
    x.loss ? '撕卡率 ' + x.loss : '',
  ].filter(Boolean);
  return info.length ? '<div class="sub">' + info.map(esc).join('　') + '</div>' : '';
}
function detail(x) {
  modal(
    x.demo ? '示例手记' : isShelf(x.shelf) ? shelfName(x.shelf) + '模组' : '跑团手记',
    '<div class="stack">' +
      (x.image ? '<img class="detailCover" alt="模组封面" src="' + x.image + '">' : '') +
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
      (isShelf(x.shelf)
        ? '<button id="changeShelf">' +
          (x.shelf === 'bought' ? '移回待买' : '标为已买') +
          '</button><button class="primary" id="startPlay">写手记</button>'
        : '<button id="single" class="primary">' + icon('export') + '导出单篇</button>') +
      '</div></div>',
  );
  if (id('deleteNow')) {
    id('close').before(id('deleteNow'));
    id('deleteNow').onclick = () => deleteRecords([x]).catch(fail);
  }
  if (id('edit')) id('edit').onclick = () => edit(x);
  bindAuthor(body, x);
  if (id('single')) id('single').onclick = () => studio(x);
  if (id('startPlay')) {
    id('startPlay').onclick = () => edit(x, false, 'played');
    id('changeShelf').onclick = async () => {
      const shelf = x.shelf === 'bought' ? 'want' : 'bought';
      try {
        await saveOne({ ...x, shelf });
        closeModal();
        toast('已移入' + shelfName(shelf) + '清单');
      } catch (e) {
        fail(e);
      }
    };
  }
}
async function imageData(file) {
  let im = await createImageBitmap(file, { imageOrientation: 'from-image' });
  let s = Math.min(1, 1500 / im.width, 2400 / im.height);
  let cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(s * im.width));
  cv.height = Math.max(1, Math.round(s * im.height));
  let c = cv.getContext('2d');
  c.fillStyle = 'white';
  c.fillRect(0, 0, cv.width, cv.height);
  c.drawImage(im, 0, 0, cv.width, cv.height);
  im.close();
  return cv.toDataURL('image/jpeg', 0.88);
}
id('new').onclick = () => edit();
id('quick').onclick = () => {
  edit(null, true);
  id('fbooth').focus();
};
function showMenu(toggle) {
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

function edit(src, quick = false, destination) {
  let x =
    src && !src.demo
      ? { ...src }
      : {
          ...src,
          id: uid(),
          date: today(),
          rating: 0,
          design: records().length % 6,
          role: 'PL',
          system: 'CoC 6版',
          shared: false,
          fav: false,
        };
  let fresh = !src || src.demo;
  const initial = asShelf(destination || (fresh ? filter : src.shelf));
  if (destination === 'played' && isShelf(src?.shelf)) x.date = today();
  if (!x.creator && fresh && byAuthor.startsWith('=')) x.creator = byAuthor.slice(1);
  if (src?.demo) {
    x.title = x.review = x.story = x.tags = x.players = x.hours = '';
  }
  const f = (k, l, p = '', extra = '') => field(l, input('f' + k, x[k], p, extra)),
    a = (k, l, p) =>
      field(
        l,
        '<textarea id="f' + k + '" rows="4" placeholder="' + p + '">' + esc(x[k]) + '</textarea>',
      );
  modal(
    quick
      ? '从 BOOTH 导入'
      : isShelf(initial)
        ? fresh
          ? '添加模组'
          : '编辑模组'
        : fresh || isShelf(src?.shelf)
          ? '写跑团记录'
          : '编辑记录',
    '<form class="stack" id="entry">' +
      (fresh || isShelf(src?.shelf) ? destinationField('fdest', initial) : '') +
      '<div class="reader"><div class="between"><b>BOOTH</b>' +
      (fresh
        ? '<div class="row"><button type="button" class="link" id="shopImport">按店铺导入</button><button type="button" class="link" id="batch">批量导入 ↗</button></div>'
        : '') +
      '</div>' +
      '<div class="row">' +
      input(
        'fbooth',
        x.booth,
        '粘贴链接或输入编号',
        'autocomplete="off" aria-label="BOOTH 链接或编号"',
      ) +
      '<button type="button" id="getItem">获取</button></div><div class="sub" id="boothHint" role="status"></div><div id="fetchArea"></div>' +
      readerStatus() +
      '<details id="manual"><summary>从文件或文本导入</summary><div class="stack"><p class="sub">选择保存的商品网页，或在下方粘贴商品 JSON。<a id="rawLink" class="linkout" target="_blank" rel="noopener" hidden>打开商品 JSON ↗</a></p><input type="file" id="localFile" accept=".json,.html,.htm,.mhtml,.mht"><textarea id="rawText" rows="2" placeholder="粘贴完整商品 JSON 或 HTML"></textarea><button type="button" id="pasteData">从内容提取</button></div></details></div>' +
      f('title', '模组名称 *', '可填写中文译名', 'required') +
      f('creator', '模组作者', '默认使用 BOOTH 店铺名', 'list="knownCreators"') +
      '<datalist id="knownCreators">' +
      knownCreators()
        .map((v) => '<option value="' + esc(v) + '"></option>')
        .join('') +
      '</datalist>' +
      '<details><summary>商品原名、标价与预计时长</summary><div class="stack">' +
      f('original', '商品原名') +
      '<div class="three">' +
      f('price', '标价') +
      f('expected', '预计时长') +
      f('loss', '撕卡率') +
      '</div></div></details>' +
      '<div class="two playedOnly">' +
      f('date', '跑团日期', '', 'type="date"') +
      field(
        '我的身份',
        '<select id="frole">' +
          opts(
            [
              ['PL', 'PL · 玩家'],
              ['KP', 'KP · 守秘人'],
              ['其他', '其他'],
            ],
            x.role,
          ) +
          '</select>',
      ) +
      '</div>' +
      '<div class="three">' +
      f('system', '规则', 'CoC 6版') +
      f('players', '人数', '2PL') +
      f('hours', '实际时长（小时）', '4.5', 'inputmode="decimal"') +
      '</div>' +
      '<div class="between"><b>封面</b><button type="button" class="link" id="clearImg">移除封面</button></div><input type="file" id="file" hidden accept="image/jpeg,image/png,image/webp,image/gif"><button id="upload" type="button" class="upload"></button>' +
      field(
        '无图时的标题样式',
        '<select id="fdesign">' +
          opts(
            coverNames.map((t, i) => [i, t]),
            x.design,
          ) +
          '</select>',
      ) +
      f('tags', '角色 / HO / 标签', '如 HO1 · 青梅竹马 · 秘匿') +
      a('story', '模组概要', '粘贴 BOOTH 公开简介…') +
      '<div id="buyDetails" class="stack">' +
      a('buyNote', '购买备注', '例如等再贩、想和谁拼团…') +
      '</div><div class="stack playedOnly">' +
      a('review', '个人简评', '记录这次跑团的感想…') +
      '<div class="between scoreRow"><b>个人评分<small>左半星 · 右整星</small></b><div class="row rating">' +
      ratingInput() +
      '</div></div>' +
      f('author', '手记署名', '选填') +
      check('fshared', '加入公开清单', x.shared) +
      '<div class="sub">公开需到「公开管理」导出并上传公开文件。购买备注不会转入手记。</div></div>' +
      check('ffav', '收藏模组', x.fav) +
      '<div class="formEnd">' +
      (!fresh ? '<button type="button" id="del" class="link red">删除记录</button>' : '') +
      '<button type="button" id="cancel">取消</button><button class="primary" id="submit">保存记录</button></div></form>',
  );
  const repaint = () => {
    id('upload').innerHTML = x.image
      ? '<img alt="更换封面" src="' + x.image + '">'
      : icon('pic') + '添加封面（可选）';
    id('clearImg').hidden = !x.image;
    paintRating(x.rating);
  };
  boothInput(x, repaint);
  configureShelfForm(src, initial);
  if (id('shopImport'))
    id('shopImport').onclick = () => {
      if (
        (id('ftitle').value || id('freview').value || id('fbuyNote').value) &&
        !confirm('切换到店铺导入将关闭当前表单，是否继续？')
      )
        return;
      shopDialog(id('fbooth').value, id('fdest').value);
    };
  if (id('batch'))
    id('batch').onclick = () => {
      if (
        (id('ftitle').value || id('freview').value || id('fbuyNote').value) &&
        !confirm('切换到批量导入将关闭当前表单，是否继续？')
      )
        return;
      batchDialog(id('fdest').value);
    };
  repaint();
  id('cancel').onclick = closeModal;
  id('upload').onclick = () => id('file').click();
  id('clearImg').onclick = () => {
    x.image = '';
    repaint();
  };
  id('file').onchange = async (e) => {
    let f = e.target.files[0],
      button = id('submit');
    if (!f) return;
    e.target.value = '';
    button.disabled = true;
    try {
      x.image = await imageData(f);
      if (button.isConnected) repaint();
    } catch {
      toast('图片无法打开，请换用 PNG 或 JPG');
    } finally {
      button.disabled = false;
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
    for (let k of rawFields) if (id('f' + k)) x[k] = id('f' + k).value.trim();
    if (!x.title) return toast('请填写模组名称');
    x.shelf = asShelf(id('fdest')?.value);
    x.buyNote = id('fbuyNote').value;
    if (!x.booth) {
      x.shop = '';
      x.shopId = '';
    }
    x.shared = id('fshared').checked;
    if (isShelf(x.shelf)) {
      x.review = '';
      x.author = '';
    }
    x.fav = id('ffav').checked;
    x.design = +id('fdesign').value;
    let r = normalize({ ...x, booth: parseNo(x.booth) });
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
    if (isShelf(r.shelf) && r.booth && matchesRecord(r.booth, r.id))
      return toast('这个编号已在手记或清单中，请直接编辑已有条目。');
    if (
      r.booth &&
      r.booth !== src?.booth &&
      matchesRecord(r.booth, r.id) &&
      !confirm('已记录过此模组，仍要另存一次吗？')
    )
      return;
    try {
      await saveOne(r);
      reset(r.shelf);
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
id('settings').onclick = () => {
  modal(
    '网站设置',
    '<form id="config" class="stack">' +
      field('手记标题', input('setName', prefs.name, '我的跑团手记', 'maxlength="36" required')) +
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
      ' 篇 · 清单 ' +
      (libraryRows().length - records().length) +
      ' 项 · 收藏作者 ' +
      authorStars.length +
      ' 位</h3><div class="note warn">完整备份包含手记、两个清单、收藏作者、封面和个人偏好。请自己保管，不要上传到公开仓库。</div><p class="sub">记录保存在当前浏览器，换设备、清除站点数据或更换网址之前，请先导出。支持导入旧版「幕间手记.json」。相同编号保留本机版本，新导入的记录默认不公开。</p><div class="two"><button id="backup">' +
      icon('export') +
      '完整备份</button><button id="import">导入备份</button></div><input id="json" hidden type="file" accept=".json,application/json">' +
      check('styles', '同时恢复新版备份中的网站设置', false) +
      '<p class="sub" id="result"></p></div>',
  );
  id('backup').onclick = () =>
    download(
      asJSON({
        version: 3,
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
      let seen = new Set(libraryRows().map((x) => x.id)),
        fresh = [];
      for (let raw of all) {
        let r = normalize(old ? { ...raw, system: raw.info, hours: raw.time } : raw);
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
      )
        return;
      if (style) {
        let p = cleanPrefs(data.prefs),
          pp = cleanPoster(data.posterPrefs);
        await write({ prefs: p, posterPrefs: pp });
        prefs = p;
        posterPrefs = pp;
        if (data.theme) setTheme(data.theme);
        applyPrefs();
      }
      if (starred.length) await storeAuthors([...authorStars, ...starred]);
      await save(
        [...fresh, ...local],
        removed.filter((k) => !fresh.some((x) => x.id === k)),
      );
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
      '<div class="note">只导出勾选的整篇记录，包含封面、HO、署名与简评。请先检查剧透和转载许可。未勾选的本机内容不会写进公开文件。</div>' +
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
      .map(normalize);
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
    [local, removed, stored, posterPrefs, authorStars] = await Promise.all(
      ['local', 'removed', 'prefs', 'posterPrefs', 'authorStars'].map(read),
    );
    authorStars = validStars(authorStars);
    local = (local || []).map(normalize);
    removed = removed || [];
    posterPrefs = posterPrefs || {};
  } catch {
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
  for (let b of $$('header button')) b.disabled = false;
}
for (let b of $$('header button')) b.disabled = true;
initCatalog();
boot();
