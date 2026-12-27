'use strict';
const fontList=[
 ['系统黑体',0,'sans-serif'],['系统宋体',0,'serif'],
 ['霞鹜文楷',292,'LXGW WenKai'],['思源宋体',285,'Noto Serif CJK'],
 ['寒蝉锦书宋',2245,'寒蝉锦书宋'],['汇文明朝体',256,'Huiwen-mincho'],
 ['京华老宋体',309,'KingHwaOldSong'],['朱雀仿宋',7,'Zhuque Fangsong (technical preview)'],
 ['霞鹜漫黑',134,'LXGW Marker Gothic'],['得意黑',92,'Smiley Sans Oblique'],
 ['寒蝉团圆体',66,'寒蝉团圆体 Round'],['猫啃珠圆体',88,'MaokenZhuyuanTi'],
 ['悠哉字体',192,'Yozai'],['清松手写体 1',253,'JasonHandwriting1'],['源流明朝',2115,'GenRyuMin2 TC R'],['辰宇落雁体',96,'辰宇落雁體 Thin']
];
const faceLoads=new Map();
let localFace=null;
function fontCSS(i){let [,n,f]=fontList[i]||fontList[0];return n?'"'+f+'",sans-serif':f}
function deadline(p,ms){return new Promise((ok,no)=>{let timer=setTimeout(()=>no(Error('字体请求超时')),ms);p.then(x=>{clearTimeout(timer);ok(x)},e=>{clearTimeout(timer);no(e)})})}
async function loadFace(i,text='幕间手记'){
 const [,num,f]=fontList[i]||fontList[0];if(!num)return;if(i===16&&localFace)return;
 if(!faceLoads.has(i)){
 let link=document.createElement('link');link.rel='stylesheet';link.href='https://fontsapi.zeoseven.com/'+num+'/main/result.css';
 let task=deadline(new Promise((resolve,reject)=>{link.onload=resolve;link.onerror=()=>reject(Error('字体样式表不可用'));document.head.append(link)}),10000).catch(e=>{link.remove();faceLoads.delete(i);throw e});
 faceLoads.set(i,task)
 }
 await faceLoads.get(i);
 let result=await deadline(document.fonts.load('400 32px "'+f+'"',text+'幕间手记'),18000);
 if(!result.length)throw Error('未找到该字体')
}
const coverNames=['夜航 · 靛蓝','信笺 · 粉白','回廊 · 薄荷','日落 · 杏橙','晨雾 · 藤紫','铅印 · 灰黑'];
const identities=[
 ['#302f5d','#fafaff','#aaa4ff'],['#f9dbe2','#622e48','#da779c'],['#cce8df','#164941','#488975'],
 ['#ffe2bd','#773116','#e47d41'],['#dfddff','#413a86','#8f87d9'],['#303237','#fafafa','#b1b1bb']
];
function drawType(canvas,x,ti){
 let c=canvas.getContext('2d'),i=x.design||0,[bg,fg,sub]=identities[i];c.save();c.scale(canvas.width/900,canvas.height/420);
 c.fillStyle=bg;c.fillRect(0,0,900,420);c.strokeStyle=sub;c.lineWidth=2;c.fillStyle=sub;
 const line=(x1,y1,x2,y2)=>{c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()};
 const oval=(x,y,a,b,r=0)=>{c.beginPath();c.ellipse(x,y,a,b,r,0,Math.PI*2);c.stroke()};
 const star=(x,y,s)=>{c.beginPath();c.moveTo(x,y-s);for(let j=0;j<4;j++){let a=j*Math.PI/2,b=a-Math.PI/4;c.quadraticCurveTo(x+s*.17*Math.cos(b),y+s*.17*Math.sin(b),x+s*Math.cos(a),y+s*Math.sin(a))}c.fill()};
 if(i%3===0){
 oval(451,209,339,104,-.22);oval(451,209,367,120,-.22);star(707,86,29);star(205,339,27);star(169,129,11);star(784,238,13);star(114,274,17);star(727,274,7)
 }else if(i%3===1){
 for(let pad of [32,44])c.strokeRect(pad,pad,900-pad*2,420-pad*2);
 for(let [x,y] of [[44,44],[856,376],[44,376],[856,44]]){c.fillStyle=bg;c.fillRect(x-21,y-21,42,42);c.fillStyle=sub;star(x,y,21)}
 line(221,114,374,114);line(526,114,679,114);star(450,114,20);star(406,114,9);star(494,114,9)
 }else{
 for(let j=0;j<6;j++){let t=j*17;oval(-32,204,210-t,270-t,-.22);oval(932,216,210-t,270-t,-.22)}star(450,100,22);star(450,318,12);line(361,318,423,318);line(477,318,539,318)
 }
 c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg;c.font=(ti<2?'600 ':'400 ')+(x.title.length>10?50:67)+'px '+fontCSS(ti);
 let t=Array.from(x.title);c.fillText(t.length>16?t.slice(0,15).join('')+'…':t.join(''),450,208,605);
 c.font='500 19px monospace';c.fillStyle=i===0?sub:fg;c.fillText((x.system||'TRPG').toUpperCase()+'   /   '+(x.players||'SESSION LOG'),450,277,470);
 c.restore()
}
const templates=['杂志内页','极简留白','手账便笺','复古票根','深夜档案','横排图鉴'];
const colors=['#7061cd','#4f7eae','#368677','#a66276','#b26a36','#526075','#22232d'];
const defaultsPoster={template:0,titleFont:1,bodyFont:0,color:colors[0],size:34,gap:1.75,columns:1,cover:'full',meta:true,story:true,review:true,rating:true,tags:true,head:true};
function cleanPoster(value){
 let p={...defaultsPoster},v=value||{};
 for(let k of ['meta','story','review','rating','tags','head'])if(typeof v[k]==='boolean')p[k]=v[k];
 for(let k of ['titleFont','bodyFont'])if(Number.isInteger(v[k])&&fontList[v[k]])p[k]=v[k];
 if(Number.isInteger(v.template)&&templates[v.template])p.template=v.template;
 if(/^#[a-f0-9]{6}$/i.test(v.color))p.color=v.color;
 if(['full','crop','none'].includes(v.cover))p.cover=v.cover;
 if([1,2,3].includes(v.columns))p.columns=v.columns;
 if(v.size>=24&&v.size<=50)p.size=+v.size;if(v.gap>=1.3&&v.gap<=2.3)p.gap=+v.gap;
 return p
}
function letters(s){return typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter('zh',{granularity:'grapheme'}).segment(s),x=>x.segment):Array.from(s)}
function lines(ctx,s,width){
 let out=[];
 for(let para of s.split('\n')){
 let line='',len=0;
 for(let ch of letters(para)){
 let size=ctx.measureText(ch).width;
 if(line&&len+size>width&&!/^[，。、！？；：）》」』】…,.!?]/.test(ch)){out.push(line);line='';len=0}
 line+=ch;len+=size
 }out.push(line)
 }return out
}
function picture(src){return new Promise((yes,no)=>{let img=new Image();img.onload=()=>yes(img);img.onerror=()=>no(Error('一张封面无法解码，请移除或重新上传'));img.src=src})}
function starPath(c,x,y,size){
 c.beginPath();for(let j=0;j<10;j++){let theta=(j*.2-.5)*Math.PI,r=j%2?size*.48:size;c.lineTo(x+Math.cos(theta)*r,y+Math.sin(theta)*r)}c.closePath();c.fill()
}
/* Plan in print coordinates so preview and each PNG stripe share one layout. */
async function planPoster(rows,p,name,alive){
 const m=document.createElement('canvas').getContext('2d'),commands=[],cards=[];
 const t=p.template,dark=t===4,simple=t===1,note=t===2,ticket=t===3,side=t===5;
 const fg=dark?'#f6f4ff':'#292933',muted=dark?'#c4c3d7':'#656677',accent=dark?'#c0bdff':p.color;
 const paper=dark?'#23243b':note?'#fffcf3':ticket?'#fffaf1':'#ffffff';
 const bg=dark?'#151527':note?'#ede8db':ticket?'#eee4d4':'#ececf2';
 const cols=Math.min(p.columns,rows.length),w=1080*cols,maxH=Array(cols).fill(30);
 let x=0,y=0;
 const op=(Y,h,fn)=>commands.push({y:Y,h,fn});
 function rect(X,Y,W,H,color,r=0){op(Y,H,c=>{c.fillStyle=color;if(r){c.beginPath();c.roundRect(X,Y,W,H,r);c.fill()}else c.fillRect(X,Y,W,H)})}
 function text(str,X,Y,font,color,align='left',limit=1000){op(Y-85,170,c=>{c.fillStyle=color;c.font=font;c.textAlign=align;c.textBaseline='middle';c.fillText(str,X,Y,limit)})}
 const font=(n,f,b=false)=>(b&&f<2?'700 ':'400 ')+n+'px '+fontCSS(f);
 function flow(s,X,width,sz,lh,f,color,b=false){
 let face=font(sz,f,b);m.font=face;
 for(let line of lines(m,s,width)){text(line,X,y+lh/2,face,color,'left',width);y+=lh}
 }
 if(p.head){
 rect(0,0,w,145,paper);text(name,76,74,font(50,p.titleFont,true),fg,'left',w-440);
 text('TRPG LOG  /  '+String(rows.length).padStart(2,'0'),w-76,76,'bold 27px monospace',accent,'right');maxH.fill(175)
 }
 for(let [index,r] of rows.entries()){
 if(!alive())return null;
 let col=maxH.indexOf(Math.min(...maxH));x=col*1080+30;y=maxH[col];const start=y,left=x+56,right=x+964,content=908;
 const current={x,y:start,h:0};cards.push(current);
 if(!simple&&!note){rect(x,start,1020,10,accent);y+=10}
 if(!simple){
 text((ticket?'ADMIT ONE':dark?'CASE FILE':note?'LOG BOOK':'SCENARIO')+'   /   '+String(index+1).padStart(2,'0'),left,y+51,'bold 24px monospace',accent);
 if(p.meta)text(r.date?.replaceAll('-',' . ')||'',right,y+51,'24px monospace',muted,'right');y+=96
 }else y+=55;
 const hasImg=r.image&&p.cover!=='none';
 let titleLeft=left,titleWidth=content,minY=y;
 if(!hasImg&&side&&p.cover!=='none'){
 const X=left,Y=y;op(Y,190,c=>{let mini=document.createElement('canvas');mini.width=900;mini.height=420;drawType(mini,r,p.titleFont);c.drawImage(mini,X,Y,342,160)});
 titleLeft+=370;titleWidth-=370;minY=y+175
 }
 if(hasImg){
 let img=await picture(r.image);if(!alive())return null;
 const iw=img.naturalWidth,ih=img.naturalHeight,ww=side?315:content,hh=p.cover==='full'?Math.max(1,Math.round(ww*ih/iw)):side?270:424;
 let X=left,Y=y,src=r.image;
 op(Y,hh,async c=>{
 let im=await picture(src);if(p.cover==='crop'){let ratio=Math.max(ww/iw,hh/ih);c.drawImage(im,(iw-ww/ratio)/2,(ih-hh/ratio)/2,ww/ratio,hh/ratio,X,Y,ww,hh)}
 else c.drawImage(im,X,Y,ww,hh)
 });
 if(side){titleLeft+=346;titleWidth-=346;minY=y+hh+21}else y+=hh+37
 }
 if(simple&&p.meta&&r.date){text(r.date,titleLeft,y+17,'24px monospace',muted);y+=55}
 flow(r.title,titleLeft,titleWidth,Math.round(p.size*1.72),Math.ceil(p.size*2.35),p.titleFont,fg,true);y+=12;
 const info=[r.role,r.system,r.players,r.hours?duration(r.hours):'',r.booth?'BOOTH #'+r.booth:''].filter(Boolean);
 if(p.meta&&info.length)flow(info.join('   /   '),titleLeft,titleWidth,Math.round(p.size*.84),Math.ceil(p.size*1.45),p.bodyFont,muted);
 if(p.tags&&r.tags)flow(r.tags,titleLeft,titleWidth,Math.round(p.size*.86),Math.ceil(p.size*1.43),p.bodyFont,accent);
 if(p.rating&&r.rating){const Y=y+30,X=titleLeft+17;op(Y-20,40,c=>{for(let j=0;j<5;j++){c.fillStyle=j<r.rating?(dark?'#ffcb77':accent):(dark?'#555671':'#e0dfe7');starPath(c,X+j*42,Y,18)}});y+=52}
 y=Math.max(minY,y)+21;
 if(ticket){let Y=y,L=left;op(y,5,c=>{c.setLineDash([12,10]);c.lineWidth=2;c.strokeStyle=accent;c.beginPath();c.moveTo(L,Y);c.lineTo(L+content,Y);c.stroke()});y+=16}
 else if(!simple)rect(left,y,content,2,dark?'#454662':'#e7e5ec');
 for(let [key,label,eng] of [['story','模组概要','SYNOPSIS'],['review','个人简评','REVIEW']]){
 if(!p[key]||!r[key]?.trim())continue;
 y+=32;
 const panel=key==='review'&&(t===0||dark||note);
 let indent=panel?32:0,startBox=y,boxHeight=0;
 if(panel){let bgCmd={y,h:0,fn:c=>{c.fillStyle=dark?'#333650':accent+'10';c.beginPath();c.roundRect(left,startBox,content,boxHeight,18);c.fill()}};commands.push(bgCmd);current.box=bgCmd;y+=27}
 if(!simple)rect(left+indent,y+4,6,32,accent);
 text(label,left+indent+(simple?0:21),y+22,font(33,p.bodyFont,true),accent);
 if(!simple)text(eng,right-indent,y+22,'bold 22px monospace',accent,'right');
 y+=62;
 flow(r[key].trim(),left+indent,content-2*indent,p.size,Math.round(p.size*p.gap),p.bodyFont,fg);
 if(panel){y+=25;boxHeight=y-startBox;current.box.h=boxHeight}
 }
 if(p.meta&&r.author){y+=25;flow('— '+r.author,left,content,28,44,p.bodyFont,muted)}
 y+=40;current.h=y-start;
 if(note){rect(x+402,start-10,215,36,accent+'61')}
 maxH[col]=y+30
 }
 const h=Math.ceil(Math.max(...maxH));
 async function paint(c,top,bottom){
 c.fillStyle=bg;c.fillRect(0,top,w,bottom-top);
 c.fillStyle=paper;for(let r of cards)if(r.y<bottom&&r.y+r.h>=top){c.beginPath();c.roundRect(r.x,r.y,1020,r.h,ticket?30:12);c.fill()}
 for(let cmd of commands)if(cmd.y<bottom&&cmd.y+cmd.h>=top){c.save();let result=cmd.fn(c);if(result)await result;c.restore()}
 }
 return {w,h,paint}
}
/* One image, also for journals taller than browser canvas limits. */
const u32=n=>new Uint8Array([n>>>24,n>>>16,n>>>8,n&255]);
const crcTable=Array.from({length:256},(_,v)=>{for(let i=0;i<8;i++)v=v&1?0xedb88320^(v>>>1):v>>>1;return v});
function pngChunk(type,data){
 let k=new TextEncoder().encode(type),v=0xffffffff;
 for(let a of [k,data])for(let j=0;j<a.length;j++)v=crcTable[(v^a[j])&255]^(v>>>8);
 return [u32(data.length),k,data,u32(~v)]
}
async function exportPNG(plan,progress){
 let {w,h,paint}=plan,cv=document.createElement('canvas');cv.width=w;
 if(w*h<=8000000&&h<=8000){
 cv.height=h;let c=cv.getContext('2d');if(!c)throw Error('可用内存不足');await paint(c,0,h);return await new Promise(res=>cv.toBlob(res,'image/png'))
 }
 if(!window.CompressionStream)throw Error('此浏览器不支持超长图，请换用新版 Chrome 或 Edge');
 let chunks=[new Uint8Array([137,80,78,71,13,10,26,10]),...pngChunk('IHDR',new Uint8Array([...u32(w),...u32(h),8,2,0,0,0]))];
 let zip=new CompressionStream('deflate'),writer=zip.writable.getWriter(),reader=zip.readable.getReader();
 let drain=(async()=>{while(true){let {value,done}=await reader.read();if(done)return;chunks.push(...pngChunk('IDAT',value))}})();
 const step=512;cv.height=step;let c=cv.getContext('2d',{willReadFrequently:true});
 for(let top=0;top<h;top+=step){
 let dh=Math.min(step,h-top);c.setTransform(1,0,0,1,0,-top);await paint(c,top,top+dh);
 let pixels=c.getImageData(0,0,w,dh).data,scan=new Uint8Array((w*3+1)*dh),i=0,k=0;
 for(let r=0;r<dh;r++){scan[k++]=1;for(let j=0;j<w;j++,i+=4)for(let a=0;a<3;a++)scan[k++]=pixels[i+a]-(j?pixels[i+a-4]:0)}
 await writer.write(scan);progress(Math.round((top+dh)/h*100))
 }
 await writer.close();await drain;chunks.push(...pngChunk('IEND',new Uint8Array()));return new Blob(chunks,{type:'image/png'})
}


function studio(one){
 if(!scope().length&&!one)return toast('先添加一篇记录，再导出长图');
 let p=cleanPoster({titleFont:prefs.titleFont,bodyFont:prefs.bodyFont,color:prefs.accent,...posterPrefs});
 let plan=null,rows=[],seq=0,timer,stopped=false;
 const ranges=one?[['one','当前单篇'],['all','全部记录']]:[['all',examples?'全部示例':'全部记录'],['filtered','当前筛选'],['public','仅公开清单']];
 modal('排版与导出','<div class="split"><div class="side stack">'+
 field('导出范围','<select id="range">'+opts(ranges,one?'one':'all')+'</select>')+
 '<div class="note" id="scopeNote"></div><div class="field">排版模板<div class="samples">'+templates.map((s,i)=>'<button class="sampleBtn" data-t="'+i+'">'+s+'</button>').join('')+'</div></div>'+
 '<div class="palette row">'+colors.map(c=>'<button style="--c:'+c+'" data-c="'+c+'" aria-label="配色 '+c+'"></button>').join('')+'<input aria-label="自选颜色" type="color" id="pc" value="'+p.color+'"></div>'+
 '<div class="two">'+field('标题字体','<select id="pt">'+optionsFont(p.titleFont)+'</select>')+field('正文字体','<select id="pb">'+optionsFont(p.bodyFont)+'</select>')+'</div>'+fontHelp+'<div class="row"><button id="loadFile" class="link">本次使用本地字体</button><small class="muted">TTF / OTF / WOFF2</small><input type="file" hidden id="fontFile" accept=".ttf,.otf,.woff,.woff2"></div>'+
 '<div class="two">'+field('字号 <output id="size"></output>','<input type="range" id="ps" min="24" max="50" value="'+p.size+'">')+field('行距 <output id="gap"></output>','<input type="range" id="pg" min="1.3" max="2.3" step=".05" value="'+p.gap+'">')+
 field('图片排列','<select id="cols">'+opts([[1,'单列长图'],[2,'双列合集'],[3,'三列合集']],p.columns)+'</select>')+field('上传的封面','<select id="crop">'+opts([['full','完整显示'],['crop','统一裁切'],['none','隐藏封面']],p.cover)+'</select>')+'</div>'+
 '<div class="checks">'+[['head','手记页眉'],['meta','基本信息 / 署名'],['rating','星级评分'],['tags','HO / 标签'],['story','模组概要'],['review','个人简评']].map(([key,l])=>check('p'+key,l,p[key])).join('')+'</div>'+
 '<button class="link" id="resetStyle">恢复默认排版</button></div>'+
 '<div class="preview"><div class="between previewTop"><b>图片预览</b><span id="dimensions"></span></div><div id="sheets"></div></div></div>'+
 '<div class="between actionBar"><span class="sub" id="progress"></span><button id="png" class="primary" disabled>'+icon('export')+'保存 PNG</button></div>',true);
 popupCleanup=()=>{stopped=true;seq++;clearTimeout(timer)};
 let dl=id('png'),state=id('progress'),preview=id('sheets');
 function update(){
 let version=++seq;clearTimeout(timer);plan=null;dl.disabled=true;let range=id('range').value;
 rows=range==='one'?[one]:range==='filtered'?shown():sorted(scope().filter(r=>range!=='public'||r.shared));
 Object.assign(p,{color:id('pc').value,titleFont:+id('pt').value,bodyFont:+id('pb').value,size:+id('ps').value,gap:+id('pg').value,columns:+id('cols').value,cover:id('crop').value});
 for(let k of ['head','meta','rating','tags','story','review'])p[k]=id('p'+k).checked;
 id('cols').disabled=rows.length<2;
 id('size').textContent=p.size+' px';id('gap').textContent=p.gap;
 $$('.sampleBtn').forEach(b=>b.classList.toggle('active',+b.dataset.t===p.template));
 $$('.palette button').forEach(b=>b.classList.toggle('active',b.dataset.c===p.color));
 let priv=rows.filter(r=>!r.demo&&!r.shared).length;
 id('scopeNote').classList.toggle('warn',priv>0);
 id('scopeNote').textContent=rows.length+' 篇，合成 1 张图'+(priv?' · 含 '+priv+' 篇仅本机记录，请留意分享范围。':examples?' · 虚构示例':'');
 preview.replaceChildren();id('dimensions').textContent='';state.textContent='正在排版…';
 if(!rows.length){state.textContent='没有符合条件的记录';return}
 let alive=()=>version===seq&&!stopped;
 timer=setTimeout(async()=>{
 try{
 let style={...p},set=rows;
 let failed='';state.textContent=style.titleFont>1||style.bodyFont>1?'正在加载字体…':'正在排版…';
 await Promise.all([loadFace(style.titleFont,prefs.name+set.map(x=>x.title).join('')).catch(e=>{failed=e.message;style.titleFont=1}),loadFace(style.bodyFont,'模组概要个人简评'+set.map(x=>[style.story?x.story:'',style.review?x.review:'',style.tags?x.tags:'',x.system,x.players,x.hours,x.author,x.role,x.booth].join('')).join('')).catch(e=>{failed=e.message;style.bodyFont=0})]);
 if(!alive())return;
 let result=await planPoster(set,style,prefs.name,alive);if(!alive()||!result)return;
 let scale=Math.min(1,930/result.w,13000/result.h);
 // For very tall exports show a readable crop and the last record instead of a hairline.
 const cut=scale*result.w<400;if(cut)scale=740/result.w;
 let spans=cut?[[0,Math.floor(5400/scale)],[Math.max(Math.floor(5400/scale),result.h-Math.floor(1700/scale)),result.h]]:[[0,result.h]];
 for(let [a,b] of spans){
 if(a>=b)continue;
 let canvas=document.createElement('canvas');canvas.width=Math.round(scale*result.w);canvas.height=Math.ceil(scale*(b-a));
 let c=canvas.getContext('2d');c.setTransform(scale,0,0,scale,0,-a*scale);await result.paint(c,a,b);if(!alive())return;
 if(a)preview.append('中间部分仅在预览中省略');preview.append(canvas)
 }
 id('dimensions').textContent=result.w+' × '+result.h+' px';
 state.textContent=failed?'网络字体不可用，已改用系统字体':rows.length+' 篇 · 1 张 PNG';
 state.title=failed;plan=result;dl.disabled=false;
 }catch(e){if(alive())state.textContent=e.message}
 },130)
 }
 id('loadFile').onclick=()=>id('fontFile').click();
 id('fontFile').onchange=async e=>{
 let f=e.target.files[0];if(!f)return;
 try{
 let face=new FontFace('JournalCustom',await f.arrayBuffer());await face.load();if(stopped)return;
 if(localFace)document.fonts.delete(localFace);
 document.fonts.add(face);localFace=face;fontList[16]=['本机 · '+f.name,-1,'JournalCustom'];
 for(let k of ['pt','pb'])id(k).innerHTML=optionsFont(k==='pt'?16:p.bodyFont);
 update();toast('已应用于标题，也可以在正文中选择。刷新网页后需重新选择文件。')
 }catch{toast('无法读取该字体文件')}
 };
 $$('.side input:not([type=file]),.side select').forEach(b=>b.oninput=update);
 $$('.sampleBtn').forEach(b=>b.onclick=()=>{p.template=+b.dataset.t;update()});
 $$('.palette button').forEach(b=>b.onclick=()=>{id('pc').value=b.dataset.c;update()});
 id('resetStyle').onclick=()=>{posterPrefs={};write({posterPrefs}).catch(fail);studio(one)};
 dl.onclick=async()=>{
 if(!plan)return;let current=plan,settings={...p},title=rows.length===1?rows[0].title:prefs.name+'-'+rows.length+'篇',v=seq;
 dl.disabled=true;state.textContent='生成中…';
 try{
 const blob=await exportPNG(current,n=>{if(v===seq)state.textContent='生成中 '+n+'%'});
 if(stopped||v!==seq)return;download(blob,title+'.png');if(settings.titleFont===16)settings.titleFont=1;if(settings.bodyFont===16)settings.bodyFont=0;posterPrefs=settings;write({posterPrefs}).catch(fail);state.textContent='已生成 PNG · '+(blob.size/1048576).toFixed(2)+' MB'
 }catch(e){state.textContent=e.message}finally{if(v===seq)dl.disabled=false}
 };
 update()
}
