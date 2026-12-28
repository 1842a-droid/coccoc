'use strict';
let byAuthor = '',
  authorStars = [];
const isShelf = (value) => value === 'want' || value === 'bought';
const asShelf = (value) => (isShelf(value) ? value : 'played');
const shelfName = (x) => (x === 'want' ? '待买' : x === 'bought' ? '已买 / 待跑' : '跑团手记');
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
  id('manage').onclick = manageRows;
}
function visibleSource() {
  return !onlineView && isShelf(filter) ? libraryRows().filter((x) => x.shelf === filter) : scope();
}
function boothLink(x) {
  return x.booth
    ? '<a class="linkout" href="https://booth.pm/zh-cn/items/' +
        esc(x.booth) +
        '" target="_blank" rel="noopener noreferrer">BOOTH #' +
        esc(x.booth) +
        ' ↗</a>'
    : '';
}
function destinationField(key, v) {
  return field(
    '保存到',
    '<select id="' +
      key +
      '">' +
      opts(
        [
          ['played', '跑团手记'],
          ['want', '待买清单'],
          ['bought', '已买 / 待跑'],
        ],
        asShelf(v),
      ) +
      '</select>',
  );
}
function configureShelfForm(src, initial) {
  const dest = id('fdest');
  function change() {
    const kind = dest?.value || initial,
      purchase = isShelf(kind);
    $$('.playedOnly').forEach((el) => (el.hidden = purchase));
    id('buyDetails').hidden = !purchase;
    id('fhours').parentElement.hidden = purchase;
    id('fhours').parentElement.parentElement.className = purchase ? 'two' : 'three';
    id('submit').textContent = purchase ? '保存至' + shelfName(kind) : '保存记录';
    if (!purchase && isShelf(src?.shelf) && !id('fdate').value) id('fdate').value = today();
  }
  if (dest) dest.onchange = change;
  change();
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
        ...(onlineView ? published : libraryRows()).map((x) => x.creator),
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
    (full && x.shopId
      ? '<a class="linkout" target="_blank" rel="noopener" href="https://' +
        x.shopId +
        '.booth.pm/">店铺 ↗</a>'
      : '') +
    '</div>'
  );
}
function bindAuthor(root, x) {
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
        authorButton(v);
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
      list.append(row);
    }
    if (!authors.length) list.textContent = '暂无符合条件的作者';
  }
  id('writerQuery').oninput = redraw;
  redraw();
  id('writerQuery').focus();
}
function renderCatalog(rows) {
  const buying = isShelf(filter),
    context = id('context');
  for (let k of ['want', 'bought']) {
    const count = onlineView ? 0 : local.filter((x) => x.shelf === k).length;
    id(k + 'Count').textContent = count || '';
    $('[data-filter="' + k + '"]').hidden = onlineView;
  }
  id('poster').hidden = buying;
  id('manage').hidden = onlineView;
  id('authors').classList.toggle('on', !!byAuthor);
  id('new').innerHTML = icon('plus') + (buying ? '加模组' : '写记录');
  id('sort').querySelector('[value="rating"]').disabled = buying;

  for (const [k, label] of [
    ['desc', '最新加入'],
    ['asc', '最早加入'],
  ])
    id('sort').querySelector('[value="' + k + '"]').textContent = buying
      ? label
      : k === 'desc'
        ? '日期倒序'
        : '日期正序';
  context.hidden = !(byAuthor || buying);
  context.replaceChildren();
  if (byAuthor) {
    const name =
      byAuthor === '*' ? '收藏的作者' : byAuthor === '!' ? '未填作者' : byAuthor.slice(1);
    const b = document.createElement('button');
    b.className = 'link chosen';
    b.innerHTML = '<span>' + esc(name) + '</span>' + icon('x');
    b.title = '清除作者筛选';
    b.onclick = () => {
      byAuthor = '';
      render();
    };
    context.append(b);
  }
  if (!context.hidden) {
    let n = document.createElement('span');
    n.textContent = (buying ? shelfName(filter) + ' · 仅本机 · ' : '') + rows.length + ' 个模组';
    context.append(n);
    if (buying) {
      const existing = byAuthor.startsWith('=')
        ? libraryRows().find((x) => x.creator === byAuthor.slice(1) && validShop(x.shopId))
        : null;
      const link = document.createElement('button');
      link.className = 'link shopShortcut';
      link.textContent = '按店铺导入 ↗';
      link.onclick = () =>
        shopDialog(existing ? 'https://' + existing.shopId + '.booth.pm/' : '', filter);
      context.append(link);
      if (rows.length) {
        const manage = document.createElement('button');
        manage.className = 'link';
        manage.textContent = '批量管理';
        manage.onclick = manageRows;
        context.append(manage);
      }
    }
  }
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
function shopDialog(url = '', dest = 'want') {
  modal(
    '按店铺导入',
    '<div class="stack">' +
      readerStatus() +
      '<div class="row shopUrl">' +
      input(
        'shopURL',
        parseShop(url) ? url : '',
        'https://店铺名.booth.pm/',
        'aria-label="BOOTH 店铺网址" autocomplete="off"',
      ) +
      '<button id="readShop">读取店铺</button></div><p class="sub" id="shopMsg" role="status">自动翻页，预选可能的模组。未识别的商品可手动勾选。跳过已记录、需验证或不可见的商品。</p>' +
      '<div id="catalog" hidden class="stack"><div class="between"><b id="storeName"></b><div class="row"><button class="link" id="likely">仅选模组</button><button class="link" id="every">全选</button><button class="link" id="none">清空</button></div></div>' +
      '<div class="between bulkDest"><span>统一设置已勾选项</span><select id="shopDest" aria-label="统一设置已勾选项">' +
      shopTargets(isShelf(dest) ? dest : 'want') +
      '</select><button class="link" id="setTargets">应用</button></div>' +
      '<div class="checklist" id="products"></div>' +
      check('enrich', '逐个补全简介和封面（较慢，每次最多 120 个）', false) +
      '<p class="sub">快速导入保存名称、作者、价格和编号。之后可在编辑页点「获取」补全资料。</p>' +
      '<div class="between"><span class="sub" id="picked"></span><button class="primary" id="bringShop">加入所选</button></div></div></div>',
  );
  const c = new AbortController(),
    signal = c.signal;
  popupCleanup = () => c.abort();
  monitorReader(c);
  const msg = id('shopMsg'),
    button = id('readShop'),
    urlField = id('shopURL'),
    list = id('products'),
    bring = id('bringShop'),
    catalog = id('catalog'),
    destField = id('shopDest'),
    enrich = id('enrich');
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
    const summary = ['want', 'bought', 'played']
      .map((k) => {
        const qty = checked.filter((i) => i.target.value === k).length;
        return qty ? (k === 'bought' ? '已买' : shelfName(k)) + ' ' + qty : '';
      })
      .filter(Boolean);
    id('picked').textContent =
      '已选 ' + n + ' / ' + items.length + (n ? ' · ' + summary.join(' · ') : '');
    bring.disabled = working || !n;
  }
  function lock(on) {
    working = on;
    urlField.disabled = button.disabled = on;
    catalog.querySelectorAll('input,button,select').forEach((b) => (b.disabled = on));
    count();
  }
  urlField.oninput = () => {
    slug = '';
    next = 1;
    catalog.hidden = true;
    button.textContent = '读取店铺';
    msg.textContent = '请输入作者的 BOOTH 店铺网址。';
  };
  for (const k of ['likely', 'every', 'none'])
    id(k).onclick = () => {
      for (const i of items)
        i.box.checked = k === 'every' || (k === 'likely' && likelyScenario(i.p));
      count();
    };
  id('setTargets').onclick = () => {
    for (const i of items) if (i.box.checked) i.target.value = destField.value;
    count();
    toast('已更新勾选项的加入位置');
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
    box.onchange = count;
    const info = document.createElement('span');
    info.innerHTML =
      esc(p.title) +
      '<small>' +
      esc([p.category, '#' + p.id, p.price].filter(Boolean).join(' · ')) +
      '</small>';
    label.append(box, info);
    const target = document.createElement('select');
    target.setAttribute('aria-label', p.title + ' 加入位置');
    target.innerHTML = shopTargets(destField.value);
    target.onchange = () => {
      box.checked = true;
      count();
    };
    row.append(label, target);
    list.append(row);
    items.push({ p, box, target });
  }
  button.onclick = async () => {
    if (!installed() || document.documentElement.dataset.boothShop !== '1') {
      if (!installed()) id('readerHelp').open = true;
      msg.textContent = '按店铺导入需要读取脚本 v1.2.0 或更高版本。更新后请刷新手记。';
      return;
    }
    const v = parseShop(urlField.value);
    if (!v) {
      msg.textContent = '请复制作者的店铺首页网址，例如 https://example.booth.pm/ 。';
      return;
    }
    if (slug !== v || !next) {
      items = [];
      next = 1;
      skipped = duplicates = 0;
      slug = v;
      list.replaceChildren();
      catalog.hidden = true;
      seen = new Set(libraryRows().map((r) => r.booth));
    }
    lock(true);
    try {
      for (let i = 0; next && i < 80; i++) {
        if (i) await delay(800);
        if (signal.aborted) return;
        msg.textContent = '正在读取第 ' + next + ' 页… 已找到 ' + items.length + ' 件新商品';
        const data = await fetchReader('/shop/' + slug + '/' + next, signal);
        if (signal.aborted) return;
        if (!Array.isArray(data?.list)) throw Error('无法解析店铺，请更新读取脚本。');
        for (const p of data.list) {
          if (!/^[1-9]\d{0,9}$/.test(p.id) || p.shopId !== slug || typeof p.title !== 'string')
            continue;
          if (seen.has(p.id)) {
            duplicates++;
            continue;
          }
          seen.add(p.id);
          append(p);
        }
        skipped += Number(data.excluded) || 0;
        if (items.length) {
          id('storeName').textContent = items[0].p.shop;
          catalog.hidden = false;
        }
        count();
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
      if (!signal.aborted)
        msg.textContent =
          '第 ' + next + ' 页 · ' + e.message + (items.length ? ' 已读取的商品仍可导入。' : '');
    } finally {
      if (!signal.aborted) {
        button.textContent = next ? '继续读取' : '重新读取';
        lock(false);
      }
    }
  };
  bring.onclick = async () => {
    const selection = items.filter((i) => i.box.checked);
    if (!selection.length || working) return;
    const full = enrich.checked;
    if (full && selection.length > 120) {
      toast('一次最多补全 120 个。可取消补全，一次加入全部。');
      return;
    }
    const drafts = [];
    let incomplete = 0;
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
            draft = draftOf(detail, drafts.length);
            if (detail.images.length) draft.image = await fetchArt(detail, 0, signal);
            if (detail.warning) incomplete++;
          } catch (e) {
            if (signal.aborted) return;
            incomplete++;
          }
        }
        drafts.push(normalize({ ...draft, shelf: asShelf(target.value), shopId: slug }));
      }
      if (signal.aborted) return;
      await save([...drafts, ...local]);
      if (signal.aborted) return;
      closeModal();
      reset(drafts[0].shelf);
      toast(
        '已按选择加入 ' +
          drafts.length +
          ' 个模组' +
          (incomplete ? '，其中 ' + incomplete + ' 个资料不完整' : ''),
      );
    } catch (e) {
      if (!signal.aborted) {
        lock(false);
        msg.textContent = e.message;
      }
    }
  };
}
function shopTargets(value) {
  return opts(
    [
      ['want', '待买'],
      ['bought', '已买 / 待跑'],
      ['played', '跑团手记'],
    ],
    value,
  );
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
  closeModal();
  toast('已从本机删除 ' + rows.length + ' 条' + (released ? '，线上内容未改动' : ''));
}
function manageRows() {
  const rows = shown().filter((x) => !x.demo);
  if (onlineView || !rows.length) return toast('当前没有可管理的本机记录');
  const buying = isShelf(filter);
  modal(
    '批量管理',
    '<div class="stack"><div class="between"><label class="check"><input id="allRows" type="checkbox">全选当前结果</label><span class="sub" id="marked"></span></div><div class="checklist">' +
      rows
        .map((x, i) =>
          check(
            'manage' + i,
            esc(x.title) + (x.booth ? ' <small>#' + esc(x.booth) + '</small>' : ''),
            false,
          ),
        )
        .join('') +
      '</div><div class="formEnd"><button id="deleteMany" class="link red">删除所选</button>' +
      (buying
        ? '<button id="moveMany" class="primary">' +
          (filter === 'want' ? '标为已买' : '移回待买') +
          '</button>'
        : '') +
      '</div></div>',
  );
  const boxes = $$('.checklist input'),
    all = id('allRows'),
    del = id('deleteMany'),
    move = id('moveMany');
  const chosen = () => rows.filter((x, i) => boxes[i].checked);
  function update() {
    let n = chosen().length;
    all.indeterminate = n > 0 && n < rows.length;
    all.checked = n === rows.length;
    id('marked').textContent = '已选 ' + n + ' / ' + rows.length;
    del.disabled = !n;
    if (move) move.disabled = !n;
  }
  boxes.forEach((b) => (b.onchange = update));
  all.onchange = () => {
    boxes.forEach((b) => (b.checked = all.checked));
    update();
  };
  update();
  del.onclick = () => deleteRecords(chosen()).catch(fail);
  if (move)
    move.onclick = async () => {
      const ids = new Set(chosen().map((x) => x.id)),
        shelf = filter === 'want' ? 'bought' : 'want';
      try {
        await save(local.map((r) => (ids.has(r.id) ? { ...r, shelf } : r)));
        closeModal();
        toast('已移入' + shelfName(shelf) + ' · ' + ids.size + ' 个');
      } catch (e) {
        fail(e);
      }
    };
}
