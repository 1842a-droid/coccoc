'use strict';
function detectSPLL(raw) {
  return String(raw||'').normalize('NFKC').match(/SPLL(?:E(?=\s*[:#]))?\s*[:#-]?\s*([a-z]{0,3}\s*\d{3,12})/i)?.[1].replace(/\s+/g,'').toUpperCase()||'';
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
        /(?:^|\n)[\s【「〔■◇◆□●✧\[]*(?:あらすじ|粗筋|ストーリー|物語の始まり|synopsis)[ \t　】」〕\]:：]*\n?([\s\S]+?)(?=\n\s*(?:【[^】]+】|[■◆◇□]\s*\S)|$)/im,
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
    spll:detectSPLL(title+'\n'+all),
    loss,
    story: tidy(story),
    images: item.images || [],
  };
}
function matchesRecord(no, skip) {
  return libraryRows().find((x) => x.booth === no && x.id !== skip);
}
function installed() {
  return !!boothRelay || document.documentElement.dataset.boothReader === '1';
}
function readerV2() {
  return !!boothRelay || document.documentElement.dataset.boothReaderProtocol === '2';
}
const notRunning = '请先连接 BOOTH 读取服务、安装读取脚本或使用手动导入。';
function readerStatus() {
  return (
    '<div id="readerBar" class="sub" role="status"><span id="connection"></span>' +
    '<a hidden id="readerUpdate" class="linkout" href="./booth-reader.user.js" target="_blank" rel="noopener">更新读取脚本 ↗</a>' +
    '<button type="button" class="link" id="readerSetup">导入设置</button><span id="readerProgress" hidden></span>' +
    '<button type="button" class="link" id="checkReader">重新检测</button></div>' +
    '<details id="readerHelp"><summary>其他方式 · 油猴脚本</summary><div class="sub">' +
    '请在打开手记的浏览器里确认「幕间手记 · BOOTH 读取」已启用。脚本只在手记页运行，商品页无需启用。<br>' +
    '电脑 Chrome 或 Edge 请打开扩展管理 → Tampermonkey → 详情，开启「允许用户脚本」，并允许扩展访问 1842a-droid.github.io。' +
    '找不到开关可查看<a target="_blank" rel="noopener" href="https://www.tampermonkey.net/faq.php?locale=zh_CN&amp;q=Q209">油猴权限说明 ↗</a>。保存正在编辑的内容后刷新手记。<br>' +
    '首次使用可先装脚本管理器（如 <a target="_blank" rel="noopener" href="https://addons.mozilla.org/zh-CN/firefox/addon/tampermonkey/">Firefox 版 Tampermonkey</a>），再<a class="linkout" href="./booth-reader.user.js" target="_blank" rel="noopener">安装读取脚本 ↗</a>。' +
    '</div></details>'
  );
}
function monitorReader(controller) {
  const help = id('readerHelp'),
    status = id('connection'),
    check = id('checkReader');
  function update() {
    const ready = installed();
    const { boothReader, boothReaderVersion } = document.documentElement.dataset;
    status.textContent = boothRelay ? '已配置 BOOTH 读取服务' : ready
      ? '读取脚本已连接 · v' + (boothReaderVersion || '1.0.0')
      : boothReader === 'no-api'
        ? '脚本已运行，但没有联网权限'
        : '未连接 BOOTH 读取服务';
    const variantsReady=!!boothRelay||document.documentElement.dataset.boothVariants==='1';
    id('readerUpdate').hidden = !ready || variantsReady;
    if(ready&&!variantsReady)status.textContent+=' · 读取版本请更新至 v1.3.0';
    check.hidden = help.hidden = ready;
    id('readerSetup').textContent=ready?'导入设置':'连接服务 · 免油猴';
    if (ready) {
      help.open = false;
      const hint = id('boothHint');
      if (hint?.textContent === notRunning) hint.textContent = '';
    }
  }
  id('readerSetup').onclick=()=>openReaderSettings(boothRelay,controller.signal);
  document.addEventListener('interlude:booth-change',update,{signal:controller.signal});
  check.onclick = () => {
    update();
    if (!installed()) help.open = true;
  };
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [
      'data-booth-reader',
      'data-booth-reader-protocol',
      'data-booth-reader-version',
      'data-booth-variants',
    ],
  });
  controller.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  update();
}
const scriptReaders=new WeakSet();
async function fetchReader(path, signal) {
  if(boothRelay){
    const ds=document.documentElement.dataset;
    const shop=path.startsWith('/shop/');
    const canRead=ds.boothReader==='1'&&ds.boothReaderProtocol==='2'&&(shop?ds.boothShop:ds.boothVariants)==='1';
    if(!canRead)return relayReader(path,signal);
    if(shop) {
      const status=id('connection');
      if(status)status.textContent='已检测到本机读取脚本，正在直接读取店铺';
      try{return await localReader(path,signal)}
      catch(e){
        if(signal?.aborted)throw e;
        if(status)status.textContent='本机脚本未能读取店铺，已切换到云端';
        return relayReader(path,signal);
      }
    }
    if(!scriptReaders.has(signal)){
      try{return await relayReader(path,signal)}
      catch(e){
        if(signal?.aborted||e.status===404||e.status===429)throw e;
        if(signal)scriptReaders.add(signal);
      }
    }
    const status=id('connection');
    if(status)status.textContent='云端读取失败，已切换至本机脚本';
  }
  return localReader(path,signal);
}
async function localReader(path,signal){
  if(document.documentElement.dataset.boothReader!=='1')throw Error(notRunning);
  if (signal?.aborted) throw Error('已取消');
  const key = crypto.randomUUID(),
    modern = readerV2(),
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
        new CustomEvent('interlude:request', { detail: JSON.stringify({ path, key }) }),
      );
    } else {
      window.addEventListener('message', onmsg);
      arm(30000, '旧版脚本未返回结果。请点击「更新读取脚本」，在油猴中确认更新后刷新手记。');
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
    product.image,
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
    shop: product.brand?.name,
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
async function fetchItem(no, signal) {
  let item = await fetchReader('/item/' + no, signal);
  if (String(item.id) !== no || typeof item.title !== 'string') throw Error('商品数据不完整');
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
  const file = await fetchReader('/item/' + p.id + '/image/' + i, signal);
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
    design: (records().length + i) % 6,
    groups: [],
    updated: Date.now(),
    spll:p.spll,
    id: uid(),
    rating: 0,
    shared: false,
    fav: false,
    date: '',
    image: '',
  };
}
function boothLocal(d) {
  if (!d || !parseNo(String(d.id)) || typeof d.name !== 'string' || d.is_adult || d.is_placeholder)
    throw Error('请选择公开的 BOOTH 商品 JSON。');
  return readProduct({
    id: String(d.id),
    title: d.name,
    shop: d.shop?.name || '',
    shopId: parseShop(d.shop?.url || ''),
    summary: d.description || '',
    price: d.price ?? '',
    variants:boothVariants(d),
    parts: [],
    images: (d.images || []).map((a) => ({ thumb: a.resized || a.original })),
  });
}
function boothInput(x, paint, quick) {
  const input = id('fbooth'),
    area = id('fetchArea'),
    go = id('getItem'),
    hint = id('boothHint'),
    submit = id('submit');
  let cancel = new AbortController(),
    current = 0;
  popupCleanup = () => cancel.abort();
  const picker=id('entryVersions');
  function showVersions(no){
    picker.dataset.booth=no||'';
    versionPicker(x,picker,id('fprice'));
  }
  showVersions(x.booth);
  function offline() {
    let n = parseNo(input.value);
    picker.hidden=!x.variants?.length||picker.dataset.booth!==n;
    id('rawLink').hidden = !n;
    id('rawLink').href = 'https://booth.pm/ja/items/' + n + '.json';
    let dup = matchesRecord(n, x.id);
    hint.textContent = n && dup ? '已经记录过《' + dup.title + '》，仍可另记一次。' : '';
  }
  input.oninput = () => {
    current++;
    editor.halt();
    offline();
    area.replaceChildren();
    go.disabled = false;
    submit.disabled = false;
  };
  offline();
  monitorReader(cancel);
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
    x.shop = p.shop || '';
    x.shopId = p.shopId || '';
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
      (x.variants?.length>1?'已读取 '+x.variants.length+' 个版本，可在拼车时选择。':'') +
      (p.warning || '已填入商品资料。') +
      (p.shop ? '已将店铺名填为作者。' : '');
    editor.import(v.story);
    area.innerHTML =
      (p.images.length
        ? '<div class="thumbs">' +
          p.images
            .map(
              (a, i) =>
                '<button type="button" data-photo="' +
                i +
                '" title="第 ' +
                (i + 1) +
                ' 张">' +
                thumbHTML(p, i) +
                '</button>',
            )
            .join('') +
          '</div><p class="sub" id="photoState"></p>'
        : '') +
      '<button type="button" class="link" id="useOriginal">使用商品原名</button>';
    id('useOriginal').onclick = () => {
      id('ftitle').value = p.original;
    };
    const buttons = $$('[data-photo]');
    async function pick(i) {
      let seq = ++current;
      submit.disabled = true;
      go.disabled = true;
      const photo = id('photoState');
      photo.textContent = '读取封面…';
      try {
        let data = await fetchArt(p, i, cancel.signal);
        if (seq !== current || !area.isConnected) return;
        x.image = data;
        paint();
        buttons.forEach((b, j) => b.classList.toggle('selected', j === i));
        photo.textContent = '已选择第 ' + (i + 1) + ' 张，保存后封面留在本机。';
      } catch (e) {
        if (seq === current && area.isConnected)
          photo.textContent = (e.message || '封面读取失败。') + '可以换图或手动上传。';
      } finally {
        if (seq === current) {
          submit.disabled = submit.dataset.translating==='1'||submit.dataset.uploading==='1';
          go.disabled = false;
        }
      }
    }
    buttons.forEach(
      (b, i) =>
        (b.onclick = () => {
          if ((!installed() || p.fromFile) && !p.images[i].data) {
            let u = p.images[i]?.thumb;
            if (/^https:\/\/booth\.pximg\.net\//.test(u))
              window.open(u.replace(/\/c\/[^/]+\//, '/'), '_blank', 'noopener,noreferrer');
            return;
          }
          pick(i);
        }),
    );
    if (buttons.length && ((installed() && !p.fromFile) || p.images[0].data)) pick(0);
    else if (buttons.length) id('photoState').textContent = '点选商品图后可手动保存原图并上传。';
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
    let seq = ++current;
    go.disabled = true;
    submit.disabled = true;
    hint.textContent = '正在读取 #' + no + ' …';
    let p;
    try {
      p = await fetchItem(no, cancel.signal);
    } catch (e) {
      if (area.isConnected && seq === current) {
        hint.textContent = e.message;
        if (!installed()) {id('manual').open=true;id('readerSetup').focus()}
        else if (readerV2()) id('manual').open = true;
      }
    }
    if (!area.isConnected || seq !== current) return;
    go.disabled = false;
    submit.disabled = false;
    if (p) fill(p);
  };
  input.onpaste = () => {
    if (installed())
      setTimeout(() => {
        if (area.isConnected && parseNo(input.value) && !x.image && !id('ftitle').value) go.click();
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
      let p = fromContent(id('rawText').value);
      fill(p);
      id('manual').open = false;
    } catch {
      toast('请粘贴完整的 BOOTH 商品 JSON 或网页源码。');
    }
  };
  id('localFile').onchange = async (e) => {
    let f = e.target.files[0];
    if (!f) return;
    try {
      fill(fromContent(await f.text()));
      id('manual').open = false;
    } catch {
      toast('请选 BOOTH 商品页 HTML、MHTML 或 JSON。');
    }
  };
}
function batchDialog(dest = 'played') {
  modal(
    '批量导入 BOOTH',
    '<div class="stack">' +
      readerStatus() +
      destinationField('batchDest', dest) + translationField() +
      '<p class="sub">每行一条链接或编号，最多 20 条。自动跳过重复编号，默认取第一张图。导入后均为仅本机记录，实际跑团日期与用时留空。</p><textarea rows="5" id="batchText" placeholder="https://booth.pm/ja/items/…"></textarea><div class="between">' +
      check('batchPics', '一并保存封面', true) +
      '<button id="runBatch">获取资料</button></div><div id="results" class="stack"></div><div class="between"><span class="sub" id="bState"></span><button class="primary" id="applyBatch" disabled>导入所选</button></div></div>',
  );
  let controller = new AbortController();
  popupCleanup = () => controller.abort();
  monitorReader(controller);
  bindTranslation(controller.signal);
  let signal = controller.signal,
    saveBtn = id('applyBatch'),
    run = id('runBatch'),
    boxlist = id('results'),
    status = id('bState'),
    drafts = [];
  run.onclick = async () => {
    let lines = id('batchText')
      .value.split(/[，,\s]+/)
      .filter(Boolean);
    if (!lines.length || lines.length > 20) return toast('请填写 1 到 20 条链接或编号。');
    if (!installed()) {
      id('readerSetup').click();
      return;
    }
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
      let n = parseNo(s),
        row = document.createElement('div');
      row.className = 'sub';
      boxlist.append(row);
      status.textContent = i + 1 + ' / ' + lines.length;
      if (!n || seen.has(n)) {
        row.textContent = n ? '#' + n + ' · 重复，已跳过' : s.slice(0, 36) + ' · 链接有误';
        continue;
      }
      seen.add(n);
      row.textContent = '#' + n + ' · 读取中…';
      try {
        let p = await fetchItem(n, signal),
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
