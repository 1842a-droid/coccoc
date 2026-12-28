'use strict';
const fontList = [
  ['系统黑体', 0, 'sans-serif'],
  ['系统宋体', 0, 'serif'],
  ['霞鹜文楷', 292, 'LXGW WenKai'],
  ['思源宋体', 285, 'Noto Serif CJK'],
  ['寒蝉锦书宋', 2245, '寒蝉锦书宋'],
  ['汇文明朝体', 256, 'Huiwen-mincho'],
  ['京华老宋体', 309, 'KingHwaOldSong'],
  ['朱雀仿宋', 7, 'Zhuque Fangsong (technical preview)'],
  ['霞鹜漫黑', 134, 'LXGW Marker Gothic'],
  ['得意黑', 92, 'Smiley Sans Oblique'],
  ['寒蝉团圆体', 66, '寒蝉团圆体 Round'],
  ['猫啃珠圆体', 88, 'MaokenZhuyuanTi'],
  ['悠哉字体', 192, 'Yozai'],
  ['清松手写体 1', 253, 'JasonHandwriting1'],
  ['源流明朝', 2115, 'GenRyuMin2 TC R'],
  ['辰宇落雁体', 96, '辰宇落雁體 Thin'],
];
const faceLoads = new Map();
let localFace = null;
function fontCSS(i) {
  let [, n, f] = fontList[i] || fontList[0];
  return n ? '"' + f + '",sans-serif' : f;
}
function deadline(p, ms) {
  return new Promise((ok, no) => {
    let timer = setTimeout(() => no(Error('字体请求超时')), ms);
    p.then(
      (x) => {
        clearTimeout(timer);
        ok(x);
      },
      (e) => {
        clearTimeout(timer);
        no(e);
      },
    );
  });
}
async function loadFace(i, text = '幕间手记') {
  const [, num, f] = fontList[i] || fontList[0];
  if (!num) return;
  if (i === 16 && localFace) return;
  if (!faceLoads.has(i)) {
    let link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fontsapi.zeoseven.com/' + num + '/main/result.css';
    let task = deadline(
      new Promise((resolve, reject) => {
        link.onload = resolve;
        link.onerror = () => reject(Error('字体样式表不可用'));
        document.head.append(link);
      }),
      10000,
    ).catch((e) => {
      link.remove();
      faceLoads.delete(i);
      throw e;
    });
    faceLoads.set(i, task);
  }
  await faceLoads.get(i);
  let result = await deadline(
    document.fonts.load('400 32px "' + f + '"', text + '幕间手记'),
    18000,
  );
  if (!result.length) throw Error('未找到该字体');
}
const coverNames = ['月海', '花信', '山岚', '落日', '藤色', '墨夜'];
const identities = [
  ['#1c3046', '#e3dec8', '#9ab1c1'],
  ['#efdfd8', '#723932', '#b5574b'],
  ['#d5dcd4', '#1a403a', '#476958'],
  ['#efdac0', '#8e392b', '#d16d47'],
  ['#d9d6e1', '#403752', '#7c708e'],
  ['#333737', '#f0ebe2', '#a2b8b4'],
];
function drawType(canvas, x, ti, ix = 0) {
  const c = canvas.getContext('2d'),
    i = x.design || 0,
    [bg, fg, ink] = identities[i];
  c.save();
  c.scale(canvas.width / 900, canvas.height / 494);
  let seed = 80771 + i;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function dot(x, y, r, col) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fill();
  }
  function line(x, y, x2, y2, col, w = 1) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x2, y2);
    c.stroke();
  }
  function mountain(y, a, shade, shift) {
    c.fillStyle = shade;
    c.beginPath();
    c.moveTo(0, 500);
    let z = 0;
    for (let j = 0; j <= 906; j += 3) {
      z = 0.88 * z + (rand() - 0.5) * 5;
      c.lineTo(j, y + Math.cos(j / 130 + shift) * a + Math.cos(j / 43 + shift) * a * 0.22 + z);
    }
    c.lineTo(906, 500);
    c.fill();
  }
  c.fillStyle = bg;
  c.fillRect(0, 0, 900, 494);
  if (i === 0 || i === 5) {
    for (let j = 0; j < 165; j++) dot(rand() * 900, rand() * 345, rand() * 1.6, ink);
    dot(450, 122, 37, fg);
    dot(463, 110, 35, bg);
    line(688, 69, 577, 135, ink, 1);
    line(193, 170, 146, 198, ink, 0.8);
    mountain(383, 16, '#36485a', 1);
    mountain(398, 15, '#24394c', 4);
    c.fillStyle = '#142536';
    c.fillRect(0, 409, 900, 85);
    for (let j = 0; j < 270; j++) {
      const u = rand() * 900,
        v = 410 + rand() * 82;
      line(u, v, u + rand() * 57, v, (Math.abs(u - 435) < 40 ? fg : ink) + '56', rand() * 1.9);
    }
  } else if (i === 1 || i === 4) {
    for (let j = 0; j < 32; j++) {
      let u = j % 2 ? rand() * 250 : 650 + rand() * 250,
        v = rand() * 494,
        r = rand() * 19 + 5;
      c.save();
      c.translate(u, v);
      c.rotate(rand() * 5);
      c.fillStyle = ink + '55';
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(-r * 0.8, -r * 0.4, -r * 0.3, -r * 1.6);
      c.lineTo(0, -r * 1.26);
      c.lineTo(r * 0.3, -r * 1.52);
      c.quadraticCurveTo(r * 0.76, -r * 0.7, 0, 0);
      c.fill();
      c.restore();
    }
    c.strokeStyle = ink;
    c.lineWidth = 2.6;
    c.strokeRect(407, 90, 86, 56);
    line(407, 90, 450, 124, ink, 2.6);
    line(450, 124, 493, 90, ink, 2.6);
    dot(450, 121, 6, ink);
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.moveTo(645, 388 + j * 10);
      c.bezierCurveTo(690, 367 + j * 10, 709, 414 + j * 10, 777, 380 + j * 10);
      c.strokeStyle = ink + '91';
      c.lineWidth = 1.4;
      c.stroke();
    }
    c.beginPath();
    c.arc(766, 398, 49, 0, 2 * Math.PI);
    c.stroke();
    c.beginPath();
    c.arc(766, 398, 44, 0, 2 * Math.PI);
    c.stroke();
  } else {
    dot(450, 108, 47, i === 2 ? '#f5f2e0' : '#cf6b43');
    mountain(370, 45, ink + '3a', 0.2);
    mountain(404, 53, ink + '64', 2.3);
    mountain(437, 42, ink + 'b3', 5.2);
    mountain(467, 37, fg, 1.5);
    for (let k = 0; k < 4; k++) {
      c.save();
      c.translate(580 + rand() * 151, 65 + rand() * 95);
      c.strokeStyle = fg;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-10, -4);
      c.quadraticCurveTo(-2, -3, 0, 3);
      c.quadraticCurveTo(2, -4, 12, -7);
      c.stroke();
      c.restore();
    }
  }
  c.fillStyle = fg;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '400 ' + (x.title.length > 10 ? 46 : 65) + 'px ' + fontCSS(ti);
  let str = Array.from(x.title);
  const title = str.length > 17 ? str.slice(0, 16).join('') + '…' : str.join('');
  c.letterSpacing = '7px';
  c.fillText(title, 450, 237, 745);
  c.letterSpacing = '3px';
  c.font = 'italic 23px Georgia,serif';
  c.fillText('No. ' + String(ix + 1).padStart(2, '0'), 450, 316);
  c.restore();
}
const templates = ['书页', '留白', '笺纸', '侧栏', '墨夜', '横版'];
const colors = ['#97463d', '#43607a', '#527264', '#945c78', '#a5783c', '#535569', '#22221f'];
const defaultsPoster = {
  template: 0,
  titleFont: 1,
  bodyFont: 0,
  color: colors[0],
  size: 34,
  gap: 1.75,
  columns: 1,
  cover: 'full',
  meta: true,
  story: true,
  review: true,
  rating: true,
  tags: true,
  head: true,
};
function cleanPoster(value) {
  let p = { ...defaultsPoster },
    v = value || {};
  for (let k of ['meta', 'story', 'review', 'rating', 'tags', 'head'])
    if (typeof v[k] === 'boolean') p[k] = v[k];
  for (let k of ['titleFont', 'bodyFont'])
    if (Number.isInteger(v[k]) && fontList[v[k]]) p[k] = v[k];
  if (Number.isInteger(v.template) && templates[v.template]) p.template = v.template;
  if (/^#[a-f0-9]{6}$/i.test(v.color)) p.color = v.color;
  if (['full', 'crop', 'none'].includes(v.cover)) p.cover = v.cover;
  if ([1, 2, 3].includes(v.columns)) p.columns = v.columns;
  if (v.size >= 24 && v.size <= 50) p.size = +v.size;
  if (v.gap >= 1.3 && v.gap <= 2.3) p.gap = +v.gap;
  return p;
}
function letters(s) {
  return typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(s), (x) => x.segment)
    : Array.from(s);
}
function lines(ctx, s, width) {
  let out = [];
  for (let para of s.split('\n')) {
    let line = '',
      len = 0;
    for (let ch of letters(para)) {
      let size = ctx.measureText(ch).width;
      if (line && len + size > width && !/^[，。、！？；：）》」』】…,.!?]/.test(ch)) {
        out.push(line);
        line = '';
        len = 0;
      }
      line += ch;
      len += size;
    }
    out.push(line);
  }
  return out;
}
function picture(src) {
  return new Promise((yes, no) => {
    let img = new Image();
    img.onload = () => yes(img);
    img.onerror = () => no(Error('一张封面无法解码，请移除或重新上传'));
    img.src = src;
  });
}
function starPath(c, x, y, size) {
  c.beginPath();
  for (let j = 0; j < 10; j++) {
    let theta = (j * 0.2 - 0.5) * Math.PI,
      r = j % 2 ? size * 0.48 : size;
    c.lineTo(x + Math.cos(theta) * r, y + Math.sin(theta) * r);
  }
  c.closePath();
  c.fill();
}
/* Plan in print coordinates so preview and each PNG stripe share one layout. */
async function planPoster(rows, p, name, alive) {
  const m = document.createElement('canvas').getContext('2d'),
    commands = [],
    cards = [];
  const t = p.template,
    dark = t === 4,
    simple = t === 1,
    note = t === 2,
    ticket = t === 3,
    side = t === 5;
  const fg = dark ? '#f5f0e7' : '#262621',
    muted = dark ? '#bbb9ae' : '#696962',
    accent = dark ? '#deca9f' : p.color;
  const paper = dark ? '#202426' : note ? '#f9f4e9' : ticket ? '#f5f5f0' : '#fffefa';
  const bg = dark ? '#171a1c' : note ? '#e8e1d5' : ticket ? '#dcded9' : '#eae8e3';
  const cols = Math.min(p.columns, rows.length),
    w = 1080 * cols,
    maxH = Array(cols).fill(30);
  let x = 0,
    y = 0;
  const op = (Y, h, fn) => commands.push({ y: Y, h, fn });
  function rect(X, Y, W, H, color, r = 0) {
    op(Y, H, (c) => {
      c.fillStyle = color;
      if (r) {
        c.beginPath();
        c.roundRect(X, Y, W, H, r);
        c.fill();
      } else c.fillRect(X, Y, W, H);
    });
  }
  function text(str, X, Y, font, color, align = 'left', limit = 1000) {
    op(Y - 85, 170, (c) => {
      c.fillStyle = color;
      c.font = font;
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.fillText(str, X, Y, limit);
    });
  }
  const font = (n, f, b = false) => (b && f < 2 ? '700 ' : '400 ') + n + 'px ' + fontCSS(f);
  function flow(s, X, width, sz, lh, f, color, b = false) {
    let face = font(sz, f, b);
    m.font = face;
    for (let line of lines(m, s, width)) {
      text(line, X, y + lh / 2, face, color, 'left', width);
      y += lh;
    }
  }
  if (p.head) {
    rect(0, 0, w, 145, paper);
    text(name, 76, 74, font(44, p.titleFont, true), fg, 'left', w - 440);
    text(
      'TRPG JOURNAL     ' + String(rows.length).padStart(2, '0'),
      w - 76,
      76,
      '23px Georgia,serif',
      accent,
      'right',
    );
    maxH.fill(175);
  }
  for (let [index, r] of rows.entries()) {
    if (!alive()) return null;
    let col = maxH.indexOf(Math.min(...maxH));
    x = col * 1080 + 30;
    y = maxH[col];
    const start = y,
      left = x + (ticket ? 137 : 68),
      right = x + 952,
      content = right - left;
    const current = { x, y: start, h: 0 };
    cards.push(current);
    if (ticket) {
      rect(x + 90, y + 64, 2, 86, accent);
      text(
        String(index + 1).padStart(2, '0'),
        x + 50,
        y + 84,
        'italic 37px Georgia,serif',
        accent,
        'center',
        60,
      );
    }
    if (!simple) {
      if (!ticket)
        text(
          'Nº  ' + String(index + 1).padStart(2, '0'),
          left,
          y + 59,
          'italic 32px Georgia,serif',
          accent,
        );
      if (p.meta)
        text(
          r.date?.replaceAll('-', ' . ') || '',
          right,
          y + 59,
          '26px Georgia,serif',
          muted,
          'right',
        );
      y += 110;
    } else y += 65;
    const hasImg = r.image && p.cover !== 'none';
    let titleLeft = left,
      titleWidth = content,
      minY = y;
    if (!hasImg && side && p.cover !== 'none') {
      const X = left,
        Y = y;
      op(Y, 190, (c) => {
        let mini = document.createElement('canvas');
        mini.width = 900;
        mini.height = 494;
        drawType(mini, r, p.titleFont, index);
        c.drawImage(mini, X, Y, 342, 188);
      });
      titleLeft += 370;
      titleWidth -= 370;
      minY = y + 204;
    }
    if (hasImg) {
      let img = await picture(r.image);
      if (!alive()) return null;
      const iw = img.naturalWidth,
        ih = img.naturalHeight,
        ww = side ? 315 : content,
        hh = p.cover === 'full' ? Math.max(1, Math.round((ww * ih) / iw)) : side ? 270 : 424;
      let X = left,
        Y = y,
        src = r.image;
      op(Y, hh, async (c) => {
        let im = await picture(src);
        if (p.cover === 'crop') {
          let ratio = Math.max(ww / iw, hh / ih);
          c.drawImage(
            im,
            (iw - ww / ratio) / 2,
            (ih - hh / ratio) / 2,
            ww / ratio,
            hh / ratio,
            X,
            Y,
            ww,
            hh,
          );
        } else c.drawImage(im, X, Y, ww, hh);
      });
      if (side) {
        titleLeft += 346;
        titleWidth -= 346;
        minY = y + hh + 21;
      } else y += hh + 37;
    }
    if (simple && p.meta && r.date) {
      text(r.date, titleLeft, y + 17, '24px monospace', muted);
      y += 55;
    }
    flow(
      r.title,
      titleLeft,
      titleWidth,
      Math.round(p.size * 1.72),
      Math.ceil(p.size * 2.35),
      p.titleFont,
      fg,
      true,
    );
    y += 12;
    const info = [
      r.role,
      r.system,
      r.players,
      r.hours ? duration(r.hours) : '',
      r.booth ? 'BOOTH #' + r.booth : '',
    ].filter(Boolean);
    if (p.meta && (r.creator || r.shop))
      flow(
        '作  /  ' + (r.creator || r.shop),
        titleLeft,
        titleWidth,
        Math.round(p.size * 0.87),
        Math.ceil(p.size * 1.6),
        p.bodyFont,
        muted,
      );
    if (p.meta && info.length)
      flow(
        info.join('   ·   '),
        titleLeft,
        titleWidth,
        Math.round(p.size * 0.84),
        Math.ceil(p.size * 1.45),
        p.bodyFont,
        muted,
      );
    if (p.tags && r.tags)
      flow(
        r.tags,
        titleLeft,
        titleWidth,
        Math.round(p.size * 0.86),
        Math.ceil(p.size * 1.43),
        p.bodyFont,
        accent,
      );
    if (p.rating && r.rating) {
      const Y = y + 27,
        X = titleLeft + 13;
      op(Y - 20, 40, (c) => {
        for (let j = 0; j < 5; j++) {
          const cx = X + j * 35;
          c.fillStyle = dark ? '#555671' : '#e0dfe7';
          starPath(c, cx, Y, 14);
          if (j < r.rating) {
            c.save();
            if (j + 1 > r.rating) {
              c.beginPath();
              c.rect(cx - 15, Y - 16, 15, 32);
              c.clip();
            }
            c.fillStyle = dark ? '#ffcb77' : accent;
            starPath(c, cx, Y, 14);
            c.restore();
          }
        }
      });
      y += 52;
    }
    y = Math.max(minY, y) + 26;
    if (!simple) rect(left, y, content, 1.5, dark ? '#555953' : '#dbd7cb');
    for (let [key, label] of [
      ['story', '模组概要'],
      ['review', '个人简评'],
    ]) {
      if (!p[key] || !r[key]?.trim()) continue;
      y += key === 'story' ? 39 : 47;
      const small = Math.round(p.size * 0.85);
      if (note) {
        text(label, x + 510, y + 19, font(small, p.titleFont, true), accent, 'center');
        rect(x + 310, y + 18, 100, 1, accent + '90');
        rect(x + 610, y + 18, 100, 1, accent + '90');
      } else if (ticket) {
        text(label.slice(0, 2), x + 57, y + 21, font(25, p.titleFont, true), accent, 'center');
        text(label.slice(2), x + 57, y + 59, font(25, p.titleFont, true), accent, 'center');
      } else {
        text(label.split('').join(' '), left, y + 20, font(small, p.titleFont, true), accent);
        if (!simple) rect(left + small * 5.5, y + 20, 56, 2, accent + '85');
      }
      if (!ticket) y += 60;
      flow(r[key].trim(), left, content, p.size, Math.round(p.size * p.gap), p.bodyFont, fg);
      if (ticket) y += 16;
    }
    if (p.meta && r.author) {
      y += 32;
      flow('— ' + r.author, left, content, 28, 44, p.bodyFont, muted);
    }
    y += 62;
    current.h = y - start;
    maxH[col] = y + 30;
  }
  const h = Math.ceil(Math.max(...maxH));
  async function paint(c, top, bottom) {
    c.fillStyle = bg;
    c.fillRect(0, top, w, bottom - top);
    c.fillStyle = paper;
    for (let r of cards)
      if (r.y < bottom && r.y + r.h >= top) {
        c.beginPath();
        c.roundRect(r.x, r.y, 1020, r.h, 0);
        c.fill();
      }
    for (let cmd of commands)
      if (cmd.y < bottom && cmd.y + cmd.h >= top) {
        c.save();
        let result = cmd.fn(c);
        if (result) await result;
        c.restore();
      }
  }
  return { w, h, paint };
}
/* One image, also for journals taller than browser canvas limits. */
const u32 = (n) => new Uint8Array([n >>> 24, n >>> 16, n >>> 8, n & 255]);
const crcTable = Array.from({ length: 256 }, (_, v) => {
  for (let i = 0; i < 8; i++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
  return v;
});
function pngChunk(type, data) {
  let k = new TextEncoder().encode(type),
    v = 0xffffffff;
  for (let a of [k, data])
    for (let j = 0; j < a.length; j++) v = crcTable[(v ^ a[j]) & 255] ^ (v >>> 8);
  return [u32(data.length), k, data, u32(~v)];
}
async function exportPNG(plan, progress) {
  let { w, h, paint } = plan,
    cv = document.createElement('canvas');
  cv.width = w;
  if (w * h <= 8000000 && h <= 8000) {
    cv.height = h;
    let c = cv.getContext('2d');
    if (!c) throw Error('可用内存不足');
    await paint(c, 0, h);
    return await new Promise((res) => cv.toBlob(res, 'image/png'));
  }
  if (!window.CompressionStream) throw Error('此浏览器不支持超长图，请换用新版 Chrome 或 Edge');
  let chunks = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    ...pngChunk('IHDR', new Uint8Array([...u32(w), ...u32(h), 8, 2, 0, 0, 0])),
  ];
  let zip = new CompressionStream('deflate'),
    writer = zip.writable.getWriter(),
    reader = zip.readable.getReader();
  let drain = (async () => {
    while (true) {
      let { value, done } = await reader.read();
      if (done) return;
      chunks.push(...pngChunk('IDAT', value));
    }
  })();
  const step = 512;
  cv.height = step;
  let c = cv.getContext('2d', { willReadFrequently: true });
  for (let top = 0; top < h; top += step) {
    let dh = Math.min(step, h - top);
    c.setTransform(1, 0, 0, 1, 0, -top);
    await paint(c, top, top + dh);
    let pixels = c.getImageData(0, 0, w, dh).data,
      scan = new Uint8Array((w * 3 + 1) * dh),
      i = 0,
      k = 0;
    for (let r = 0; r < dh; r++) {
      scan[k++] = 1;
      for (let j = 0; j < w; j++, i += 4)
        for (let a = 0; a < 3; a++) scan[k++] = pixels[i + a] - (j ? pixels[i + a - 4] : 0);
    }
    await writer.write(scan);
    progress(Math.round(((top + dh) / h) * 100));
  }
  await writer.close();
  await drain;
  chunks.push(...pngChunk('IEND', new Uint8Array()));
  return new Blob(chunks, { type: 'image/png' });
}

function studio(one) {
  if (!scope().length && !one) return toast('先添加一篇记录，再导出长图');
  let p = cleanPoster({
    titleFont: prefs.titleFont,
    bodyFont: prefs.bodyFont,
    color: prefs.accent,
    ...posterPrefs,
  });
  let plan = null,
    rows = [],
    seq = 0,
    timer,
    stopped = false;
  const ranges = one
    ? [
        ['one', '当前单篇'],
        ['all', '全部记录'],
      ]
    : [
        ['all', examples ? '全部示例' : '全部记录'],
        ['filtered', '当前筛选'],
        ['public', '仅公开清单'],
      ];
  modal(
    '排版与导出',
    '<div class="split"><div class="side stack">' +
      field('导出范围', '<select id="range">' + opts(ranges, one ? 'one' : 'all') + '</select>') +
      '<div class="note" id="scopeNote"></div><div class="field">排版模板<div class="samples">' +
      templates
        .map(
          (s, i) =>
            '<button class="sampleBtn" data-t="' +
            i +
            '"><span class="mini" aria-hidden="true"><i></i><b></b><em></em></span>' +
            s +
            '</button>',
        )
        .join('') +
      '</div></div>' +
      '<div class="palette row">' +
      colors
        .map(
          (c) =>
            '<button style="--c:' +
            c +
            '" data-c="' +
            c +
            '" aria-label="配色 ' +
            c +
            '"></button>',
        )
        .join('') +
      '<input aria-label="自选颜色" type="color" id="pc" value="' +
      p.color +
      '"></div>' +
      '<div class="two">' +
      field('标题字体', '<select id="pt">' + optionsFont(p.titleFont) + '</select>') +
      field('正文字体', '<select id="pb">' + optionsFont(p.bodyFont) + '</select>') +
      '</div>' +
      fontHelp +
      '<div class="row"><button id="loadFile" class="link">本次使用本地字体</button><small class="muted">TTF / OTF / WOFF2</small><input type="file" hidden id="fontFile" accept=".ttf,.otf,.woff,.woff2"></div>' +
      '<div class="two">' +
      field(
        '字号 <output id="size"></output>',
        '<input type="range" id="ps" min="24" max="50" value="' + p.size + '">',
      ) +
      field(
        '行距 <output id="gap"></output>',
        '<input type="range" id="pg" min="1.3" max="2.3" step=".05" value="' + p.gap + '">',
      ) +
      field(
        '图片排列',
        '<select id="cols">' +
          opts(
            [
              [1, '单列长图'],
              [2, '双列合集'],
              [3, '三列合集'],
            ],
            p.columns,
          ) +
          '</select>',
      ) +
      field(
        '上传的封面',
        '<select id="crop">' +
          opts(
            [
              ['full', '完整显示'],
              ['crop', '统一裁切'],
              ['none', '隐藏封面'],
            ],
            p.cover,
          ) +
          '</select>',
      ) +
      '</div>' +
      '<div class="checks">' +
      [
        ['head', '手记页眉'],
        ['meta', '基本信息 / 署名'],
        ['rating', '星级评分'],
        ['tags', 'HO / 标签'],
        ['story', '模组概要'],
        ['review', '个人简评'],
      ]
        .map(([key, l]) => check('p' + key, l, p[key]))
        .join('') +
      '</div>' +
      '<button class="link" id="resetStyle">恢复默认排版</button></div>' +
      '<div class="preview"><div class="between previewTop"><b>图片预览</b><span id="dimensions"></span></div><div id="sheets"></div></div></div>' +
      '<div class="between actionBar"><span class="sub" id="progress"></span><button id="png" class="primary" disabled>' +
      icon('export') +
      '保存 PNG</button></div>',
    true,
  );
  popupCleanup = () => {
    stopped = true;
    seq++;
    clearTimeout(timer);
  };
  let dl = id('png'),
    state = id('progress'),
    preview = id('sheets');
  function update() {
    let version = ++seq;
    clearTimeout(timer);
    plan = null;
    dl.disabled = true;
    let range = id('range').value;
    rows =
      range === 'one'
        ? [one]
        : range === 'filtered'
          ? shown()
          : sorted(scope().filter((r) => range !== 'public' || r.shared));
    Object.assign(p, {
      color: id('pc').value,
      titleFont: +id('pt').value,
      bodyFont: +id('pb').value,
      size: +id('ps').value,
      gap: +id('pg').value,
      columns: +id('cols').value,
      cover: id('crop').value,
    });
    for (let k of ['head', 'meta', 'rating', 'tags', 'story', 'review']) p[k] = id('p' + k).checked;
    id('cols').disabled = rows.length < 2;
    id('size').textContent = p.size + ' px';
    id('gap').textContent = p.gap;
    $$('.sampleBtn').forEach((b) => b.classList.toggle('active', +b.dataset.t === p.template));
    $$('.palette button').forEach((b) => b.classList.toggle('active', b.dataset.c === p.color));
    let priv = rows.filter((r) => !r.demo && !r.shared).length;
    id('scopeNote').classList.toggle('warn', priv > 0);
    id('scopeNote').textContent =
      rows.length +
      ' 篇，合成 1 张图' +
      (priv ? ' · 含 ' + priv + ' 篇仅本机记录，请留意分享范围。' : examples ? ' · 虚构示例' : '');
    preview.replaceChildren();
    id('dimensions').textContent = '';
    state.textContent = '正在排版…';
    if (!rows.length) {
      state.textContent = '没有符合条件的记录';
      return;
    }
    let alive = () => version === seq && !stopped;
    timer = setTimeout(async () => {
      try {
        let style = { ...p },
          set = rows;
        let failed = '';
        state.textContent =
          style.titleFont > 1 || style.bodyFont > 1 ? '正在加载字体…' : '正在排版…';
        await Promise.all([
          loadFace(
            style.titleFont,
            prefs.name + '模组概要个人简评' + set.map((x) => x.title).join(''),
          ).catch((e) => {
            failed = e.message;
            style.titleFont = 1;
          }),
          loadFace(
            style.bodyFont,
            '模组概要个人简评' +
              set
                .map((x) =>
                  [
                    style.story ? x.story : '',
                    style.review ? x.review : '',
                    style.tags ? x.tags : '',
                    x.system,
                    x.players,
                    x.hours,
                    x.author,
                    x.creator,
                    x.shop,
                    x.role,
                    x.booth,
                  ].join(''),
                )
                .join(''),
          ).catch((e) => {
            failed = e.message;
            style.bodyFont = 0;
          }),
        ]);
        if (!alive()) return;
        let result = await planPoster(set, style, prefs.name, alive);
        if (!alive() || !result) return;
        let scale = Math.min(1, 930 / result.w, 13000 / result.h);
        // For very tall exports show a readable crop and the last record instead of a hairline.
        const cut = scale * result.w < 400;
        if (cut) scale = 740 / result.w;
        let spans = cut
          ? [
              [0, Math.floor(5400 / scale)],
              [Math.max(Math.floor(5400 / scale), result.h - Math.floor(1700 / scale)), result.h],
            ]
          : [[0, result.h]];
        for (let [a, b] of spans) {
          if (a >= b) continue;
          let canvas = document.createElement('canvas');
          canvas.width = Math.round(scale * result.w);
          canvas.height = Math.ceil(scale * (b - a));
          let c = canvas.getContext('2d');
          c.setTransform(scale, 0, 0, scale, 0, -a * scale);
          await result.paint(c, a, b);
          if (!alive()) return;
          if (a) preview.append('中间部分仅在预览中省略');
          preview.append(canvas);
        }
        id('dimensions').textContent = result.w + ' × ' + result.h + ' px';
        state.textContent = failed
          ? '网络字体不可用，已改用系统字体'
          : rows.length + ' 篇 · 1 张 PNG';
        state.title = failed;
        plan = result;
        dl.disabled = false;
      } catch (e) {
        if (alive()) state.textContent = e.message;
      }
    }, 130);
  }
  id('loadFile').onclick = () => id('fontFile').click();
  id('fontFile').onchange = async (e) => {
    let f = e.target.files[0];
    if (!f) return;
    try {
      let face = new FontFace('JournalCustom', await f.arrayBuffer());
      await face.load();
      if (stopped) return;
      if (localFace) document.fonts.delete(localFace);
      document.fonts.add(face);
      localFace = face;
      fontList[16] = ['本机 · ' + f.name, -1, 'JournalCustom'];
      for (let k of ['pt', 'pb']) id(k).innerHTML = optionsFont(k === 'pt' ? 16 : p.bodyFont);
      update();
      toast('已应用于标题，也可以在正文中选择。刷新网页后需重新选择文件。');
    } catch {
      toast('无法读取该字体文件');
    }
  };
  $$('.side input:not([type=file]),.side select').forEach((b) => (b.oninput = update));
  $$('.sampleBtn').forEach(
    (b) =>
      (b.onclick = () => {
        p.template = +b.dataset.t;
        update();
      }),
  );
  $$('.palette button').forEach(
    (b) =>
      (b.onclick = () => {
        id('pc').value = b.dataset.c;
        update();
      }),
  );
  id('resetStyle').onclick = () => {
    posterPrefs = {};
    write({ posterPrefs }).catch(fail);
    studio(one);
  };
  dl.onclick = async () => {
    if (!plan) return;
    let current = plan,
      settings = { ...p },
      title = rows.length === 1 ? rows[0].title : prefs.name + '-' + rows.length + '篇',
      v = seq;
    dl.disabled = true;
    state.textContent = '生成中…';
    try {
      const blob = await exportPNG(current, (n) => {
        if (v === seq) state.textContent = '生成中 ' + n + '%';
      });
      if (stopped || v !== seq) return;
      download(blob, title + '.png');
      if (settings.titleFont === 16) settings.titleFont = 1;
      if (settings.bodyFont === 16) settings.bodyFont = 0;
      posterPrefs = settings;
      write({ posterPrefs }).catch(fail);
      state.textContent = '已生成 PNG · ' + (blob.size / 1048576).toFixed(2) + ' MB';
    } catch (e) {
      state.textContent = e.message;
    } finally {
      if (v === seq) dl.disabled = false;
    }
  };
  update();
}
