'use strict';

// Cover IDs are part of a journal entry. Keep assigned layout numbers stable.
// New designs encode a layout, a swatch and a separate composition seed.
const CoverArt=(()=>{
  const BASE=2**32,COUNT=36,TAU=Math.PI*2;
  const hash=text=>{
    let h=2166136261;
    for(const ch of String(text))h=Math.imul(h^ch.codePointAt(0),16777619);
    h=Math.imul(h^(h>>>16),0x7feb352d);
    h=Math.imul(h^(h>>>15),0x846ca68b);
    return (h^(h>>>16))>>>0;
  };
  function random(seed){
    let state=seed>>>0;
    return ()=>{
      state=(state+0x6d2b79f5)>>>0;
      let n=Math.imul(state^(state>>>15),1|state);
      n^=n+Math.imul(n^(n>>>7),61|n);
      return ((n^(n>>>14))>>>0)/4294967296;
    };
  }
  // Each swatch has a ground, a legible primary ink and two additional inks.
  const palettes=[
    'f2e9d7 30261e b13329 bca073','ede1d3 352238 923c54 85769a','fbf0dc 3e372d 4c765c c68e50',
    'e9e6dc 162738 165682 bc4730','ecd9ce 441d28 b04231 628281','f6efdb 25312d 345c51 d25837',
    'e9e6cf 25332a 657438 c34930','f1dfc7 482a18 ac4e31 c8954d','f3e7e8 391c39 873d53 cc756a',
    '151620 f4e6cc d9925a 905061','0c2632 e9f1df 82d3c5 e7ae57','2b1833 f7d9c7 ec879c a68dd8',
    '12244a f0eadf edbd74 538cbb','37282a f9e9bc e6af77 998864','152c28 efe4c5 c5a75f 77a78e',
    '4b1021 ffe3b3 d9ac62 c16059','18334a d6ebe1 7ac9dc f6a56e','181712 ebdcb9 d04b26 c0a25b',
    'e9e9e2 171919 e03c1a 156caf','ffd949 241a18 e34932 283cb7','ef5542 210f1a fbedbe 742436',
    '122394 f6eee0 f9c238 ef6549','202020 f0f0e8 d4fc36 848690','d8e6c4 132035 2b59d7 ec6942',
    'ff9ec4 290e25 b70046 ffea90','a9ccfc 142141 f33a37 fef5db','d6f364 172520 773ec6 f67842',
    'e5ddeb 3e2c4f 926b9f d98479','dbecdf 183b43 2b827e e9a671','ffe5cc 50313d c45349 779eb2',
    'cddce3 1d354e 526e94 ac695a','e5dfbb 2f4035 527b54 e4a065','f7d7d9 4b2f37 a53757 c48864',
    'f7edef 333051 525292 d66185','eadacf 303452 5d6caa bc592b','dfebe8 234144 426e84 d98260',
    '0a1125 f9edea f8939f 509ff1','140d27 d5f6ff 68dcff d957b3','230f19 ffe1c7 f74c56 6c64c3',
    '0b2830 f4f1c9 a5ef9e 49a9ce','101532 efe9fd b6a0ff d95487','0c222a f9ede0 ff7b46 33b7ab',
    '122b5d e8f0e3 9ccef1 6185ad','083c5b fff1d3 8ac8cf 679bbc','1c2555 e4e4ff b6aff9 a1b9c3',
    'f6f2ec 211e21 b42a2e 84828a','111111 f2eee5 f04430 a99c86','e4e2de 282828 354158 a44b45'
  ].map(line=>line.split(' ').map(c=>'#'+c));
  const range=(from,n)=>Array.from({length:n},(_,i)=>i+from);
  const colors={
    paper:[...range(0,9),45,47,30,35],jewel:[...range(9,9),42,44,46],
    pop:[...range(18,9),45,46,0,12,33],soft:[...range(27,9),0,5,8,12,16],
    glow:[...range(36,9),11,16,9,46],print:[42,43,44,10,12,14,15,16,21,3,5,47]
  };
  const themes=[
    'paper','soft','paper','pop','paper','jewel',
    'pop','pop','pop','jewel','pop','pop',
    'soft','glow','glow','soft','soft','print',
    'paper','soft','jewel','paper','pop','paper',
    'pop','pop','paper','soft','jewel','pop',
    'print','paper','glow','soft','paper','jewel'
  ];
  const swatches=layout=>colors[themes[layout]];
  const encode=(layout,tone,seed)=>BASE+layout+tone*64+seed*4096;
  const unpack=id=>({layout:(id-BASE)%64,tone:Math.floor((id-BASE)/64)%64,seed:Math.floor((id-BASE)/4096)});
  function valid(id){return Number.isSafeInteger(id)&&id>5&&(id<BASE||id<2*BASE&&unpack(id).layout<COUNT||isV2(id))}
  function automatic(r){
    const title=r.title||'',h=hash(r.id||title),rng=random(h);
    const related=[
      [/月|天体|星|宇宙|夜空|惑星|銀河|银河/,14],[/雨|濡|傘|伞/,32],[/海|水|湖|港|潮/,12],
      [/山|雾|霧|雲|云|朝日|霞/,15],[/花|藤|葉|草|庭|森/,17],[/手紙|信|便り|便笺/,19],
      [/蝶|翅|蛾|羽/,30],[/電車|鉄道|列車|车票|駅/,18],[/音|歌|樂|楽|曲/,22],
      [/映画|剧场|劇場|幕|镜头/,20],[/記録|记录|調査|档案|事件/,34],[/窓|窗|光|陽/,16],
      [/神殿|教会|聖|圣|祈/,35],[/灯|燈|夜|夢|梦/,13]
    ].filter(([re])=>re.test(title));
    const layout=related.length&&rng()<.68?related[Math.floor(rng()*related.length)][1]:Math.floor(rng()*COUNT);
    const tone=Math.floor(rng()*swatches(layout).length);
    return encode(layout,tone,Math.floor(rng()*1048576));
  }
  const idFor=r=>valid(r.design)?r.design:auto2(r);
  function recolor(id){
    if(isV2(id)){const v=unpack2(id);let p;do p=Math.floor(Math.random()*65536);while(p===v.pal);return encode2(v.layout,p,v.comp)}
    const {layout,tone,seed}=unpack(id),n=swatches(layout).length;
    return encode(layout,(tone+1)%n,seed);
  }
  function shuffled(list){
    for(let i=list.length-1;i>0;i--){
      const k=Math.floor(Math.random()*(i+1));
      [list[k],list[i]]=[list[i],list[k]];
    }
    return list;
  }
  // Deal six different kinds of composition at a time, exhausting the pack
  // before revisiting a layout. Recolouring never consumes a layout.
  // v57: deal every new layout once before repeating; palette, ground and
  // effect come from fresh seeds each time.
  function deck(){
    let order=[];
    return current=>{
      const cur=isV2(current)?unpack2(current).layout:-1;
      if(!order.length){order=shuffled(range(0,V2COUNT));if(order.at(-1)===cur)order.unshift(order.pop())}
      return encode2(order.pop(),Math.floor(Math.random()*65536),Math.floor(Math.random()*65536));
    };
  }
  function deckV55(){
    let piles=[],order=[],last=-1,prevTone=-1;
    return current=>{
      if(!order.length){
        if(!piles.length||!piles[0].length)piles=range(0,6).map(i=>shuffled(range(6*i,6)));
        order=shuffled(range(0,6));
        const avoid=current>=BASE?unpack(current).layout:-1;
        const other=order.findIndex(i=>i!==Math.floor(last/6)&&i!==Math.floor(avoid/6));
        if(other>0)[order[0],order[other]]=[order[other],order[0]];
      }
      const section=order.shift(),layout=piles[section].pop(),available=swatches(layout);
      last=layout;
      let tone=Math.floor(Math.random()*available.length);
      if(available[tone]===prevTone)tone=(tone+1)%available.length;
      prevTone=available[tone];
      return encode(layout,tone,Math.floor(Math.random()*1048576));
    };
  }
  const serif='Georgia, "Songti SC", "Yu Mincho", "Noto Serif CJK SC", SimSun, serif';
  const gothic='"Arial Black", "Hiragino Kaku Gothic ProN", "Microsoft Yahei", system-ui, sans-serif';
  const brush='"Kaiti SC", KaiTi, STKaiti, "Yu Kyokasho", '+serif;
  const mono='"Courier New", "SFMono-Regular", monospace';
  const latin='Baskerville, "Times New Roman", '+serif;
  const segmenter=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter('ja',{granularity:'grapheme'}):null;
  const chars=s=>segmenter?Array.from(segmenter.segment(s),v=>v.segment):Array.from(s);
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const mix=(a,b,n)=>{
    const A=rgb(a),B=rgb(b);
    return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*n).toString(16).padStart(2,'0')).join('');
  };
  const luma=h=>rgb(h).reduce((v,n,i)=>v+n*[.2126,.7152,.0722][i],0);
  const on=(h)=>luma(h)>148?'#14151a':'#fff9e9';
  const clean=s=>String(s||'').replace(/\s+/gu,' ').trim();
  const weak=/^[のをにるとでがはへもやなだかてっつ、・。ー的与之及和了是…\s]$/;
  const latinWord=/^[\p{Script=Latin}\d]$/u;
  const opening=/^[『「〈《（【［〔(“‘]$/;
  const closing=/^[！、。？….,!?）」』》〉】］〕)”’ーっゃゅょぁぃぅぇぉ]$/;
  // Balance short lines while keeping punctuation and Latin words together.
  function distribute(units,n){
    const rows=[],len=units.length;
    let start=0;
    for(let row=0;row<n-1;row++){
      const goal=start+(len-start)/(n-row),wiggle=Math.max(1,Math.min(5,Math.floor((goal-start)*.28)));
      let best=Infinity,cut=Math.round(goal);
      for(let i=Math.max(start+1,Math.floor(goal)-wiggle);i<=Math.min(len-(n-row-1),Math.ceil(goal)+wiggle);i++){
        const a=units[i-1],b=units[i];
        let cost=Math.abs(goal-i);
        if(opening.test(a)||closing.test(b))cost+=18;
        if(latinWord.test(a)&&latinWord.test(b))cost+=5;
        if(a===' '||b===' '||/[、。？！・,：:]/.test(a))cost-=1.5;
        if(cost<best){best=cost;cut=i}
      }
      rows.push(units.slice(start,cut).join('').trim());start=cut;
    }
    rows.push(units.slice(start).join('').trim());
    return rows.filter(Boolean);
  }
  let grain=null;
  function grainTile(){
    if(grain)return grain;
    const tile=document.createElement('canvas');tile.width=tile.height=192;
    const b=tile.getContext('2d'),px=b.createImageData(192,192),r=random(1871);
    for(let i=0;i<px.data.length;i+=4){
      const v=r()>.5?255:0;
      px.data[i]=px.data[i+1]=px.data[i+2]=v;px.data[i+3]=Math.floor(r()*36);
    }
    b.putImageData(px,0,0);
    grain=tile;return tile;
  }

  function paint(canvas,record,ti){
    const id=idFor(record);
    if(id<BASE)return drawClassicCover(canvas,record,ti);
    if(isV2(id))return paint2(canvas,record,ti,id);
    const {layout:L,tone,seed}=unpack(id),inks=swatches(L);
    const [P,I,A,B]=palettes[inks[tone%inks.length]];
    const c=canvas.getContext('2d'),R=random(hash('lay'+L+'/'+seed)),F=random(hash('finish'+seed));
    const pick=arr=>arr[Math.floor(R()*arr.length)],between=(low,high)=>low+(high-low)*R();
    const title=clean(record.title)||'未命名模组',u=chars(title),n=u.length;
    const marks=u.filter(s=>/[\p{L}\p{N}]/u.test(s)&&!weak.test(s));
    const main=pick(marks.filter(s=>/\p{Script=Han}/u.test(s)))||pick(marks)||u[0];
    const alt=pick(marks.filter(g=>g!==main))||main;
    const author=clean(record.creator||record.shop);
    const system=clean(record.system)||'TRPG',number=record.booth?'#'+record.booth:'';
    const tag=[system,clean(record.players),number].filter(Boolean).join('   /   ');
    const heading=typeof fontCSS==='function'&&Number.isInteger(ti)&&ti>1?fontCSS(ti):serif;
    const book=pick([serif,heading,brush,serif]),heavy=pick([gothic,gothic,heading]);
    const fx=pick([0,1,2,3]);
    const muted=mix(I,P,.28),faint=mix(P,I,.16),wash=mix(P,A,.24);
    const red=Math.abs(luma(P)-luma(A))>82?A:mix(A,I,.55);
    const TA=on(A),TB=on(B);
    c.save();
    c.scale(canvas.width/900,canvas.height/494);
    c.lineJoin='round';c.lineCap='round';
    function layer(fn){c.save();try{fn()}finally{c.restore()}}
    function at(x,y,a,fn){layer(()=>{c.translate(x,y);if(a)c.rotate(a);fn()})}
    function fade(op,fn){layer(()=>{c.globalAlpha*=op;fn()})}
    function clip(x,y,w,h,fn){layer(()=>{c.beginPath();c.rect(x,y,w,h);c.clip();fn()})}
    function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
    function frame(x,y,w,h,col,b=1){c.lineWidth=b;c.strokeStyle=col;c.strokeRect(x,y,w,h)}
    function fill(col){c.fillStyle=col;c.fill()}
    function stroke(col,b=1){c.lineWidth=b;c.strokeStyle=col;c.stroke()}
    function line(x,y,X,Y,col,b=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);stroke(col,b)}
    function disc(x,y,r,col){c.beginPath();c.arc(x,y,r,0,TAU);fill(col)}
    function ring(x,y,r,col,b=1,start=0,end=TAU){c.beginPath();c.arc(x,y,r,start,end);stroke(col,b)}
    function oval(x,y,rx,ry,a,col,b=0){c.beginPath();c.ellipse(x,y,rx,ry,a,0,TAU);b?stroke(col,b):fill(col)}
    function poly(points,col,b=0){
      c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();b?stroke(col,b):fill(col);
    }
    function shape(x,y,r,col,pts=4,inside=.23,a=0){
      const p=range(0,pts*2).map(i=>{
        const ang=a+i*Math.PI/pts,rad=i%2?r*inside:r;
        return [x+Math.cos(ang)*rad,y+Math.sin(ang)*rad];
      });
      poly(p,col);
    }
    function gradient(x,y,X,Y,...colors){
      const g=c.createLinearGradient(x,y,X,Y);
      colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g;
    }
    function glow(x,y,r,color,opacity=.6){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color);g.addColorStop(.38,color+'99');g.addColorStop(1,color+'00');
      fade(opacity,()=>box(x-r,y-r,2*r,2*r,g));
    }
    function shadow(col,blur,x=0,y=0){
      const scale=canvas.width/900;
      c.shadowColor=col;c.shadowBlur=blur*scale;c.shadowOffsetX=x*scale;c.shadowOffsetY=y*scale;
    }
    function font(size,face,weight){return weight+' '+size+'px '+face}
    function label(s,x,y,size,color=I,face=book,weight=600,align='center',max=880,outline=0){
      if(!s||size<=0||max<=0)return;
      c.font=font(size,face,weight);c.textAlign=align;c.textBaseline='alphabetic';
      const m=c.measureText(s);
      const center=Number.isFinite(m.actualBoundingBoxAscent)?(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2:.34*size;
      if(outline){c.strokeStyle=color;c.lineWidth=outline;c.strokeText(s,x,y+center,max)}
      else{c.fillStyle=color;c.fillText(s,x,y+center,max)}
    }
    function mark(g,x,y,size,color,face=heavy,a=0,opacity=1,outline=0){
      at(x,y,a,()=>fade(opacity,()=>label(g,0,0,size,color,face,900,'center',size*1.08,outline)));
    }
    function caption(s,x,y,max=580,color=I,align='left',sz=20){
      label(s,x,y,sz,color,mono,600,align,max);
    }
    function credit(x,y,max=570,color=I,align='center',sz=25){
      label(author||tag,x,y,sz,color,book,500,align,max);
    }
    function meta(x,y,max=520,color=I,align='left'){
      caption([author,tag].filter(Boolean).join('   ·   '),x,y,max,color,align,21)
    }
    function plan(s,w,h,opt){
      const face=opt.face||book,weight=opt.weight||700,leading=opt.leading||1.14;
      const a=s===title?u:chars(s),len=a.length;
      c.font=font(100,face,weight);
      let best=null;
      const count=Math.min(len,opt.lines||Math.max(3,Math.min(16,Math.ceil(Math.sqrt(len*h/w)*1.85))));
      const low=Math.min(count,opt.minLines||1);
      for(let i=low;i<=count;i++){
        const lines=distribute(a,i);
        if(!lines.length)continue;
        const widths=lines.map(l=>Math.max(5,c.measureText(l).width));
        const factor=Math.max(...widths)/100;
        const size=Math.min(opt.max||250,h/(1+(lines.length-1)*leading),w/(factor*(opt.condense||.9)));
        const score=size*(lines.length>1?.976:1)*(1-.18*(1-Math.min(...widths)/Math.max(...widths)));
        if(!best||score>best.score)best={lines,size,score,face,weight,leading};
      }
      return best;
    }
    function type(x,y,w,h,opt={}){
      const s=(opt.text||title).trim();if(!s)return;
      const t=plan(s,w,h,opt);if(!t)return;
      const {lines,size,face,weight,leading}=t;
      const align=opt.align||'center',col=opt.color||I;
      const anchor=x+(align==='left'?0:align==='center'?w/2:w);
      lines.forEach((s,i)=>{
        const offset=(i-(lines.length-1)/2)*size*leading;
        const yy=y+h/2+offset;
        const write=(dx,dy,color,stroke=0)=>label(s,anchor+dx,yy+dy,size,color,face,weight,align,w,stroke);
        if(opt.offset)write(size*.038,size*.04,opt.offset);
        if(opt.stroke)write(0,0,opt.stroke,Math.max(2,size*.055));
        if(opt.spread&&s.length<=32){
          const glyphs=chars(s);c.font=font(size,face,weight);
          const widths=glyphs.map(ch=>c.measureText(ch).width),width=widths.reduce((a,b)=>a+b,0);
          if(glyphs.length>1&&width<=w){
            const gap=Math.min((w-width)/(glyphs.length-1),size*opt.spread);
            let xx=anchor-(width+gap*(glyphs.length-1))*(align==='center'?.5:align==='right'?1:0);
            glyphs.forEach((ch,j)=>{label(ch,xx+widths[j]/2,yy,size,col,face,weight,'center',widths[j]+1);xx+=widths[j]+gap});
            return;
          }
        }
        write(0,0,col,opt.outline||0);
      });
    }
    function vertical(x,y,w,h,opt={}){
      const a=opt.text?chars(opt.text):u;
      if(!a.length)return;
      const len=a.length,room=h*(opt.stagger?.82:1);
      let columns=1,best=0;
      for(let i=1;i<=Math.min(len,14);i++){
        const sz=Math.min(room/(Math.ceil(len/i)*1.06),w/(i*1.17));
        if(sz>best){columns=i;best=sz}
      }
      const rows=distribute(a,columns).map(chars),face=opt.face||book,weight=opt.weight||600;
      const size=Math.min(best,room/(Math.max(...rows.map(a=>a.length))*1.06),opt.max||150);
      const pitch=Math.min(w/rows.length,size*(opt.pitch||1.34));
      rows.forEach((arr,i)=>{
        const left=x+w*.5+((rows.length-1)/2-i)*pitch;
        const offset=opt.stagger?(i%3-1)*h*.067:0;
        arr.forEach((ch,j)=>{
          const yy=y+h/2+(j-(arr.length-1)/2)*size*1.06+offset;
          const angle=/^[ー…—―「」『』（）〈〉《》【】［］]$/.test(ch)?Math.PI/2:0;
          at(left,yy,angle,()=>label(ch,0,0,size*(opt.vary&&weak.test(ch)?.65:1),
            opt.emphasis&&ch===main?opt.emphasis:(opt.color||I),face,weight,'center',size));
        });
      });
    }
    function circular(s,x,y,r,start,end,size,col,face=mono){
      const parts=chars(s),step=(end-start)/Math.max(parts.length,1);
      const sz=Math.min(size,Math.abs(r*step)*.9);
      parts.forEach((g,i)=>{
        const a=start+step*(i+.5);
        at(x+Math.cos(a)*r,y+Math.sin(a)*r,a+Math.PI/2,()=>label(g,0,0,sz,col,face,700,'center',sz))
      });
    }
    function paperEdge(x,y,w,h,color,rough=4){
      const points=[];
      for(let t=0;t<w;t+=6)points.push([x+t,y+between(-rough,rough)]);
      points.push([x+w,y],[x+w,y+h]);
      for(let t=w;t>0;t-=6)points.push([x+t,y+h+between(-rough,rough)]);
      poly(points,color);
    }
    function stamp(x,y,size,g=main,col=red){
      at(x,y,between(-.08,.06),()=>{
        frame(-size/2,-size/2,size,size,col,3);
        label(g,0,0,size*.81,col,brush,700,'center',size*.8)
      });
    }
    function grid(x,y,w,h,dx,dy,col){
      for(let i=0;i<=w;i+=dx)line(x+i,y,x+i,y+h,col);
      for(let j=0;j<=h;j+=dy)line(x,y+j,x+w,y+j,col);
    }
    function mist(){
      const side=R()>.5;
      glow(side?140:770,between(10,470),between(270,570),A,.33);
      glow(side?810:110,between(10,470),between(180,410),B,.36);
    }
    function hills(y,height,col,phase){
      const pts=[[0,500]];let d=0;
      for(let x=0;x<=906;x+=4){
        d=d*.82+between(-1,1)*height*.027;
        pts.push([x,y+height*(.49*Math.sin(x/123+phase)+.19*Math.cos(x/43+phase*.5)+.09*Math.cos(x/12))+d]);
      }
      pts.push([906,500]);poly(pts,col)
    }
    function birds(x,y,count=5){
      for(let i=0;i<count;i++){
        const X=x+between(-96,96),Y=y+between(-35,35),s=between(4,12);
        at(X,Y,between(-.4,.4),()=>{
          c.beginPath();c.moveTo(-s,0);c.quadraticCurveTo(-s*.4,-1,0,s*.37);c.quadraticCurveTo(.32*s,-.23*s,s,-s*.16);stroke(I,1.8);
        })
      }
    }
    function stars(x,y,w,h,count,col=I){
      for(let i=0;i<count;i++){
        const X=x+R()*w,Y=y+R()*h;
        if(i%17===0)shape(X,Y,between(4,11),col);
        else disc(X,Y,between(.45,1.65),col);
      }
    }
    function rosette(x,y,n,r,col){
      for(let i=0;i<n;i++)at(x,y,i*TAU/n,()=>{
        oval(r*.47,0,r*.48,r*.13,0,col,1.4);disc(r*.78,0,1.9,col);
      });
      ring(x,y,r*.17,col,1.4);disc(x,y,r*.08,col);
    }
    function dots(x,y,w,h,col,delta=13){
      for(let i=0;i<w;i+=delta)for(let j=0;j<h;j+=delta){
        const ratio=(1-i/w)*(.45+.55*(1-j/h));
        disc(x+i,y+j,delta*(.04+.45*ratio),col);
      }
    }
    function flare(x,y,r,col){
      glow(x,y,r,col,.55);shape(x,y,r*.46,col,4,.045);
      disc(x,y,r*.046,P);
    }
    try{
      box(0,0,900,494,P);
      switch(L){

      // Book typography. Title and byline can trade weights and directions.
      case 0:{
        const right=R()>.5,x=right?669:231,center=right?261:639;
        mist();
        clip(right?449:0,0,451,494,()=>mark(main,x,252,between(500,672),A,brush,between(-.17,.12),.86));
        clip(x-210,0,420,494,()=>{
          for(let j=0;j<175;j++)box(x-238,494*R(),476,R()*1.7,P+'7a')
        });
        vertical(center-164,64,328,342,{face:book,stagger:true,vary:true});
        line(center-106,427,center+106,427,red,2);
        credit(center,454,342,muted,'center',21);
        stamp(right?55:845,397,46,chars(author)[0]||alt);
        break;
      }
      case 1:{
        const x=between(167,268);
        glow(x,225,380,B,.58);disc(x,218,between(88,161),A);
        vertical(394,42,348,388,{stagger:true,face:brush,vary:true,weight:500,max:125});
        vertical(779,113,46,290,{text:author||tag,face:book,max:31,weight:400,color:muted});
        for(let j=0;j<6;j++)fade(.12+.09*j,()=>{
          const xx=38+44*j;
          vertical(xx,235-18*j,47,255,{text:main+alt,face:brush,color:P,max:42})
        });
        stamp(355,387,43,alt);break;
      }
      case 2:{
        const anchor=pick([276,310,350]);
        line(44,64,856,64,I,3);line(44,71,856,71,I);
        caption(tag,46,39,620);caption('§',813,36,65,red,'center',36);
        mark(main,anchor/2+16,223,anchor-56,I,latin);
        line(anchor,93,anchor,401,muted);
        type(anchor+25,96,821-anchor,244,{max:125,align:'left',face:book});
        line(anchor+26,357,850,357,red,2.5);
        credit(anchor+28,391,816-anchor,red,'left',35);
        line(44,427,856,427,I,2);
        const phrase=title+'   /   '+(author||system)+'   ·   ';
        caption(phrase.repeat(Math.min(8,Math.ceil(70/phrase.length))),44,451,810,muted,'left',16);
        break;
      }
      case 3:{
        const word=author||tag;
        for(let i=0;i<5;i++){
          const x=i*188-28;
          box(x,0,190,494,[I,A,P,B,I][i]);
          mark(u[i%n],x+94,249,272,[P,TA,I,TB,P][i],heavy,.02*(i-2),.48);
        }
        at(450,236,between(-.13,-.035),()=>{
          paperEdge(-411,-116,822,232,P,6);
          type(-385,-94,770,188,{face:heavy,max:160,offset:mix(P,A,.5)});
        });
        at(518,387,.057,()=>{
          box(-267,-28,534,56,I);label(word,0,0,36,P,mono,600,'center',494);
        });
        break;
      }
      case 4:{
        const right=R()>.5;
        const x=right?615:285,y=between(172,290);
        fade(.055,()=>at(452,245,-.07,()=>{
          c.scale(-1,1);
          for(let j=-6;j<7;j++)label((author||title)+'　'+title,j*17,j*47,45,I,book,400,'center',983)
        }));
        for(let k=1;k<3;k++){
          const xx=300*k;box(xx-26,0,60,494,gradient(xx-26,0,xx+34,0,P+'00',I+'12','#ffffff54',P+'00'));
        }
        type(x-220,y-115,440,218,{max:98,weight:500,spread:.32,align:right?'right':'left',face:book});
        const X=right?127:772;
        vertical(X-54,78,108,342,{text:author||system,face:brush,weight:400,max:53,color:red});
        line(X+(right?78:-78),57,X+(right?78:-78),438,red,1.7);
        stamp(x,411,38,main);
        break;
      }
      case 5:{
        frame(25,26,850,442,A,2);frame(34,35,832,424,A);
        for(const x of [55,845])for(const y of [56,438]){
          disc(x,y,27,P);rosette(x,y,8,27,A);
        }
        for(const y of [90,398]){
          for(const dir of [-1,1]){
            line(450+dir*48,y,450+dir*263,y,A,1.4);
            shape(450+dir*268,y,7,A,4,.48);
            for(let i=1;i<6;i++)oval(450+dir*(55+i*12),y-5,7,2,-dir*.7,A);
          }
          shape(450,y,19,A,4,.28);ring(450,y,24,A);
        }
        type(90,132,720,201,{face:book,max:116,color:I,spread:.24,weight:600});
        credit(450,351,620,A,'center',30);
        break;
      }
      // High-contrast type, overprinting and repeated phrases.
      case 6:{
        const a=between(.39,.58)*900,b=between(192,293);
        for(const [j,[x,y,w,h]] of [[0,0,a,b],[a,0,900-a,b],[0,b,a,494-b],[a,b,900-a,494-b]].entries()){
          const bg=[A,I,P,B][j],ink=[TA,P,I,TB][j];
          clip(x,y,w,h,()=>{
            box(x,y,w,h,bg);
            at(x+w/2,y+h/2,pick([-.13,.03,0]),()=>{
              if(j===3&&author)type(-w*.44,-h*.4,w*.88,h*.8,{text:author,face:serif,color:ink,weight:900});
              else type(-w*.46,-h*.43,w*.92,h*.86,{face:heavy,color:ink,weight:900,outline:j===1?2.2:0,condense:.76});
            });
            if(j===2)fade(.32,()=>dots(x,y,w*.63,h,red,9));
          })
        }
        break;
      }
      case 7:{
        const angle=between(-.24,-.08);
        at(450,228,angle,()=>{
          for(let j=-2;j<=2;j++){
            fade(j===0?1:.44,()=>type(-391,j*153-68,782,143,{max:157,color:j===0?I:red,face:gothic,weight:900,outline:j===0?0:2,condense:.7}));
          }
          clip(-465,-37,930,32,()=>{
            box(-465,-41,930,45,A);
            type(-374,-68,782,143,{max:157,face:gothic,color:TA,weight:900,condense:.7});
          });
        });
        box(0,412,900,82,I);
        type(42,424,816,58,{text:author||tag,face:mono,weight:600,spread:.7,color:P,max:52,lines:1});
        break;
      }
      case 8:{
        const tokens=n<=18?u:distribute(u,14),gap=816/tokens.length,phase=R()*TAU;
        const amp=between(37,71);
        const wave=i=>Math.sin(phase+TAU*i/tokens.length);
        for(const j of [-2,-1,0,1,2]){
          for(const [i,ch] of tokens.entries()){
            const x=42+gap*(i+.5),y=234+j*133+amp*wave(i);
            const h=Math.min(148,gap*1.4)*(1+.22*wave(i+.5));
            at(x,y,Math.cos(phase+TAU*i/tokens.length)*.21,()=>{
              label(ch,0,0,h,j===0?I:(j%2?A:B),heavy,900,'center',gap*.98,j?1.9:0);
            });
          }
        }
        if(n>21){
          box(31,152,838,168,P);
          type(52,159,796,154,{face:heavy,weight:900,max:118});
        }
        const a=author||tag;
        at(632,429,-.07,()=>{box(-222,-29,444,58,I);label(a,0,0,33,P,book,600,'center',409)});
        break;
      }
      case 9:{
        const x=between(327,570);
        const write=(col,bg)=>{
          box(0,0,900,494,bg);
          type(43,78,814,294,{face:heavy,weight:900,max:260,color:col,condense:.66});
          type(55,388,790,58,{text:author||tag,face:mono,weight:500,color:col,spread:.58,lines:1});
        };
        write(I,P);
        layer(()=>{
          c.beginPath();c.moveTo(x+107,0);c.lineTo(900,0);c.lineTo(900,494);c.lineTo(x-107,494);c.closePath();c.clip();write(P,I)
        });
        line(x+107,0,x-107,494,A,6);
        break;
      }
      case 10:{
        const count=pick([7,9,11]),size=900/count,high=Math.ceil(494/size);
        let idx=0;
        for(let i=0;i<count;i++)for(let j=0;j<high;j++){
          const g=idx++===Math.floor(high*count*.26)?alt:main;
          label(g,(i+.5)*size,(j+.5)*size,size*.91,g===main?wash:red,gothic,900,'center',size*.98)
        }
        at(450,249,pick([-.14,.10,-.23]),()=>{
          box(-490,-106,980,210,I);
          type(-372,-93,744,143,{color:P,weight:900,face:heavy,spread:.12});
          credit(0,76,706,P,'center',31);
        });
        break;
      }
      case 11:{
        const rows=distribute(u,Math.min(n,n>9?4:3)),h=378/rows.length;
        const drift=between(60,117);
        rows.forEach((s,j)=>{
          const x=57+j*drift;
          for(let k=5;k>=0;k--){
            type(x+3*k,47+j*h+3*k,777-(rows.length-1)*drift,h*.98,{text:s,max:182,face:heavy,weight:900,color:k?(k>2?B:A):I,align:'left',lines:1});
          }
        });
        at(847,247,Math.PI/2,()=>{box(-247,-28,494,56,I);credit(0,0,420,P,'center',31)});
        caption(tag,57,458,657,red);
        break;
      }

      // Atmosphere and light, composed from the lettering itself.
      case 12:{
        const Y=between(229,287);
        box(0,0,900,494,gradient(0,0,0,494,mix(P,B,.27),P,wash,mix(P,I,.3)));
        glow(660,Y-37,231,A,.35);
        const top=(col)=>type(53,Y-190,794,166,{color:col,face:book,spread:.23,weight:600});
        top(I);
        const mirror=document.createElement('canvas');
        mirror.width=900;mirror.height=224;
        const b=mirror.getContext('2d');
        b.drawImage(canvas,0,(Y-221)*canvas.height/494,canvas.width,221*canvas.height/494,0,0,900,221);
        for(let yy=0;yy<218;yy+=4){
          const shift=between(-7,7)*(1+yy*.017)+Math.sin(yy*.15)*6;
          fade(.61*(1-yy/222),()=>c.drawImage(mirror,0,217-yy,900,4,shift,Y+yy,900,4));
        }
        for(let k=0;k<62;k++){
          const x=R()*900,y=Y+R()*(493-Y);
          line(x,y,x+between(7,190),y,P+'b8',between(.55,2));
        }
        line(63,Y,837,Y,muted,1.5);
        credit(450,46,760,I,'center',27);
        break;
      }
      case 13:{
        const a=between(-.18,.08),x=between(320,652);
        glow(x,290,408,B,.52);glow(94,65,291,A,.35);
        at(450,225,a,()=>{
          for(const [col,dx,op] of [[B,-15,.67],[A,13,.8],[I,0,1]]){
            layer(()=>{
              shadow(col,27);fade(op,()=>type(-391+dx,-125,782,270,{face:heavy,weight:800,outline:col===I?2.5:1.6,color:col}))
            })
          }
        });
        for(let y=2;y<494;y+=6)box(0,y,900,1,P+'65');
        const col=Math.abs(luma(P)-luma(A))>95?A:I;
        layer(()=>{shadow(col,13);type(77,387,746,61,{text:author||tag,face:mono,spread:.42,color:col,lines:1})});
        break;
      }
      case 14:{
        const x=between(588,699),y=between(211,272),s=between(121,155);
        stars(0,0,900,494,137,mix(P,I,.62));glow(x,y,s*1.7,B,.86);
        disc(x,y,s+3,A);disc(x-9,y+5,s,P);
        ring(x,y,s+18,I+'69',1);
        mark(main,x,y,s*1.26,I,serif,0,.88,1.6);
        circular(author||tag,x,y,s+46,-Math.PI*.86,Math.PI*.76,38,I,book);
        at(x,y,-.31,()=>oval(0,0,s*1.85,32,0,A+'ad',1.8));
        flare(x-s*.56,y-s*.82,58,I);
        type(59,99,x-s-144,282,{align:'left',face:book,max:136,weight:600,stroke:P});
        if(author)caption(tag,59,432,354,I);
        break;
      }
      case 15:{
        const x=between(572,728);
        glow(x,124,310,A,.25);
        disc(x,139,between(62,101),A);
        for(let i=0;i<5;i++){
          const y=287+i*49;
          hills(y,between(45,104),mix(P,I,.095+.115*i),between(0,5));
        }
        birds(x-165,117,4);
        type(65,46,411,218,{face:brush,weight:500,align:'left',spread:.22});
        vertical(768,190,75,236,{text:author||system,color:I,face:book,max:41,stagger:true});
        stamp(697,394,44,chars(author)[0]||main);
        break;
      }
      case 16:{
        box(0,0,900,494,gradient(16,29,834,480,wash,P,mix(P,B,.39)));
        const sign=R()>.5?1:-1;
        at(450,245,.35*sign,()=>{
          for(let i=-8;i<=8;i++){
            const x=i*97;
            box(x,-558,55,1120,gradient(x,0,x+55,0,I+'00',I+'22',I+'21',I+'00'));
          }
        });
        const x=sign===1?585:308;
        layer(()=>{
          shadow(I+'38',14,22*sign,21);
          type(x-245,60,490,288,{weight:500,face:book,spread:.33});
        });
        at(sign===1?137:767,245,Math.PI*.5*sign,()=>{
          type(-188,-26,376,52,{text:author||tag,lines:1,color:red,face:book,spread:.58,weight:500});
          line(-192,43,192,43,red,2);
        });
        if(author)caption(tag,x,411,454,muted,'center',18);
        break;
      }
      case 17:{
        const word=chars(author||title),pivot=R()>.5?114:203;
        glow(187,254,404,B,.31);frame(24,24,852,446,mix(P,I,.5),1.5);
        for(let k=0;k<3;k++){
          at(pivot+k*76,529,(k-1)*.39-.14,()=>{
            const height=between(340,476);
            line(0,0,0,-height,I,1.7);
            for(let j=1;j<13;j++){
              const y=-height*j/13,sz=(1.1-Math.abs(.46-j/13))*between(34,63);
              for(const d of [-1,1]){
                const g=word[(j+k)%word.length];
                fade(.66,()=>mark(g,d*sz*.61,y-sz*.48,sz,I,book,d*.78,.93,fx===1?1:0));
              }
            }
          });
        }
        box(466,22,380,450,P+'bc');
        vertical(522,53,291,288,{weight:500,face:book,stagger:true,vary:true});
        line(535,370,796,370,I);
        credit(667,411,293,I,'center',29);
        break;
      }
      // Small printed editions, each with a different reading order.
      case 18:{
        box(0,0,900,494,I);
        for(let i=-2;i<28;i++)line(i*52,0,i*52-287,494,mix(P,I,.86),3);
        at(450,245,between(-.064,.035),()=>{
          box(-396,-173,792,346,P);box(-396,-173,792,47,A);
          caption(tag,-366,-148,574,TA,'left',21);
          for(let y=-170;y<175;y+=14)line(219,y,219,y+7,muted,1.7);
          for(const y of [-173,173])disc(219,y,18,I);
          for(const x of [-396,396])for(let y=-163;y<173;y+=19)disc(x,y,5,I);
          type(-368,-91,555,159,{face:heavy,condense:.76});
          line(-363,90,191,90,I,1.6);credit(-360,126,531,I,'left',30);
          at(292,16,Math.PI/2,()=>label(author||title,0,0,43,red,book,800,'center',244));
          for(let y=-99;y<142;y+=6)box(332,y,32,between(1,5),I);
        });
        break;
      }
      case 19:{
        mist();frame(24,25,852,444,mix(P,I,.42),1.2);
        const dx=between(-10,44);
        line(532+dx,58,532+dx,435,mix(P,I,.43));
        at(757,123,between(.04,.15),()=>{
          box(-63,-74,126,148,A);
          for(let i=-65;i<=65;i+=13)for(const d of [-1,1])disc(d*63,i,4,P);
          for(let i=-55;i<=55;i+=11)for(const d of [-1,1])disc(i,74*d,3.8,P);
          frame(-53,-64,106,128,TA,1.4);label(main,0,0,89,TA,brush,500,'center',93);
        });
        for(let i=0;i<4;i++)line(574+dx,265+42*i,826,265+42*i,muted);
        type(58,91,435+dx,262,{align:'left',weight:500,face:brush,spread:.13});
        credit(581+dx,241,240-dx,red,'left',31);
        if(author)caption(tag,65,420,426,muted);
        at(690,149,-.27,()=>{
          ring(0,0,53,red,2);ring(0,0,48,red);
          caption(system,0,0,84,red,'center',16);
          for(let i=-1;i<=1;i++)line(-113,i*9,-30,i*9,red,1.3)
        });
        break;
      }
      case 20:{
        const offset=between(-47,60);
        box(0,0,900,494,'#131417');
        for(let x=4;x<900;x+=35)for(let y of [22,373])box(x,y,20,17,'#ede6d9');
        for(let j=-1;j<=1;j++){
          const x=171+j*575+offset;
          clip(x,56,556,296,()=>{
            box(x,56,556,296,gradient(x,56,x+556,352,mix(P,B,.53),P,mix(P,A,.48)));
            glow(x+111,118,190,B,.68);
            if(j)mark(j===1?alt:main,x+(j===1?83:446),184,334,I,book,0,.72,1.6);
            else type(x+28,83,500,247,{face:book,weight:600,spread:.19,color:I});
            for(let i=0;i<9;i++)box(x+R()*556,56,R()*1.7,296,I+'25');
          });
        }
        label(author||tag,450,444,34,'#f6e8bb',mono,500,'center',765);
        break;
      }
      case 21:{
        box(0,0,900,494,mix(P,I,.18));
        for(let i=-1;i<12;i++){
          label((title+'　'+(author||system)+'　').repeat(3),430+i%2*42,48*i,41,mix(P,I,.29),serif,400,'center',1127);
        }
        const tiles=n<=10?u:distribute(u,9),w=Math.min(186,758/tiles.length);
        tiles.forEach((s,i)=>{
          const h=between(155,234),col=pick([I,A,P,B]);
          at(450+(i-(tiles.length-1)/2)*w,between(174,252),between(-.145,.145),()=>{
            layer(()=>{shadow('#160f1638',7,3,5);paperEdge(-w*.545,-h/2,w*1.09,h,col,4)});
            type(-w*.47,-h*.43,w*.94,h*.86,{text:s.trim()||' ',color:on(col),face:pick([brush,gothic,serif]),condense:.63,weight:900});
          })
        });
        at(436,399,between(-.038,.02),()=>{
          paperEdge(-271,-35,542,70,P);label(author||tag,0,0,36,I,mono,600,'center',490);
          for(const d of [-1,1])at(268*d,0,-d*.38,()=>box(-34,-23,68,46,B+'a4'));
        });break;
      }
      case 22:{
        const x=between(652,705),y=242;
        box(0,0,900,494,B);
        disc(x,y,277,'#17171b');
        for(let r=117;r<278;r+=5)ring(x,y,r,'#eeeeff22',1.2);
        for(const a of [.3,3.44])for(let j=-16;j<=16;j++)
          ring(x,y,180+j*5,'#ffffff12',4,a-.21,a+.21);
        disc(x,y,111,A);disc(x,y,9,B);
        circular(author||tag,x,y,85,-2.94,2.94,32,TA,book);
        mark(alt,x,y-35,40,TA,book);
        layer(()=>{shadow('#0d111766',16,9,3);box(-3,0,515,494,P)});
        box(24,0,9,494,I);
        type(69,51,402,294,{face:heavy,align:'left',weight:900,condense:.73});
        credit(70,426,406,I,'left',32);
        line(69,377,459,377,I,3);break;
      }
      case 23:{
        mist();
        for(let y=51;y<494;y+=46)line(0,y,900,y,faint,1.4);
        line(137,0,137,494,A+'80',2);line(144,0,144,494,A+'58');
        for(let j=0;j<6;j++){disc(40,j*83+39,11,mix(P,I,.53));disc(41,j*83+41,9,mix(P,I,.84))}
        at(495,224,between(-.052,-.016),()=>{
          box(-311,30,between(360,615),59,B+'75');
          type(-303,-134,619,248,{align:'left',face:brush,weight:500,spread:.17});
        });
        at(621,397,-.096,()=>{
          label(author||tag,0,0,42,red,brush,500,'center',377);
          oval(0,1,216,48,.028,red,2);oval(-3,1,219,52,-.034,red,1.2);
        });
        break;
      }

      // Kinetic and spatial arrangements.
      case 24:{
        const x=between(262,373),y=247,arc=title+'   ×   '+(author||tag)+'   ';
        ring(x,y,213,I,2);ring(x,y,140,I);
        circular(arc,x,y,175,-Math.PI*.69,Math.PI*1.31,62,I,book);
        disc(x,y,133,A);mark(main,x,y,176,TA,heavy,between(-.19,.13),1);
        vertical(x+243,44,820-x-243,404,{face:heavy,weight:900,vary:true});
        if(author)at(856,246,Math.PI/2,()=>caption(author,0,0,361,I,'center',23));
        break;
      }
      case 25:{
        const cols=n<=8&&n>2?u:distribute(u,Math.min(6,n)),w=900/cols.length;
        cols.forEach((s,i)=>{
          const col=[A,P,B,I][i%4],x=i*w;
          box(x,0,w+.8,396,col);
          const Y=between(36,125),hh=between(232,261);
          at(x+w/2,Y+hh/2,0,()=>{
            if(chars(s).length>1)vertical(-w*.44,-hh*.5,w*.88,hh,{text:s,face:heavy,color:on(col),weight:900});
            else{
              const ratio=hh/Math.min(215,w*.92);
              c.scale(1,ratio);label(s,0,0,Math.min(215,w*.92),on(col),gothic,900,'center',w*.9)
            }
          })
        });
        box(0,396,900,98,I);
        type(51,412,798,65,{text:author||tag,face:book,spread:.4,color:P,lines:1});
        break;
      }
      case 26:{
        const w=between(236,333),left=R()>.5;
        const x=left?0:900-w;
        box(x,0,w,494,I);
        vertical(x+34,66,w-68,366,{text:author||system,color:P,face:book,weight:400,stagger:true,vary:true});
        const X=left?w+41:41,W=818-w;
        type(X,42,W,278,{face:heavy,weight:900,align:'left',condense:.78,leading:1.04});
        line(X,352,X+W,352,I,2);
        for(let i=0;i<5;i++)box(X+i*12,385,6,66,red);
        type(X+79,379,W-79,81,{text:tag,max:46,face:mono,weight:500,align:'right',lines:1});
        break;
      }
      case 27:{
        mist();
        const pieces=n<=12?u:distribute(u,Math.min(n,11)),w=752/pieces.length;
        const drift=pick([1,-1]);
        pieces.forEach((ch,i)=>{
          const ratio=pieces.length>1?i/(pieces.length-1):.5;
          const x=450+(i-(pieces.length-1)/2)*w;
          const y=222+drift*(ratio-.5)*207+between(-32,32);
          const size=Math.min(w*1.07,172)*(weak.test(ch)?.58:between(.81,1));
          at(x,y,between(-.23,.18),()=>{
            if(chars(ch).length>1)vertical(-w*.44,-79,w*.88,158,{text:ch,face:brush,vary:true});
            else label(ch,0,0,size,i%4===2?red:I,brush,600,'center',size);
          });
        });
        at(450,243,drift*.276,()=>{
          line(-376,77,376,77,muted,1.2);
          label(author||tag,0,115,31,I,book,400,'center',501);
        });break;
      }
      case 28:{
        const phrase=(author||tag)+'　';
        const a=R()>.5?1:-1;
        for(let j=0;j<10;j++){
          const radius=425-j*24;
          fade(.17+.062*j,()=>{
            circular(phrase.repeat(Math.max(1,Math.floor(radius*.12/phrase.length))),450,422,radius,Math.PI+.035,TAU-.035,22,j%2?I:A,serif);
          });
          line(450-radius,422,450-radius,494,A+'75',1.5);line(450+radius,422,450+radius,494,A+'75',1.5);
        }
        shape(450,255,21,A,4,.25,a*.1);
        type(261,288,378,162,{face:book,color:I,max:91,weight:500,spread:.22});
        break;
      }
      case 29:{
        const side=R()>.5,xx=side?240:660;
        const x=side?450:58,w=389;
        // A clipped page of the byline makes the oversized letter.
        const mask=document.createElement('canvas');mask.width=480;mask.height=494;
        const ctx=mask.getContext('2d');
        ctx.fillStyle=I;ctx.font=font(476,heavy,900);ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(main,240,267,471);
        ctx.globalCompositeOperation='source-in';ctx.font=font(18,mono,700);
        const phrase=(author||title)+' · ';
        const repeated=phrase.repeat(Math.max(1,Math.ceil(82/phrase.length)));
        for(let j=0;j<29;j++)ctx.fillText(repeated,218+j%3*23,10+j*18);
        c.drawImage(mask,xx-240,0);
        fade(.22,()=>dots(xx-220,40,418,410,red,16));
        type(x,65,w,281,{face:book,weight:800,align:side?'right':'left'});
        box(x,367,w,5,red);credit(x+w/2,414,w,I,'center',36);
        break;
      }
      // Type specimens. A second text (often the author) makes the texture.
      case 30:{
        const m=author||title;
        for(const sign of [-1,1])for(let k=0;k<7;k++){
          const angle=sign*(.61+.124*k);
          const w=164+k*8;
          at(450,239,angle,()=>{
            fade(.18+.11*k,()=>label(m,sign*w,0,34,I,book,600,'center',278));
          });
          at(450,247,sign*(2.11+.109*k),()=>{
            fade(.15+.11*k,()=>label(m,sign*(167-k*5),0,28,red,book,500,'center',194));
          });
        }
        box(346,20,208,454,P+'ee');
        vertical(355,43,190,407,{vary:true,face:brush,color:I,max:127});
        line(340,64,340,430,red);line(560,64,560,430,red);
        credit(156,409,266,I,'center',28);
        break;
      }
      case 31:{
        const t=author||tag;
        const x=between(210,306),y=490;
        for(let j=0;j<15;j++){
          const a=-1.01+j*.139;
          at(x,y,a,()=>{
            const h=between(306,420);
            at(0,-h/2-31,-Math.PI/2,()=>label(t,0,0,29,j%4===0?red:I,book,500,'center',h));
          })
        }
        disc(x,y,110,P);ring(x,y,110,red,1.6);
        vertical(590,51,234,376,{stagger:true,vary:true,face:brush,weight:500});
        stamp(527,72,48,main);break;
      }
      case 32:{
        const letters=chars(author||title);
        glow(741,422,484,B,.5);glow(205,124,239,A,.25);
        for(let i=0;i<32;i++){
          const count=Math.floor(between(3,15)),Y=between(-210,154),x=i*29+6;
          fade(between(.16,.47),()=>{
            for(let j=0;j<count;j++)label(letters[j%letters.length],x,Y+32*j,25,j===count-1?I:(i%2?A:B),mono,400,'center',25)
          })
        }
        at(428,245,-.055,()=>{
          box(-483,-102,990,210,P+'e3');
          type(-365,-91,730,182,{face:heavy,color:I,offset:B,weight:900,spread:.14});
        });
        label(author||tag,447,419,34,I,mono,600,'center',711);
        break;
      }
      case 33:{
        for(let j=0;j<5;j++)glow(between(0,900),between(5,489),between(156,330),j%2?A:B,.45);
        const word=author||tag;
        const angle=between(-.25,.06);
        at(439,232,angle,()=>{
          for(let i=0;i<5;i++){
            fade(.13+i*.115,()=>label(word,-16+i*4,-183+i*23,42,I,book,400,'center',710));
          }
          type(-375,-86,750,213,{face:book,weight:500,spread:.26,color:I});
        });
        credit(453,428,773,I,'center',30);break;
      }
      case 34:{
        const x=between(370,524);
        grid(0,0,900,494,38,38,mix(P,I,.08));
        const s=author||system;
        mark(main,x,222,between(408,568),I,heavy,.01,.085);
        caption(tag,55,59,682,muted);
        line(55,88,846,88,I,1.6);
        for(let j=0;j<4;j++)box(55,118+j*24,between(124,340),13,muted);
        at(646,151,between(-.135,-.045),()=>{
          frame(-188,-43,376,86,red,3.2);frame(-182,-37,364,74,red);
          label(s,0,0,48,red,brush,700,'center',346);
        });
        type(56,228,787,174,{face:heavy,align:'left',weight:900});
        line(56,426,848,426,I,3);line(56,434,848,434,I);
        break;
      }
      case 35:{
        const x=between(229,272),text=chars(author||title),k=pick([8,10,12]);
        const y=249;
        glow(x,y,241,B,.31);
        for(let j=0;j<k;j++)at(x,y,j*TAU/k,()=>{
          label(text[j%text.length],0,-135,78,A,serif,600,'center',64);
          label(main,0,-83,36,I,brush,500,'center',36);
          label(alt,0,-194,30,I,serif,500,'center',29);
        });
        for(const r of [53,57,175,217,223])ring(x,y,r,A,1.2);
        rosette(x,y,k,45,A);
        const X=x+251,W=846-X;
        type(X,86,W,251,{face:book,weight:500,spread:.15});
        line(X,363,X+W,363,A,1.5);credit(X+W/2,403,W,A,'center',28);
        break;
      }
      }
      // Texture is drawn in logical cover coordinates for a consistent crop.
      fade(themes[L]==='pop'?.36:.56,()=>box(0,0,900,494,c.createPattern(grainTile(),'repeat')));
      if(themes[L]==='paper'||fx===0){
        fade(.085,()=>{
          for(let i=0;i<195;i++){
            const x=F()*900,y=F()*494;
            line(x,y,x+F()*13,y+F()*3-1.5,i%2?I:P,.4+F()*.7);
          }
        });
      }
    }finally{c.restore()}
  }
// Layout, palette, ground, type voice and title effect are independent axes,
// each drawn from its own sub-seed. Ink contrast is enforced; no grain.
  const V2=2*BASE,V2COUNT=14,V2END=V2+2**38;
  const encode2=(layout,pal,comp)=>V2+layout+64*(pal+65536*comp);
  const unpack2=id=>{const n=id-V2;return {layout:n%64,pal:Math.floor(n/64)%65536,comp:Math.floor(n/4194304)}};
  const isV2=id=>Number.isSafeInteger(id)&&id>=V2&&id<V2END&&unpack2(id).layout<V2COUNT;
  const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};
  const lum=h=>{const [r,g,b]=rgb(h).map(lin);return .2126*r+.7152*g+.0722*b};
  const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
  function oklch(L,C,H){
    for(let k=0;k<30;k++){
      const h=H*Math.PI/180,a=C*Math.cos(h),b=C*Math.sin(h);
      const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
      const out=[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,
        -.0041960863*l-.7034186147*m+1.707614701*s];
      if(out.every(v=>v>=-.002&&v<=1.002)||C<.004)
        return '#'+out.map(v=>{v=Math.min(1,Math.max(0,v));v=v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055;
          return Math.round(v*255).toString(16).padStart(2,'0')}).join('');
      C*=.86;
    }
    return '#808080';
  }
  // Move a colour toward black or white (never the ground) until it reads.
  function readable(col,ground,target){
    const to=lum(ground)>.2?'#000000':'#ffffff';
    for(let k=0;k<20&&contrast(col,ground)<target;k++)col=mix(col,to,.09);
    return col;
  }
  // Curated quiet grounds: ground, ink, accent, second.
  const curated=[
    'f6f3ec 22242b b8432f 7d8a99','faf7f2 2a2320 9c2f3f c9a27e','f3f5f4 1d2b2a 2f7d6d d4876a',
    'f5f2f8 2a2338 6c4fa3 d58aa0','fbf8f1 262626 2f5d9b e0a458','f2efe8 1f2f3a 3c6e8f c0624b',
    'f7f1ec 3a2626 b5523b 8aa39b','eef2f6 18222e 3b5bdb f08c6c','fcfaf6 202020 d23c3c 9e9e9e',
    'f1ede4 2e2a24 8a5a2b 4f7a8a','f4f0f5 241f2c a8326e 5a7bb5','ffffff 1a1a1a 1a1a1a b0b0b0',
    'e8eef0 1b2a33 c2563a 5f8296','efe6dc 33251e a8432b 6f8a7a','e6ebe3 1f2b22 3f7a52 c98a4b',
    'ece6f2 26213a 6d55b0 d38b8b','f2e4e1 3a1f26 b03a4e 6c8fa3','e9ecef 21252b 4a5568 c05b4d',
    '141b2d ecebf3 e9a96b 7f93c9','1b1726 f1ecf7 d89ad1 7ccbd0','101e24 e8f2f0 7fd1c1 e6a27a',
    '211520 f6e9ee f08ca0 a7a0e0','15202f f3efe6 e7c27d 8fb3d9','1d1a22 efe9e1 e2725b 8da7a0',
    '0f1a2a e6eefc 8fb6ff f2a7c3','161616 f2f0ea f2f0ea 8a8a8a'
  ].map(s=>s.split(' ').map(c=>'#'+c));
  function palette2(seed){
    const r=random(hash('pal2/'+seed));
    let g,i,a,b;
    if(r()<.38)[g,i,a,b]=curated[Math.floor(r()*curated.length)];
    else{
      const offs=[0,28,-32,180,150,210,120,240,180,0],off=offs[Math.floor(r()*offs.length)];
      const mode=r(),dark=mode>=.74;
      const h0=dark?[215,238,262,285,305,330,350,8,190][Math.floor(r()*9)]:r()*360;
      let ha=(h0+off+720)%360;
      if(ha>68&&ha<122)ha=r()<.5?28:252; // no mustard or olive accents
      const hb=(ha+(r()<.5?-26:26)+360)%360;
      if(mode<.5){
        g=oklch(.955+r()*.03,r()*.016,h0);i=oklch(.23+r()*.06,.02+r()*.03,h0);
        a=oklch(.5+r()*.1,.11+r()*.07,ha);b=oklch(.66+r()*.08,.05+r()*.05,hb);
      }else if(!dark){
        g=oklch(.885+r()*.045,.022+r()*.026,h0);i=oklch(.21+r()*.05,.03+r()*.03,h0);
        a=oklch(.47+r()*.1,.12+r()*.06,ha);b=oklch(.62+r()*.08,.05+r()*.05,hb);
      }else{
        g=oklch(.17+r()*.06,.02+r()*.035,h0);i=oklch(.93+r()*.035,.01+r()*.02,h0);
        a=oklch(.73+r()*.08,.09+r()*.06,ha);b=oklch(.6+r()*.1,.05+r()*.04,hb);
      }
    }
    return [g,readable(i,g,6.2),readable(a,g,3),readable(b,g,2.2)];
  }
  const voices=[
    ['"Noto Serif CJK SC","Source Han Serif SC","Songti SC",STSong,SimSun,serif',700,400],
    ['"Noto Serif CJK SC","Source Han Serif SC","Songti SC",STSong,SimSun,serif',900,500],
    ['"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif',800,400],
    ['"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif',300,400],
    ['"Kaiti SC",STKaiti,KaiTi,"Noto Serif CJK SC",serif',600,400]
  ];
  const sansMeta='"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
  // Each layout only says where type stands. ok() filters by title length.
  const layouts2=[
    {w:1.2},{w:1.2},{w:1},{w:1,ok:n=>n<=30},{w:.9,ok:n=>n<=18},{w:.9},{w:.9},
    {w:1,ok:n=>n>=4},{w:1},{w:.8},{w:.9},{w:.8},{w:.9},{w:.7,ok:n=>n<=16}
  ];
  const grounds=[['flat',30],['blobs',22],['fade',14],['corner',13],['horizon',9],['duo',8],['fiber',4]];
  const effects=[['none',44],['shade',12],['ghost',14],['key',14],['bar',12],['glow',8]];
  function weighted(list,r){
    const total=list.reduce((s,x)=>s+x[1],0);let v=r()*total;
    for(const x of list){v-=x[1];if(v<0)return x[0]}
    return list[0][0];
  }
  function auto2(r){
    const t=chars(clean(r.title)||'未命名模组').length,rng=random(hash('auto2/'+(r.id||r.title)));
    const ok=layouts2.map((l,i)=>[i,(!l.ok||l.ok(t))?l.w:0]);
    return encode2(weighted(ok,rng),Math.floor(rng()*65536),Math.floor(rng()*65536));
  }
  function paint2(canvas,record,ti,id){
    const {pal,comp}=unpack2(id);
    let L=unpack2(id).layout;
    const [P,I,A,S]=palette2(pal);
    const dark=lum(P)<.2,R=random(hash('comp2/'+comp+'/'+L));
    const c=canvas.getContext('2d'),k=canvas.width/900;
    const title=clean(record.title)||'未命名模组',u=chars(title),n=u.length;
    // Latin titles do not stack well in columns; use a horizontal twin.
    const latinTitle=/[A-Za-z0-9]{3,}/.test(title)||(title.match(/[A-Za-z]/g)||[]).length>n*.4;
    if(latinTitle&&(L===3||L===4))L=L===3?12:1;
    const marks=u.filter(s=>/[\p{L}\p{N}]/u.test(s)&&!weak.test(s));
    const han=marks.filter(s=>/\p{Script=Han}/u.test(s));
    const main=han.length?han[Math.floor(R()*han.length)]:marks[0]||u[0];
    const author=clean(record.creator||record.shop);
    const tag=[clean(record.system)||'TRPG',clean(record.players),record.booth?'#'+record.booth:''].filter(Boolean).join('  ·  ');
    const heading=typeof fontCSS==='function'&&Number.isInteger(ti)&&ti>1?fontCSS(ti):null;
    let [face,weight,metaWeight]=heading&&R()<.45?[heading,700,400]:voices[Math.floor(R()*voices.length)];
    const metaFace=R()<.7?face:sansMeta;
    const ground=weighted(grounds,R);
    let fx=weighted(effects,R);
    if(fx==='glow'&&!dark)fx='shade';
    if(fx==='ghost'&&L===5)fx='none';
    const M=readable(mix(I,P,.38),P,3.6),shadeCol=mix(P,A,.5);
    const titleCol=R()<.22&&contrast(A,P)>=4.5?A:I;
    const pick=a=>a[Math.floor(R()*a.length)],between=(lo,hi)=>lo+(hi-lo)*R();
    const mx=58,my=46,W=900,H=494;
    c.save();c.scale(k,canvas.height/494);
    function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
    function radial(x,y,r,col,alpha){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,col);g.addColorStop(1,col+'00');
      c.save();c.globalAlpha=alpha;box(x-r,y-r,2*r,2*r,g);c.restore();
    }
    function linear(x,y,X,Y,a,b){const g=c.createLinearGradient(x,y,X,Y);g.addColorStop(0,a);g.addColorStop(1,b);return g}
    function glyph(ch,cx,cy,size,o,sx=1){
      c.font=(o.weight||weight)+' '+size+'px '+(o.face||face);c.textAlign='center';c.textBaseline='middle';
      const turn=o.vertical&&/^[ー…—―~〜「」『』（）〈〉《》【】［］()\-]$/.test(ch);
      const one=(color,dx,dy)=>{
        c.save();c.translate(cx+dx,cy+dy);if(turn)c.rotate(Math.PI/2);if(sx!==1)c.scale(sx,1);
        c.fillStyle=color;c.fillText(ch,0,size*.04);c.restore();
      };
      const effect=o.fx?fx:'none',col=o.color||I;
      if(effect==='shade')one(shadeCol,size*.05,size*.05);
      if(effect==='glow'){c.save();c.shadowColor=A;c.shadowBlur=size*.45*k;one(col,0,0);c.restore()}
      one(effect==='key'&&ch===main?A:col,0,0);
    }
    function measure(s,size,o){
      c.font=(o.weight||weight)+' '+size+'px '+(o.face||face);
      const g=chars(s),ws=g.map(ch=>c.measureText(ch).width),sp=(o.sp||0)*size;
      return {g,ws,width:ws.reduce((p,q)=>p+q,0)+sp*Math.max(0,g.length-1),sp};
    }
    function put(s,x,w,cy,size,o={}){
      const {g,ws,width,sp}=measure(s,size,o),sx=width>w?w/width:1;
      const align=o.align||'left';
      let xx=align==='left'?x:align==='center'?x+(w-width*sx)/2:x+w-width*sx;
      g.forEach((ch,j)=>{glyph(ch,xx+ws[j]*sx/2,cy,size,o,sx);xx+=(ws[j]+sp)*sx});
      return width*sx;
    }
    // Break where a reader would pause: after closing brackets, punctuation,
    // spaces, or a particle followed by kanji/katakana. Other cuts are penalised.
    function breaks(a){
      const good=new Set();
      for(let i=1;i<a.length;i++){
        const p=a[i-1],q=a[i];
        if(/^[】」』）)、。！？!?～〜・:：\s]$/u.test(p)&&!/^[】」』）)、。！？!?]$/u.test(q))good.add(i);
        else if(/^\s$/u.test(q))good.add(i);
        else if(/^[のをにでがはへともや]$/u.test(p)&&/^[\p{Script=Han}\p{Script=Katakana}「『【（(]$/u.test(q))good.add(i);
        else if(/^[【「『（(]$/u.test(q))good.add(i);
        else if(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(p)&&/^[A-Za-z0-9]$/.test(q)||/^[A-Za-z0-9]$/.test(p)&&/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(q))good.add(i);
      }
      return good;
    }
    function fit(text,w,h,o={}){
      const a=chars(text),lead=o.lead||1.18,good=breaks(a);
      let best=null;
      const most=Math.min(a.length,o.lines||5),least=Math.min(most,o.min||1);
      const latin=/[A-Za-z]/.test(text)&&!/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text);
      function consider(lines,bonus){
        lines=lines.map(s=>s.trim()).filter(Boolean);
        if(!lines.length||lines.length>most||lines.length<least)return;
        const ws=lines.map(l=>measure(l,100,o).width/100);
        const size=Math.min(o.max||210,h/(1+(lines.length-1)*lead),w/Math.max(...ws));
        const score=size*bonus*(1-.16*(1-Math.min(...ws)/Math.max(...ws)))*(lines.length>1?.97:1);
        if(!best||score>best.score)best={lines,size,score};
      }
      for(let m=least;m<=most;m++){
        const lines=distribute(a,m);if(!lines.length)continue;
        // Count cuts that fall inside a word or phrase.
        let at=0,bad=0;
        for(const l of lines.slice(0,-1)){at+=chars(l).length;while(at<a.length&&/^\s$/u.test(a[at]))at++;if(!good.has(at))bad++}
        consider(lines,latin&&bad?.4:.76**bad);
      }
      const spots=[...good].filter(i=>i>0&&i<a.length);
      if(spots.length&&spots.length<=14){
        const pickCuts=(from,left,cuts)=>{
          if(!left){
            const bounds=[0,...cuts,a.length];
            consider(bounds.slice(0,-1).map((s,i)=>a.slice(s,bounds[i+1]).join('')),1.04);
            return;
          }
          for(let i=from;i<spots.length;i++)pickCuts(i+1,left-1,[...cuts,spots[i]]);
        };
        for(let m=Math.max(1,least-1);m<most;m++)pickCuts(0,m,[]);
      }
      return best;
    }
    function block(text,x,y,w,h,o={}){
      const t=fit(text,w,h,o);if(!t)return {top:y,bottom:y,size:0};
      const lead=o.lead||1.18,total=t.size*(1+(t.lines.length-1)*lead);
      const top=y+(h-total)*(o.valign??.5);
      t.lines.forEach((s,i)=>put(s,x,w,top+t.size/2+i*t.size*lead,t.size,o));
      return {top,bottom:top+total,size:t.size,lines:t.lines};
    }
    function headline(x,y,w,h,o={}){
      const r=block(title,x,y,w,h,{fx:true,color:titleCol,...o});
      if(fx==='bar'){
        const bx=(o.align||'left')==='left'?x:(o.align==='center'?x+w/2-32:x+w-64);
        box(bx,Math.min(H-my+6,r.bottom+r.size*.28),64,6,A);
      }
      return r;
    }
    function vertical(text,x,y,w,h,o={}){
      const a=chars(text),gap=o.gap??.32;
      let best=null;
      for(let m=1;m<=Math.min(a.length,o.cols||5);m++){
        const cols=distribute(a,m).map(chars),longest=Math.max(...cols.map(q=>q.length));
        const size=Math.min(o.max||190,h/(longest*1.05),w/(m+(m-1)*gap));
        if(!best||size>best.size*1.05)best={cols,size};
      }
      if(!best)return null;
      const {cols,size}=best,pitch=size*(1+gap),total=size+pitch*(cols.length-1);
      const right=x+w-(w-total)*(o.halign??.5);
      cols.forEach((col,i)=>{
        const cx=right-size/2-i*pitch,colH=col.length*size*1.05;
        const top=y+(h-colH)*(o.valign??0);
        col.forEach((ch,j)=>glyph(ch,cx,top+size*1.05*(j+.5),size,{...o,vertical:true}));
      });
      return {size,left:right-total,right};
    }
    function meta(s,x,w,cy,o={}){
      if(!s)return;
      let size=o.size||20;
      const m=measure(s,size,{face:metaFace,weight:metaWeight,sp:o.sp??.06});
      if(m.width>w)size=Math.max(14,size*w/m.width);
      put(s,x,w,cy,size,{face:metaFace,weight:o.weight||metaWeight,color:o.color||M,align:o.align||'left',sp:o.sp??.06});
    }
    try{
      box(0,0,W,H,P);
      if(ground==='blobs'){
        const cols=[A,S,A];
        for(let j=0;j<2+Math.floor(R()*2);j++)radial(between(0,W),between(0,H),between(220,430),mix(P,cols[j],.55),dark?.32:.22);
      }else if(ground==='fade')box(0,0,W,H,linear(0,0,R()<.5?W:0,H,P,mix(P,S,dark?.2:.16)));
      else if(ground==='corner'){const x=pick([0,W]),y=pick([0,H]);radial(x,y,between(520,760),mix(P,A,.5),dark?.3:.26)}
      else if(ground==='horizon')box(0,H*.6,W,H*.4,linear(0,H*.6,0,H,P,mix(P,A,dark?.2:.14)));
      else if(ground==='duo'){const left=R()<.5,w=between(.32,.48)*W;box(left?0:W-w,0,w,H,mix(P,S,dark?.14:.12))}
      else if(ground==='fiber'){
        c.save();c.globalAlpha=.06;c.strokeStyle=I;c.lineWidth=.6;
        for(let j=0;j<120;j++){const x=R()*W,y=R()*H;c.beginPath();c.moveTo(x,y);c.lineTo(x+between(4,16),y+between(-2,2));c.stroke()}
        c.restore();
      }
      if(fx==='ghost'){
        c.save();c.globalAlpha=dark?.09:.07;
        glyph(main,between(.2,.8)*W,between(.3,.7)*H,between(480,620),{color:I,weight:900});
        c.restore();
      }
      const left=R()<.5;
      switch(L){
      case 0:{ // flush-left block, credits at the edges
        meta(tag,mx,520,my+8);
        headline(mx,my+40,W*.74,H-2*my-120,{lines:4,valign:.6});
        meta(author,mx,600,H-my-6,{size:24,color:I});
        break;
      }
      case 1:{ // centred, quiet
        meta(tag,mx,W-2*mx,my+10,{align:'center',sp:.18,size:18});
        const r=headline(mx+50,108,W-2*mx-100,230,{align:'center',lines:4});
        if(fx!=='bar')box(W/2-28,Math.min(H-my-56,r.bottom+28),56,2,A);
        meta(author,mx,W-2*mx,H-my-14,{align:'center',size:24,color:I});
        break;
      }
      case 2:{ // title anchored to the foot
        meta(tag,mx,450,my+8);
        meta(author,W/2,W/2-mx,my+8,{align:'right',size:22,color:I});
        headline(mx,my+60,W-2*mx,H-2*my-70,{lines:3,valign:1,lead:1.08});
        break;
      }
      case 3:{ // vertical title on one side
        const x=left?mx:W*.42,w=W*.58-mx;
        vertical(title,x,my,w,H-2*my,{fx:true,color:titleCol,halign:left?1:0,cols:5});
        const tx=left?W*.6:mx;
        meta(author,tx,W*.4-mx,H-my-40,{size:24,color:I,align:left?'right':'left'});
        meta(tag,tx,W*.4-mx,H-my-6,{align:left?'right':'left'});
        break;
      }
      case 4:{ // vertical title centred
        vertical(title,W/2-260,my,520,H-2*my-10,{fx:true,color:titleCol,valign:.5,cols:4});
        meta(tag,mx,300,H-my-6);
        meta(author,W/2,W/2-mx,H-my-6,{align:'right',size:22,color:I});
        break;
      }
      case 5:{ // one giant character beside the title
        const gx=left?W*.27:W*.73,tint=dark?mix(P,A,.42):mix(P,A,.3);
        glyph(main,gx,H/2+10,between(400,470),{color:tint,weight:900});
        const x=left?W*.5:mx,w=W*.5-mx;
        const r=headline(x,my+30,w,H-2*my-130,{lines:4,valign:.62,align:left?'left':'right'});
        meta(author,x,w,Math.min(H-my-34,r.bottom+42),{align:left?'left':'right',size:24,color:I});
        meta(tag,x,w,H-my-4,{align:left?'left':'right'});
        break;
      }
      case 6:{ // solid side panel
        const w=between(.3,.38)*W,x=left?0:W-w,panel=contrast(A,P)>=3&&R()<.5?A:I;
        const on2=contrast(P,panel)>contrast(I,panel)?P:I;
        box(x,0,w,H,panel);
        if(author)vertical(author,x+28,my,w-56,H-2*my,{color:on2,weight:metaWeight+100,face:metaFace,max:48,cols:2,halign:.5});
        const tx=left?w+mx*.8:mx,tw=W-w-mx*1.8;
        headline(tx,my+20,tw,H-2*my-80,{lines:4,valign:.55});
        meta(tag,tx,tw,H-my-6);
        break;
      }
      case 7:{ // stacked rows, each row stretched to the measure
        const w=W-2*mx,rows=(fit(title,w,H*3,{lines:n<=6?2:n<=14?3:4,min:2})||{lines:[title]}).lines;
        const sizes=rows.map(s=>Math.min(170,w/(measure(s,100,{}).width/100)));
        const room=H-2*my-60,lead=1.06,sum=sizes.reduce((a,b)=>a+b*lead,0),f=Math.min(1,room/sum);
        let y=my+(room-sum*f)/2;
        rows.forEach((s,i)=>{const sz=sizes[i]*f;put(s,mx,w,y+sz/2,sz,{fx:true,color:titleCol});y+=sz*lead});
        meta(author,mx,w/2,H-my-6,{size:22,color:I});
        meta(tag,W/2,w/2,H-my-6,{align:'right'});
        break;
      }
      case 8:{ // three sizes, title on top
        const r=headline(mx,my,W-2*mx,H*.52,{lines:3,valign:0,lead:1.08});
        meta(author,mx,W-2*mx,Math.max(r.bottom+48,H*.66),{size:38,color:I,weight:metaWeight});
        meta(tag,mx,W-2*mx,H-my-6);
        break;
      }
      case 9:{ // hairline frame with corner credits
        c.strokeStyle=mix(I,P,.55);c.lineWidth=1.2;c.strokeRect(26,26,W-52,H-52);
        meta(tag,mx,W/2,my+14);
        headline(mx+30,my+50,W-2*mx-60,H-2*my-120,{align:'center',lines:4});
        meta(author,W/2,W/2-mx,H-my-14,{align:'right',size:22,color:I});
        break;
      }
      case 10:{ // a band across the cover
        const bh=between(.4,.5)*H,by=(H-bh)/2+between(-20,20),band=contrast(A,P)>=3?A:I;
        const ink=contrast(P,band)>=contrast(I,band)?P:I;
        box(0,by,W,bh,band);
        block(title,mx,by+bh*.1,W-2*mx,bh*.8,{fx:fx==='key'||fx==='ghost'?false:true,color:ink,lines:3,align:pick(['left','center'])});
        meta(tag,mx,W-2*mx,by/2+4);
        meta(author,mx,W-2*mx,by+bh+(H-by-bh)/2,{size:24,color:I,align:'right'});
        break;
      }
      case 11:{ // small title in a corner, lots of air
        const top=R()<.6;
        headline(mx,top?my:H*.45,W*.5,H*.42,{lines:4,valign:top?0:1,max:96});
        meta(author,W/2,W/2-mx,top?H-my-36:my+10,{align:'right',size:24,color:I});
        meta(tag,W/2,W/2-mx,top?H-my-4:my+42,{align:'right'});
        break;
      }
      case 12:{ // two columns divided by a rule
        const x=left?W*.64:W*.36;
        box(x,my,1.5,H-2*my,mix(I,P,.5));
        const tx=left?mx:x+40,tw=left?x-mx-40:W-x-40-mx;
        headline(tx,my,tw,H-2*my,{lines:5,valign:.5});
        const ox=left?x+36:mx,ow=left?W-x-36-mx:x-36-mx;
        if(author)block(author,ox,H*.34,ow,H*.22,{face:metaFace,weight:metaWeight+100,color:I,max:40,lines:3,align:left?'left':'right'});
        meta(tag,ox,ow,H*.66,{align:left?'left':'right'});
        break;
      }
      case 13:{ // letter-spaced, centred
        meta(tag,mx,W-2*mx,my+10,{align:'center',sp:.2,size:18});
        headline(mx+20,120,W-2*mx-40,220,{align:'center',sp:n<=8?.32:.14,lines:n<=8?1:3});
        meta(author,mx,W-2*mx,H-my-14,{align:'center',size:22,color:I,sp:.2});
        break;
      }
      }
    }finally{c.restore()}
  }

  return {paint,idFor,deck,valid,recolor,automatic,unpack,BASE,COUNT};
})();
function drawType(canvas,record,ti){
  const creator=displayCreator(record.creator||record.shop);
  CoverArt.paint(canvas,creator&&creator!==record.creator?{...record,creator}:record,ti);
}

// Preserve artwork already chosen in v54.
function drawClassicCover(canvas,record,ti) {
  const c=canvas.getContext('2d');
  const title=(record.title||'未命名模组').trim();
  let seed=record.design>5?record.design:[...(record.id||title)].reduce((a,v)=>Math.imul(a^v.codePointAt(0),16777619)>>>0,2166136261);
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const pick=a=>a[Math.floor(rand()*a.length)];
  const [paper,ink,dye,accent]=pick([
    ['#162b36','#ffedd6','#d56444','#779e9b'],['#efeae0','#202529','#bd402e','#1f6765'],
    ['#28202a','#f9e4cb','#a12f49','#d4a581'],['#efddd4','#4a2430','#aa3542','#d59872'],
    ['#1f322d','#f0ebd8','#a0894a','#789d88'],['#e2dfd2','#142f43','#335e7c','#e4794b'],
    ['#231c4a','#eee7ff','#6372b1','#d795ab'],['#eee0b8','#42342a','#b84d2b','#ab8b4e'],
    ['#190f14','#f4e1cf','#94221d','#d06952'],['#d6e3de','#1a3734','#54928d','#c68262'],
    ['#f0eee6','#2e2943','#73618f','#d6998e'],['#14233f','#fcf8e9','#39568c','#ddc58c']
  ]);
  const font=typeof fontCSS==='function'?fontCSS(ti):'serif';
  const face=pick(['Georgia, "Songti SC", "Yu Mincho", serif',font,'system-ui,sans-serif']);
  c.save();c.scale(canvas.width/900,canvas.height/494);
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const disk=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()};
  const stroke=(color,w=1)=>{c.strokeStyle=color;c.lineWidth=w;c.stroke()};
  const label=(s,x,y,style,color,align='left',width=770)=>{
    c.fillStyle=color;c.font=style;c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y,width)
  };
  const rule=(x,y,x2,y2,color,w=1)=>{c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);stroke(color,w)};
  const words=[...title].filter(x=>/[\p{L}\p{N}]/u.test(x));
  const type=Math.floor(rand()*6),right=type===1||type===4,center=type===2||type===5;
  const mark=pick(words)||'✳',serial='N° '+String(record.booth||Math.floor(100+rand()*899));
  rect(0,0,900,494,paper);
  c.save();
  if(right){c.translate(900,0);c.scale(-1,1)}
  if(type<2){
    disk(734,231,204,dye);
    for(let i=1;i<29;i++){
      c.beginPath();c.ellipse(730,236,51+i*5.5,222-i*2.2,i*.064,0,Math.PI*2);stroke(accent,1.4)
    }
    disk(667,112,33,paper);
    for(let i=0;i<7;i++)rule(537+i*15,386,562+i*15,353,ink,2);
  }else if(type===2){
    for(let i=0;i<37;i++){
      c.beginPath();c.ellipse(450,247,392-i*3,286-i*4,.28,0,Math.PI*2);stroke(i%3===0?accent:dye,1.1);
    }
    rect(48,102,804,290,paper);
    rule(48,102,852,102,ink,2);rule(48,392,852,392,ink,2);
  }else if(type<5){
    c.beginPath();c.moveTo(596,-2);
    for(let i=0;i<503;i+=4)c.lineTo(604+Math.sin(i/94)*23+rand()*12,i);
    c.lineTo(902,498);c.lineTo(902,-2);c.closePath();c.fillStyle=dye;c.fill();
    rect(640,0,4,494,paper);rect(650,0,1,494,paper);
    disk(751,207,78,accent);
    for(let i=0;i<19;i++){c.beginPath();c.arc(762,338,24+i*10,3.2,6.26);stroke(paper,1.3)}
  }else{
    for(let i=0;i<70;i++){
      const r=rand()*Math.PI*2,a=rand()*55;
      rule(450+Math.cos(r)*(334+a),247+Math.sin(r)*(143+a),450+Math.cos(r)*596,247+Math.sin(r)*334,i%3?dye:accent,rand()*4+1)
    }
    disk(450,97,27,dye);disk(460,90,23,paper)
  }
  c.restore();
  if(!center) label(mark,right?154:748,247,'900 322px '+face,paper+'a8','center',307);
  else {c.globalAlpha=.10;label(mark,450,255,'900 403px '+face,dye,'center');c.globalAlpha=1}
  const x=center?450:right?844:56,align=center?'center':right?'right':'left';
  const available=center?738:478;
  c.globalAlpha=.62;
  for(let i=0;i<2600;i++){c.fillStyle=i&1?paper+'40':ink+'2e';c.fillRect(rand()*900,rand()*494,rand()*3+.5,1)}
  c.restore();
  c.save();c.scale(canvas.width/900,canvas.height/494);
  c.strokeStyle=ink+'85';c.lineWidth=1.3;c.strokeRect(21,21,858,452);
  if(!center)rule(x,91,x+(right?-1:1)*available,91,ink,1.4);
  label((record.system||'TRPG').toUpperCase()+'   /   '+serial,x,63,'bold 19px monospace',ink,align,available);
  const parts=Array.from(title.replace(/\s+/g,' '));
  let lines=[],size=112;
  for(;size>=32;size-=4){
    c.font='bold '+size+'px '+face;lines=[''];
    for(const ch of parts){
      if(c.measureText(lines.at(-1)+ch).width>available&&lines.at(-1))lines.push('');
      lines[lines.length-1]+=ch;
    }
    if(lines.length*size*1.21<=(center?250:270))break;
  }
  if(lines.length>6)lines=[...lines.slice(0,5),lines[5].slice(0,-1)+'…'];
  lines.forEach((line,i)=>label(line.trim(),x,246+(i-(lines.length-1)/2)*size*1.21,'bold '+size+'px '+face,ink,align,available));
  if(!center)rect(right?x-56:x,394,56,6,ink);
  label((record.creator||record.shop||record.players||'').slice(0,55),x,432,'600 25px '+face,ink,align,available);
  c.restore();
}
