'use strict';
// A stable typographic cover for each record. Only the seed is stored.
function drawType(canvas,record,ti) {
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
