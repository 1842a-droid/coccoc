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

const templates=['书页','留白','笺纸','侧栏','墨夜','横版','星图夜航','樱色邮戳','薄荷手账','剧院票根','侦探卷宗','藤花信笺','暗房胶片','海岸画报',
  '通栏','满版画报','目录','夜读','米白'];
// Full-bleed themes: entries span the whole width, sit directly under the
// heading and are separated by hairlines instead of margins.
const bleeds={
  14:{fg:'#1c1d22',muted:'#686974',rule:'#e4e4ea',head:'band'},
  15:{fg:'#1f1e1c',muted:'#6f6b64',rule:'#e6e1d8',head:'band',edge:true},
  16:{fg:'#1c1d22',muted:'#686974',rule:'#e4e4ea',head:'line',side:true},
  17:{fg:'#f2f0eb',muted:'#a6a5ad',rule:'#313238',head:'band',dark:true},
  18:{fg:'#2b2722',muted:'#776e63',rule:'#ddd3c2',head:'line'}
};
const sideCover = t => [5,10,12,13].includes(t) || !!bleeds[t]?.side;
const maxCoverScale = t => sideCover(t) ? 160 : 100;
const prints=[
  ['#fffefa','#eae8e3','#97463d'],['#ffffff','#eeeeee','#333c42'],
  ['#f9f4e9','#e8e1d5','#936244'],['#f5f5f0','#dcded9','#527264'],
  ['#202426','#171a1c','#deca9f'],['#fffefa','#eae8e3','#446781'],
  ['#202d50','#101932','#ecd298'],['#fff9f6','#f4dfe1','#b55b70'],
  ['#f4fbf7','#d5e9e1','#327365'],['#fff6dd','#712b3a','#98394c'],
  ['#ece3cd','#3a4141','#974637'],['#fdfaff','#e1dbef','#8463ab'],
  ['#27272a','#161519','#f6ae73'],['#fffdf1','#91cfd2','#1d7088'],
  ['#ffffff','#ffffff','#33507a'],['#faf8f4','#faf8f4','#9a3b33'],
  ['#ffffff','#ffffff','#2f6a5b'],['#17181b','#17181b','#e2b26c'],
  ['#f6f1e7','#f6f1e7','#8c4a32']
];
function decorate(c,card,t,ink,bg){
  const {x,y,h}=card;
  c.save();c.translate(x,y);
  c.beginPath();c.rect(0,0,1020,h);c.clip();
  c.strokeStyle=ink;c.fillStyle=ink;c.lineWidth=2;
  function dot(x,y,r,color=ink){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
  function line(x,y,u,v){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
  function star(x,y,r){c.fillStyle=ink;c.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4,R=j%2?r*.28:r;c.lineTo(x+R*Math.sin(a),y+R*Math.cos(a))}c.fill()}
  if(t===6){
    c.strokeStyle=ink+'70';c.strokeRect(22,22,976,h-44);
    for(let j=0;j<65;j++)dot((j*179)%1020,(j*211)%h,1+j%2,ink+'55');
    const pts=[[342,34],[415,56],[507,28],[570,78],[633,43],[708,62]];
    pts.forEach(([a,b],j)=>{if(j)line(...pts[j-1],a,b);star(a,b,j%2?7:12)});
    for(let x of [22,998])for(let y of [22,h-22])star(x,y,15);
  }else if(t===7){
    for(let k=0;k<2;k++){
      c.save();if(k)c.translate(0,h-14);c.strokeStyle=ink+'8a';c.lineWidth=14;
      for(let x=-20;x<1040;x+=56)line(x,15,x+19,0);
      c.restore();
    }
    c.lineWidth=2;c.strokeStyle=ink+'70';
    for(let j=0;j<2;j++){c.beginPath();c.arc(665,24,55+j*9,0,Math.PI*2);c.stroke()}
    for(let j=0;j<4;j++){c.beginPath();c.moveTo(424,32+9*j);c.bezierCurveTo(488,3+9*j,525,78+9*j,630,37+9*j);c.stroke()}
    for(let j=0;j<24;j++){
      c.beginPath();c.ellipse(j%2?995:25,(j*81)%h,7,15,j,0,7);c.fillStyle=ink+'44';c.fill();
    }
  }else if(t===8){
    c.strokeStyle=ink+'16';for(let j=0;j<h;j+=38)line(0,j,1020,j);
    for(let j=0;j<1020;j+=38)line(j,0,j,h);
    for(let j=0;j<h;j+=62)dot(23,j+28,9,bg);
    c.save();c.rotate(-.08);c.fillStyle=ink+'55';c.fillRect(325,21,338,47);c.restore();
  }else if(t===9){
    c.lineWidth=4;c.strokeRect(19,19,982,h-38);
    c.lineWidth=1.6;c.strokeRect(28,28,964,h-56);
    c.setLineDash([10,8]);line(103,26,103,h-26);c.setLineDash([]);
    for(let y of [0,h])dot(103,y,21,bg);
    for(let x of [0,1020])dot(x,h/2,23,bg);
    for(let j=0;j<72;j++){const x=737+3*j;c.fillRect(x,h-53,1+(j*7)%3,17)}
  }else if(t===10){
    c.fillStyle='#00000009';for(let j=0;j<h;j+=9)c.fillRect(0,j,1020,1);
    for(let y of [62,h-62])dot(32,y,14,bg);
    c.save();c.translate(503,54);c.rotate(-.075);c.strokeRect(-118,-27,236,54);
    c.font='bold 23px monospace';c.fillStyle=ink;c.textAlign='center';c.fillText('CASE  FILE',0,8);c.restore();
    c.fillStyle=ink;c.fillRect(70,h-34,200,5);c.fillRect(281,h-34,33,5)
  }else if(t===11){
    c.strokeStyle=ink+'60';c.strokeRect(20,20,980,h-40);
    for(let side of [0,1]){
      c.save();if(side){c.translate(1020,h);c.rotate(Math.PI)}
      for(let j=0;j<13;j++){
        const x=100+j*38,v=(j*47)%88;
        c.strokeStyle=ink+'77';line(x,0,x,v);
        for(let k=0;k<7;k++){c.beginPath();c.ellipse(x+(k%2?6:-6),v-k*8,6,13,k%2?-.66:.66,0,7);c.fillStyle=ink+'5b';c.fill()}
      }
      c.restore();
    }
  }else if(t===12){
    for(let x of [13,978])for(let j=0;j<h;j+=50){c.fillStyle='#f6ead6';c.fillRect(x,j+11,28,20)}
    c.fillStyle=ink;c.fillRect(70,17,880,3);c.fillRect(70,h-20,880,3);
  }else if(t===13){
    dot(516,0,77,'#ffaf64');
    for(let j=0;j<4;j++){
      c.lineWidth=6;c.strokeStyle=ink+['44','66','88','aa'][j];c.beginPath();
      for(let x=0;x<=1020;x+=4)c.lineTo(x,h-14-j*10+Math.sin(x/57+j)*8);c.stroke()
    }
    c.fillStyle=ink;c.fillRect(0,0,18,h)
  }
  c.restore();
}
const colors = ['#97463d', '#43607a', '#527264', '#945c78', '#a5783c', '#535569', '#22221f'];
const paperColors = [
  ['纯白','#ffffff'], ['暖米','#faf3df'], ['浅粉','#fce9ed'], ['薄荷','#e5f3ed'],
  ['雾蓝','#e4effb'], ['淡紫','#eeeafa'], ['墨灰','#20232d']
];
// Keep original palettes intact until a custom background is chosen.
function posterPalette(p){
  const t=p.template, theme=bleeds[t];
  const [paper,bg]=prints[t],dark=[4,6,12].includes(t)||!!theme?.dark;
  if(!p.background)return {
    paper,bg,accent:p.color,
    fg:theme?.fg||(dark?'#f8f3ec':'#292735'),
    muted:theme?.muted||(dark?'#cac8d7':'#696772'),
    rule:theme?.rule||(dark?'#555953':'#dbd7cb'),
    emptyStar:dark?'#555671':'#e0dfe7',star:dark?'#ffcb77':p.color
  };
  const base=p.background;
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const mix=(a,b,f)=>{
    const target=rgb(b);
    return '#'+rgb(a).map((n,i)=>Math.round(n+(target[i]-n)*f).toString(16).padStart(2,'0')).join('');
  };
  const luminance=hex=>rgb(hex).reduce((y,n,i)=>{
    const v=n/255;
    return y+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  },0);
  const light=luminance(base),ink=light<.179?'#ffffff':'#000000';
  function readable(color){
    for(let step=0;step<=10;step++){
      const value=mix(color,ink,step/10),level=luminance(value);
      if((Math.max(level,light)+.05)/(Math.min(level,light)+.05)>=4.5)return value;
    }
    return ink;
  }
  const accent=readable(p.color),rule=mix(base,ink,.2);
  return {
    paper:base,bg:theme?base:mix(base,ink,.08),rule,accent,
    fg:readable(mix(base,ink,.88)),muted:readable(mix(base,ink,.62)),
    emptyStar:rule,star:light<.179?readable('#ffcb77'):accent
  };
}
const defaultsPoster = {
  template: 0,
  titleFont: 1,
  bodyFont: 0,
  color: colors[0],
  background: '',
  size: 34,
  titleSize: 58,
  gap: 1.75,
  paragraphGap: 16,
  serial: true,
  columns: 1,
  cover: 'full',
  coverScale: 100,
  price: true,
  identifiers: true,
  creator: true,
  groupNames: false,
  date: true,
  signature: true,
  story: true,
  review: true,
  rating: true,
  tags: true,
  head: true,
};
const posterChecks = [
  ['head','显示题头'], ['serial','显示序号（Nº 01）'],
  ['creator','作者名'], ['groupNames','分组名（信息行）'],
  ['identifiers','BOOTH / SPLL 编号'], ['price','价格'],
  ['date','跑团日期'], ['signature','手记署名'],
  ['rating','星级评分'], ['tags','HO / 标签'],
  ['story','模组概要'], ['review','个人简评'],
];
function cleanPoster(value) {
  let p = { ...defaultsPoster },
    v = value || {};
  if (v.meta === false) p.creator = p.date = p.signature = false;
  for (const [k] of posterChecks)
    if (typeof v[k] === 'boolean') p[k] = v[k];
  for (let k of ['titleFont', 'bodyFont'])
    if (Number.isInteger(v[k]) && fontList[v[k]]) p[k] = v[k];
  if (Number.isInteger(v.template) && templates[v.template]) p.template = v.template;
  if (/^#[a-f0-9]{6}$/i.test(v.color)) p.color = v.color;
  if (typeof v.background==='string' && /^#[a-f0-9]{6}$/i.test(v.background))
    p.background=v.background.toLowerCase();
  if (['full', 'crop', 'none'].includes(v.cover)) p.cover = v.cover;
  if (Number.isInteger(v.coverScale) && v.coverScale >= 20)
    p.coverScale = Math.min(v.coverScale, maxCoverScale(p.template));
  if ([1, 2, 3].includes(v.columns)) p.columns = v.columns;
  if (v.size >= 24 && v.size <= 50) p.size = +v.size;
  if (Number.isInteger(v.titleSize) && v.titleSize >= 24 && v.titleSize <= 96) p.titleSize = v.titleSize;
  if (v.gap >= 1.3 && v.gap <= 2.3) p.gap = +v.gap;
  if(Number.isFinite(v.paragraphGap)&&v.paragraphGap>=0&&v.paragraphGap<=120)
    p.paragraphGap=Math.round(v.paragraphGap);
  if(p.template===1&&v.serial===undefined)p.serial=false;
  return p;
}
function letters(s) {
  return typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(s), (x) => x.segment)
    : Array.from(s);
}
function lines(ctx, s, width) {
  let out = [];
  for (let para of s.split(/\r\n?|\n/)) {
    if (!para.trim()) { out.push(''); continue; }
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

  const t=p.template,B=bleeds[t],
    simple=t===1, note=[2,7,11].includes(t),
    ticket=[3,9].includes(t), side=sideCover(t);
  const {paper,bg,fg,muted,accent,rule,emptyStar,star}=posterPalette(p);
  const lightInk=h=>{const v=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));return .2126*v[0]+.7152*v[1]+.0722*v[2]<165};
  const headH=B&&p.head?132:0;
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
  function flow(s, X, width, sz, lh, f, color, b = false, paragraphGap) {
    const face = font(sz, f, b);
    m.font = face;
    // Keep hard returns separate from the automatic wraps inside a paragraph.
    const paragraphs = paragraphGap === undefined ? [s] : s.split(/\r\n?|\n/);
    for (const [index, para] of paragraphs.entries()) {
      if (index) y += paragraphGap;
      if (paragraphGap !== undefined && !para.trim()) continue;
      for (const line of lines(m, para, width)) {
        if (line) text(line, X, y + lh / 2, face, color, 'left', width);
        y += lh;
      }
    }
  }
  // Measure in the selected font. Keep each identifier and price intact when wrapping.
  function metadata(details,refs,X,width,fullLeft,contentWidth,coverBottom){
    const size=Math.round(p.size*0.84),lh=Math.ceil(p.size*1.45);
    const face=font(size,p.bodyFont);
    m.font=face;
    function fit(parts){
      for(const separator of [' · ','\u2009·\u2009','\u200a·\u200a','·']){
        const line=parts.join(separator);
        if(m.measureText(line).width<=width)return line;
      }
      return '';
    }
    function put(line){
      text(line,X,y+lh/2,face,muted,'left',width);
      y+=lh;
    }
    const all=[...details,...refs];
    let together=fit(all);
    if(together)return put(together);
    // Use the full card below a side cover before reducing the type size.
    if(width<contentWidth){
      X=fullLeft;
      width=contentWidth;
      y=Math.max(y,coverBottom);
      together=fit(all);
      if(together)return put(together);
    }
    const compact=all.join('·');
    if(m.measureText(compact).width<=width*1.12)return put(compact);
    // Long rows wrap between fields. Keep both IDs together with the price.
    for(const group of [details,refs]){
      // Pack from the end so a short price stays with its nearest identifier.
      const wrapped=[];
      let row=[];
      for(let i=group.length-1;i>=0;i--){
        if(row.length&&!fit([group[i],...row])){
          wrapped.push(row);
          row=[];
        }
        row.unshift(group[i]);
      }
      if(row.length)wrapped.push(row);
      for(const parts of wrapped.reverse()){
        const line=fit(parts);
        put(line || parts[0]);
      }
    }
  }
  if (B&&p.head) {
    const band=B.head==='band',ink=band?(lightInk(p.color)?'#ffffff':'#17171b'):fg;
    rect(0,0,w,headH,band?p.color:paper);
    if(!band)rect(0,headH-5,w,5,accent);
    text(name,60,66,font(46,p.titleFont,true),ink,'left',w-420);
    text('TRPG JOURNAL  ·  '+String(rows.length).padStart(2,'0'),w-60,68,'22px Georgia,serif',band?ink:accent,'right');
    maxH.fill(headH);
  } else if (B) {
    maxH.fill(0);
  } else if (p.head) {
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
    x = col * 1080 + (B ? 0 : 30);
    y = maxH[col];
    const start = y,
      left = x + (B ? 60 : ticket ? 137 : 68),
      right = x + (B ? 1020 : 952),
      content = right - left;
    if (B && start > headH + 1) rect(x, start, 1080, 1.5, rule);
    const date=p.date&&r.date?r.date.replaceAll('-', ' . '):'';
    const serial=String(index+1).padStart(2,'0');
    const numberRow = () => {
      if(p.serial)text('Nº '+serial,left,y+42,'italic 28px Georgia,serif',accent);
      if(date)text(date,right,y+42,'24px Georgia,serif',muted,'right');
      y += (p.serial || date) ? 82 : 32;
    };
    const current = { x, y: start, h: 0 };
    cards.push(current);
    if (B) {
      if (!B.edge) numberRow();
    } else if (ticket && p.serial) {
      rect(x + 90, y + 64, 2, 86, accent);
      text(
        serial,
        x + 50,
        y + 84,
        'italic 37px Georgia,serif',
        accent,
        'center',
        60,
      );
    }
    if (!simple && !B) {
      if (!ticket && p.serial)
        text('Nº  '+serial,left,y+59,'italic 32px Georgia,serif',accent);
      if (date)text(date,right,y+59,'26px Georgia,serif',muted,'right');
      // The constellation and dossier templates have decorations above the cover.
      y += (p.serial || date || t===6 || t===10) ? 110 : 65;
    } else if (!B) y += 65;
    let titleLeft = left, titleWidth = content, minY = y;
    if (p.cover !== 'none') {
      const scale = p.coverScale / 100;
      const area = B?.edge ? 1080 : content;
      const baseWidth = side ? (r.image ? 315 : 342) : area;
      const width = Math.round(baseWidth * scale);
      const X = side ? left : (B?.edge ? x : left) + Math.round((area - width) / 2);
      const Y = y;
      let height;
      if (!r.image) {
        height = Math.round(width * 494 / 900);
        op(Y, height, c => {
          const mini = document.createElement('canvas');
          mini.width = 900;
          mini.height = 494;
          const coverRecord = p.creator ? r : {...r,creator:'',shop:''};
          drawType(mini, coverRecord, p.titleFont, index);
          c.drawImage(mini, X, Y, width, height);
        });
      } else {
        const src = r.image;
        const { naturalWidth: iw, naturalHeight: ih } = await picture(src);
        if (!alive()) return null;
        const crop = p.cover === 'crop';
        const baseHeight = side ? 270 : 424;
        height = Math.max(1, Math.round(crop ? baseHeight * scale : width * ih / iw));
        op(Y, height, async c => {
          const img = await picture(src);
          if (crop) {
            // Keep the same crop as the original template at every scale.
            const ratio = Math.max(baseWidth / iw, baseHeight / ih);
            const sw = baseWidth / ratio, sh = baseHeight / ratio;
            c.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, X, Y, width, height);
          } else c.drawImage(img, X, Y, width, height);
        });
      }
      if (side) {
        titleLeft = X + width + (r.image ? 31 : 28);
        titleWidth = right - titleLeft;
        minY = Y + height + (r.image ? 21 : 16);
      } else y += height + (B?.edge ? 0 : B ? 30 : 37);
    }
    if (B?.edge) numberRow();
    if (simple && (p.serial || date)) {
      if(p.serial)text('Nº '+serial,titleLeft,y+17,'italic 28px Georgia,serif',accent);
      if(date)text(r.date,p.serial?right:titleLeft,y+17,'24px monospace',muted,p.serial?'right':'left');
      y += 55;
    }
    flow(
      r.title,
      titleLeft,
      titleWidth,
      p.titleSize,
      Math.ceil(p.titleSize * 1.37),
      p.titleFont,
      fg,
      true,
    );
    y += 12;
    const price=p.price?posterPrice(r.price):'';
    const info = [
      ...(p.groupNames ? r.groups.filter(folder).map(groupName) : []),
      r.system,r.players,r.hours?duration(r.hours):'',
    ].filter(Boolean);
    const refs = p.identifiers ? [
      r.booth?'BOOTH #'+r.booth:'',
      r.spll?'SPLL:'+r.spll:'',
    ].filter(Boolean) : [];
    if (p.creator && (r.creator || r.shop))
      flow(
        '作  /  ' + displayCreator(r.creator || r.shop),
        titleLeft,
        titleWidth,
        Math.round(p.size * 0.87),
        Math.ceil(p.size * 1.6),
        p.bodyFont,
        muted,
      );
    if(price)refs.push(price);
    if(info.length||refs.length)metadata(info,refs,titleLeft,titleWidth,left,content,minY);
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
          c.fillStyle = emptyStar;
          starPath(c, cx, Y, 14);
          if (j < r.rating) {
            c.save();
            if (j + 1 > r.rating) {
              c.beginPath();
              c.rect(cx - 15, Y - 16, 15, 32);
              c.clip();
            }
            c.fillStyle = star;
            starPath(c, cx, Y, 14);
            c.restore();
          }
        }
      });
      y += 52;
    }
    y = Math.max(minY, y) + 26;
    if (!simple) rect(left, y, content, B ? 1 : 1.5, rule);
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
      flow(r[key].trim(),left,content,p.size,Math.round(p.size*p.gap),p.bodyFont,fg,false,p.paragraphGap);
      if (ticket) y += 16;
    }
    if (p.signature && r.author) {
      y += 32;
      flow('— ' + r.author, left, content, 28, 44, p.bodyFont, muted);
    }
    y += B ? 46 : 62;
    current.h = y - start;
    maxH[col] = B ? y : y + 30;
  }
  const h = Math.ceil(Math.max(...maxH));
  async function paint(c, top, bottom) {
    c.fillStyle = bg;
    c.fillRect(0, top, w, bottom - top);
    if (B) {
      for (let k = 1; k < cols; k++) { c.fillStyle = rule; c.fillRect(k * 1080 - 1, Math.max(top, headH), 2, bottom - Math.max(top, headH)); }
    } else {
    c.fillStyle = paper;
    for (let r of cards)
      if (r.y < bottom && r.y + r.h >= top) {
        c.beginPath();
        c.roundRect(r.x, r.y, 1020, r.h, [6,8,11,13].includes(t)?24:0);
        c.fill();
        if(t>=6)decorate(c,r,t,accent,bg);
      }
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

function portable(p){
  return {...p,titleFont:p.titleFont===16?1:p.titleFont,bodyFont:p.bodyFont===16?0:p.bodyFont};
}
const safeFile=s=>s.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').trim().slice(0,64)||'模组';
// PNG bytes are already compressed. A stored ZIP avoids repeated download prompts.
async function pngArchive(entries){
  const data=[],directory=[];
  const le16=n=>new Uint8Array([n&255,n>>>8&255]);
  const le32=n=>u32(n).reverse();
  const date=new Date();
  let offset=0;
  if(entries.length>65535)throw Error('图片太多，请分批导出');
  for(const {name,blob} of entries){
    const path=new TextEncoder().encode(name);
    const bytes=new Uint8Array(await blob.arrayBuffer());
    let crc=0xffffffff;
    for(let j=0;j<bytes.length;j++)crc=crcTable[(crc^bytes[j])&255]^(crc>>>8);
    const common=[le16(20),le16(2048),le16(0),le16(date.getHours()*2048+date.getMinutes()*32+(date.getSeconds()>>1)),
      le16((date.getFullYear()-1980)*512+(date.getMonth()+1)*32+date.getDate()),le32(~crc),le32(blob.size),le32(blob.size),le16(path.length),le16(0)];
    data.push(le32(0x04034b50),...common,path,blob);
    directory.push(le32(0x02014b50),le16(20),...common,le16(0),le16(0),le16(0),le32(0),le32(offset),path);
    offset+=30+path.length+blob.size;
  }
  const dir=new Blob(directory);
  if(offset+dir.size>0xffffffff)throw Error('文件超过 4 GB，请分批导出');
  return new Blob([...data,dir,le32(0x06054b50),le32(0),le16(entries.length),le16(entries.length),le32(dir.size),le32(offset),le16(0)],{type:'application/zip'});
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

  let separate=false,zipMode=false,index=0,finalStyle;
  const ranges=[
    ...(one?[['one','当前模组']]:[]),
    ...(selected.size?[['picked','已勾选的模组']]:[]),
    ['filtered','当前分组与筛选'],['all','全部模组']
  ];
  const bools=posterChecks.map(([key])=>key);
  const titleFor=(range,r)=>{
    if(range==='all')return '全部模组';
    if(currentFolder()&&r.every(x=>visibleSource().some(y=>y.id===x.id)))return groupName();
    if(range==='filtered'&&filter==='all')return groupName();
    if(filter==='fav'||filter==='none')return groupName();
    const common=r[0]?.groups?.find(k=>folder(k)&&r.every(x=>x.groups.includes(k)));
    return common?groupName(common):'全部模组';
  };
  modal('导出图片',
    '<div class="split"><div class="side stack">'+
    '<div id="mode"><button id="long">合成长图</button><button id="each">逐张 PNG</button><button id="zipMode">打包 ZIP</button></div>'+
    '<div class="two">'+field('导出范围','<select id="range">'+opts(ranges,ranges[0][0])+'</select>')+
    field('图片题头',input('headline','','分组名','maxlength="80"'))+'</div>'+
    '<div class="note" id="scopeNote"></div><div class="sub" id="saveHelp" hidden>若浏览器拦截连续下载，可允许多文件下载，或用预览区的「保存本张」单独补存。</div>'+
    '<div class="row" id="btnPlans"><select id="plans" aria-label="我的排版方案"></select><button id="addPlan">保存方案</button><button class="link red" id="deletePlan" hidden>删除</button></div>'+
    '<details id="templateMenu"><summary>排版模板 · <span id="styleName"></span></summary><div class="samples">'+
      templates
        .map(
          (s, i) =>
            '<button class="sampleBtn" data-t="' +
            i +
            '"><canvas width="200" height="222" aria-hidden="true"></canvas>' +
            s +
            '</button>',
        )
        .join('') +

      '</div></details>' +
      '<details><summary>字体、颜色与布局</summary><div class="stack">' +
      '<div class="posterColors"><span>强调色</span><div class="palette row">' +
      colors.map(c=>'<button type="button" style="--c:'+c+'" data-c="'+c+'" aria-label="强调色 '+c+'"></button>').join('') +
      '<input aria-label="自选强调色" type="color" id="pc" value="'+p.color+'"></div></div>' +
      '<div class="posterColors"><div class="between"><span>底图颜色</span>'+
      '<button class="link" type="button" id="templatePaper">恢复模板底色</button></div>'+
      '<div class="palette row">'+
      paperColors.map(([name,c])=>'<button type="button" style="--c:'+c+'" data-paper="'+c+'" title="'+name+'" aria-label="底图颜色 '+name+'"></button>').join('')+
      '<input aria-label="自选底图颜色" title="自选底图颜色" type="color" id="pBackground" value="'+(p.background||prints[p.template][0])+'"></div></div>' +
      '<div class="two">' +
      field('标题字体', '<select id="pt">' + optionsFont(p.titleFont) + '</select>') +
      field('正文字体', '<select id="pb">' + optionsFont(p.bodyFont) + '</select>') +
      '</div>' +
      fontHelp +
      '<div class="row"><button id="loadFile" class="link">本次使用本地字体</button><small class="muted">TTF / OTF / WOFF2</small><input type="file" hidden id="fontFile" accept=".ttf,.otf,.woff,.woff2"></div>' +
      '<div class="two">' +
      field(
        '标题字号 <output id="titleSize"></output>',
        '<input type="range" id="pTitleSize" min="24" max="96" value="' + p.titleSize + '">',
      ) +
      field(
        '正文字号 <output id="size"></output>',
        '<input type="range" id="ps" min="24" max="50" value="' + p.size + '">',
      ) +
      field(
        '行距 <output id="gap"></output>',
        '<input type="range" id="pg" min="1.3" max="2.3" step=".05" value="' + p.gap + '">',
      ) +
      field(
        '段间距 <output id="paragraphGap"></output>',
        '<input type="range" id="pParagraphGap" min="0" max="120" step="1" value="' + p.paragraphGap + '">',
      ) +
      '</div>' +
      '<small class="sub">概要和简评中，自动折行用行距。每按一次回车另加一份段间距，设为 0 可取消额外留白。</small>' +
      '<div class="two">' +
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
        '模组封面',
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
      '<div id="coverSizeField" class="field">'+
      '<div class="between"><label for="pCoverScale">封面大小 <output id="coverScale" for="pCoverScale"></output></label>'+
      '<button class="link" type="button" id="resetCoverScale">恢复原大小</button></div>'+
      '<input type="range" id="pCoverScale" min="20" max="'+maxCoverScale(p.template)+'" value="'+p.coverScale+'"></div>'+
      '</div></details>'+
      '<div class="checks">' +
      posterChecks
        .map(([key, l]) => check('p' + key, l, p[key]))
        .join('') +
      '</div>' +
      '<button class="link" id="resetStyle">恢复默认排版</button></div>' +

      '<div class="preview"><div class="between previewTop"><b>图片预览</b><div class="shotNav" hidden><button id="prev" class="icon" aria-label="上一张">‹</button><span id="page"></span><button class="icon" id="next" aria-label="下一张">›</button></div><button class="link" id="onePNG" hidden>保存本张</button><span id="dimensions"></span></div><div id="sheets"></div></div></div>'+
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

    rows=range==='one'?[one]:range==='picked'?pickedRows():range==='filtered'?shown():sorted(scope());
    index=Math.min(index,Math.max(rows.length-1,0));
    const singleSet=separate&&rows.length>1;
    id('onePNG').hidden=!singleSet;
    id('onePNG').disabled=true;
    id('saveHelp').hidden=!singleSet||zipMode;
    $('.shotNav').hidden=!singleSet;
    id('page').textContent=(index+1)+' / '+rows.length;
    id('headline').placeholder=titleFor(range,singleSet?[rows[index]]:rows);
    id('long').classList.toggle('active',!separate);
    id('each').classList.toggle('active',separate&&!zipMode);
    id('zipMode').classList.toggle('active',zipMode);
    dl.innerHTML=icon('export')+(zipMode?'保存 ZIP':singleSet?'逐张保存 PNG':'保存 PNG');
    id('styleName').textContent=templates[p.template];
    Object.assign(p, {
      color: id('pc').value,
      titleFont: +id('pt').value,
      bodyFont: +id('pb').value,
      titleSize: +id('pTitleSize').value,
      size: +id('ps').value,
      gap: +id('pg').value,
      paragraphGap: +id('pParagraphGap').value,
      columns: +id('cols').value,
      cover: id('crop').value,
    });
    for (let k of bools) p[k] = id('p' + k).checked;
    id('cols').disabled = rows.length < 2 || separate;
    const coverSlider = id('pCoverScale');
    coverSlider.max = maxCoverScale(p.template);
    p.coverScale = Math.min(p.coverScale, +coverSlider.max);
    coverSlider.value = p.coverScale;
    id('coverSizeField').hidden = p.cover === 'none';
    id('coverScale').textContent = p.coverScale + '%';
    coverSlider.setAttribute('aria-valuetext', p.coverScale + '%');
    id('resetCoverScale').disabled = p.coverScale === 100;
    id('titleSize').textContent = p.titleSize + ' px';
    id('size').textContent = p.size + ' px';
    id('gap').textContent = p.gap;
    id('paragraphGap').textContent = p.paragraphGap + ' px';
    $$('.sampleBtn').forEach((b) => b.classList.toggle('active', +b.dataset.t === p.template));
    $$('.palette [data-c]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.c===p.color)));
    $$('.palette [data-paper]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.paper===p.background)));
    id('pBackground').value=p.background||prints[p.template][0];
    id('templatePaper').disabled=!p.background;
    id('templatePaper').textContent=p.background?'恢复模板底色':'跟随模板';
    id('scopeNote').classList.remove('warn');
    id('scopeNote').textContent =
      rows.length +
      (zipMode?' 个模组，打包 ZIP':singleSet?' 个模组，逐张下载':' 个模组，合成 1 张图');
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
            id('headline').value +id('headline').placeholder+ '模组概要个人简评' + set.map((x) => x.title).join(''),
          ).catch((e) => {
            failed = e.message;
            style.titleFont = 1;
          }),
          loadFace(
            style.bodyFont,
            '模组概要个人简评¥ BOOTH # SPLL: · 0123456789' +
              set
                .map((x) =>
                  [
                    style.story ? x.story : '',
                    style.review ? x.review : '',
                    style.tags ? x.tags : '',
                    x.system,
                    x.players,
                    x.hours,
                    style.signature ? x.author : '',
                    style.creator ? displayCreator(x.creator||x.shop) : '',
                    style.groupNames ? x.groups.filter(folder).map(groupName).join('') : '',
                    style.price ? posterPrice(x.price) : '',
                    style.identifiers ? x.spll : '',
                    style.identifiers ? x.booth : '',
                  ].join(''),
                )
                .join(''),
          ).catch((e) => {
            failed = e.message;
            style.bodyFont = 0;
          }),
        ]);
        if (!alive()) return;

        finalStyle=style;
        const result=await planPoster(singleSet?[set[index]]:set,style,id('headline').value.trim()||id('headline').placeholder,alive);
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
          : rows.length + (zipMode?' 张 PNG · ZIP':singleSet?' 张 PNG':' 项 · 1 张 PNG');
        state.title = failed;
        plan = result;
        id('onePNG').disabled=false;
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

  $$('.side input:not([type=file]),.side select:not(#plans)').forEach(b=>b.oninput=update);
  id('pCoverScale').oninput=e=>{p.coverScale=+e.target.value;update()};
  id('resetCoverScale').onclick=()=>{p.coverScale=100;update()};
  id('long').onclick=()=>{separate=zipMode=false;update()};
  id('each').onclick=()=>{separate=true;zipMode=false;update()};
  id('zipMode').onclick=()=>{separate=zipMode=true;update()};
  const filename=(row,j)=>String(j+1).padStart(3,'0')+'-'+safeFile(row.title)+'.png';
  id('onePNG').onclick=async()=>{
    if(!plan)return;
    const v=seq;
    try{
      const blob=await exportPNG(plan,()=>{});
      if(v===seq&&!stopped)download(blob,filename(rows[index],index));
    }catch(e){fail(e)}
  };
  id('prev').onclick=()=>{index=(index+rows.length-1)%rows.length;update()};
  id('next').onclick=()=>{index=(index+1)%rows.length;update()};
  function listPlans(value=''){
    id('plans').innerHTML=opts([['','我的排版方案'],...layouts.map((x,i)=>[i,x.name])],value);
    id('deletePlan').hidden=value==='';
  }
  function applyPlan(settings,heading=''){
    p=cleanPoster(settings);
    for(const [k,name] of Object.entries({pc:'color',pt:'titleFont',pb:'bodyFont',pTitleSize:'titleSize',ps:'size',pg:'gap',pParagraphGap:'paragraphGap',cols:'columns',crop:'cover'}))id(k).value=p[name];
    id('headline').value=heading;
    for(const k of bools)id('p'+k).checked=p[k];
    update();
  }
  id('plans').onchange=e=>{
    id('deletePlan').hidden=!e.target.value;
    const item=layouts[e.target.value];
    if(item)applyPlan(item.settings,item.heading);
  };
  id('addPlan').onclick=async()=>{
    const name=prompt('为这套排版命名',layouts[id('plans').value]?.name||templates[p.template])?.trim().slice(0,50);
    if(!name)return;
    if(layouts.some(x=>x.name===name)&&!confirm('替换同名方案？'))return;
    const next=[{name,settings:portable(p),heading:id('headline').value.trim()},...layouts.filter(x=>x.name!==name)];
    try{await write({layouts:next});layouts=next;listPlans('0');toast('排版方案已保存')}catch(e){fail(e)}
  };
  id('deletePlan').onclick=async()=>{
    if(!confirm('删除这套排版方案？'))return;
    const next=layouts.filter((_,i)=>String(i)!==id('plans').value);
    try{await write({layouts:next});layouts=next;listPlans()}catch(e){fail(e)}
  };
  listPlans();
  const menu=id('templateMenu');
  menu.ontoggle=async()=>{
    if(!menu.open||menu.dataset.drawn)return;
    menu.dataset.drawn='1';
    for(const button of $$('.sampleBtn')){
      if(stopped)return;
      const t=+button.dataset.t;
      const previewRow={id:'preview',design:0,title:'幕间手记',creator:'作者名',system:'CoC 6版',players:'2PL',rating:4,
        tags:'双人 · 秘匿',date:'2026-05-23',review:'记录旅途与相遇',story:'在暮色降临前，收到一封来信。',groups:[]};
      const samplePlan=await planPoster([previewRow],{...defaultsPoster,template:t,color:prints[t][2],head:false},'',()=>!stopped);
      if(!samplePlan)return;
      const c=button.querySelector('canvas').getContext('2d');
      c.scale(200/samplePlan.w,222/samplePlan.h);await samplePlan.paint(c,0,samplePlan.h);
    }
  };
  for(const b of $$('.sampleBtn'))b.onclick=()=>{
    p.template=+b.dataset.t;
    id('pc').value=prints[p.template][2];
    menu.open=false;
    update();
  };
  function setPaper(color){
    p.background=color;
    update();
  }
  id('pBackground').oninput=id('pBackground').onchange=e=>{
    if(e.target.value!==p.background)setPaper(e.target.value);
  };
  id('templatePaper').onclick=()=>setPaper('');
  for(const button of $$('.palette [data-paper]'))button.onclick=()=>setPaper(button.dataset.paper);
  $$('.palette [data-c]').forEach(
    (b) =>
      (b.onclick = () => {
        id('pc').value = b.dataset.c;
        update();
      }),
  );

  id('resetStyle').onclick=()=>{listPlans();applyPlan(defaultsPoster);posterPrefs={};write({posterPrefs}).catch(fail)};
  dl.onclick=async()=>{
    if(!plan||dl.disabled)return;
    const current=plan,v=seq,settings=portable(p),set=rows,sty=finalStyle,range=id('range').value;
    const batch=zipMode||(separate&&set.length>1),custom=id('headline').value.trim();
    const title=safeFile(set.length===1?set[0].title:custom||titleFor(range,set))+(set.length>1?'-'+set.length+'项':'');
    const alive=()=>!stopped&&v===seq;
    dl.disabled=true;state.textContent='生成中…';
    try{
      let blob;
      if(batch){
        const entries=[];
        for(const [j,row] of set.entries()){
          if(!alive())return;
          state.textContent='生成图片 '+(j+1)+' / '+set.length;
          const item=j===index?current:await planPoster([row],sty,custom||titleFor(range,[row]),alive);
          if(!item||!alive())return;
          const file=await exportPNG(item,()=>{});
          if(!file)throw Error('图片生成失败，请重试');
          if(!alive())return;
          if(zipMode)entries.push({name:filename(row,j),blob:file});
          else{
            download(file,filename(row,j));
            if(j+1<set.length)await new Promise(resolve=>setTimeout(resolve,350));
          }
        }
        if(!alive())return;
        if(!zipMode){
          state.textContent='已请求下载 '+set.length+' 张 PNG，请核对下载列表';
          posterPrefs=settings;write({posterPrefs}).catch(fail);return;
        }
        state.textContent='正在打包…';
        blob=await pngArchive(entries);
      }else blob=await exportPNG(current,n=>{if(alive())state.textContent='生成中 '+n+'%'});
      if(!alive())return;
      download(blob,title+(batch?'.zip':'.png'));
      posterPrefs=settings;write({posterPrefs}).catch(fail);
      state.textContent='已生成 '+(batch?'ZIP':'PNG')+' · '+(blob.size/1048576).toFixed(2)+' MB';
    }catch(e){if(alive())state.textContent=e.message}
    finally{if(alive())dl.disabled=false}
  };
  update();
}
