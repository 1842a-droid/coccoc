'use strict';
const coverNames=['星海灯塔','花见时节','雾林公馆','落日航线','藤花窗影','深海回声'];
// Seeded scenery for entries with no uploaded cover. Shared with the print renderer.
function drawType(canvas,record,ti) {
  const c=canvas.getContext('2d'), i=record.design||0;
  let seed=7717+151*i;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const pick=arr=>arr[Math.floor(rand()*arr.length)];
  c.save();c.scale(canvas.width/900,canvas.height/494);
  const fill=col=>{c.fillStyle=col;c.fill()};
  function dot(x,y,r,col){c.beginPath();c.arc(x,y,r,0,2*Math.PI);fill(col)}
  function line(x,y,X,Y,col,n=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=col;c.lineWidth=n;c.stroke()}
  function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function poly(col,...p){c.beginPath();for(let j=0;j<p.length;j+=2)c.lineTo(p[j],p[j+1]);c.closePath();fill(col)}
  function grad(y,h,...stops){let g=c.createLinearGradient(0,y,0,h);stops.forEach((s,j)=>g.addColorStop(j/(stops.length-1),s));return g}
  function glow(x,y,r,col){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');dot(x,y,r,g)}
  function ridge(y,a,col,phase){
    let z=0;c.beginPath();c.moveTo(0,500);
    for(let x=0;x<=905;x+=3){z=z*.92+(rand()-.5)*6;c.lineTo(x,y+a*(Math.sin(x/116+phase)+.22*Math.sin(x/36+phase))+z)}
    c.lineTo(905,500);fill(col);
  }
  function fir(x,y,h,col){
    rect(x-h*.014,y-h,h*.028,h,col);
    for(let k=0;k<12;k++){
      const r=h*(k+2)*.014,u=y-h+h*k*.073;
      poly(col,x,u-h*.05,x-r*(.7+rand()*.4),u+h*.17,x,u+h*.13,x+r,u+h*.18);
    }
  }
  function stars(){
    for(let n=0;n<380;n++){
      const x=rand()*900,y=rand()*380,r=rand()**4*2+.35;
      dot(x,y,r,'#fff6deae');
      if(n%28===0){glow(x,y,16,'#ffe8b78a');line(x-5,y,x+5,y,'#ffeed4');line(x,y-8,x,y+8,'#fff8dc')}
    }
  }
  function waves(y,h,col,mid){
    for(let n=0;n<550;n++){
      let x=rand()*900,v=y+rand()*h;
      line(x,v,x+rand()*65,v,Math.abs(x-mid)<rand()*85?'#ffe5aa9a':col,.4+rand()*2.3)
    }
  }
  function twig(x,y,length,angle,depth,ink,colors){
    const X=x+length*Math.cos(angle),Y=y+length*Math.sin(angle);
    line(x,y,X,Y,ink,depth**2*.6+1);
    if(depth<3)for(let j=0;j<18;j++)dot(X+rand()*60-30,Y+rand()*48-24,rand()*12+3,pick(colors));
    if(depth>0)for(let a of [-1,1])twig(X,Y,length*(.58+.22*rand()),angle+a*(.25+rand()*.6),depth-1,ink,colors)
  }
  const sky=[
    ['#0b193b','#304b85','#9285a5','#f4bc8e'],
    ['#edb7bb','#f8d8ca','#ffeed6','#efa596'],
    ['#5b817f','#a8c1b2','#d9ddc4','#aec2a9'],
    ['#824568','#e37867','#ffbd73','#ffda96'],
    ['#413768','#72639a','#b4a4c7','#eedbe0'],
    ['#287885','#144864','#102743','#061e2e']
  ][i];
  rect(0,0,900,494,grad(0,430,...sky));
  if(i===0||i===3){
    const night=!i, x=night?685:215;
    if(night){
      stars();
      for(let [a,b] of [[265,84],[822,164],[410,40]]) {
        const brush=c.createLinearGradient(a,b,a-145,b+68);
        brush.addColorStop(0,'#ffffff00');brush.addColorStop(1,'#fffddccc');
        line(a,b,a-145,b+68,brush,2);dot(a-145,b+68,2.5,'#fff');
      }
    }else{
      for(let j=0;j<28;j++){
        let l=rand()*900,v=rand()*305;
        for(let n=0;n<15;n++)line(l+rand()*90,v+rand()*13,l+150+rand()*140,v+rand()*14,'#ffe3b643',rand()*3)
      }
    }
    const sunY=night?122:298;
    glow(x,sunY,174,'#fff2bf91');dot(x,sunY,night?42:85,'#fff2c8');
    if(night)dot(x+16,sunY-11,39,'#344980');
    ridge(350,34,night?'#546388':'#c77461',.2);
    ridge(384,27,night?'#253f68':'#995469',3.6);
    rect(0,391,900,110,grad(391,494,night?'#59699a':'#f29562',night?'#152a50':'#ac4e53'));
    waves(392,105,night?'#98acd040':'#ffcf934d',x-15);
    if(night){
      const ink='#101f3d';
      poly(ink,0,307,68,311,111,350,208,377,259,415,308,418,407,494,0,494);
      poly(ink,111,376,129,219,154,219,171,382);
      rect(119,216,45,8,ink);rect(125,190,32,26,ink);rect(129,193,24,19,'#ffe9a6');
      poly(ink,117,190,141,173,165,190);
      line(141,148,141,186,ink,2);line(138,193,138,213,ink,3);
      glow(140,203,46,'#ffe7a29c');
      for(let j=0;j<3;j++)rect(136,244+j*37,6,13,'#f8ce8f');
      for(let j=0;j<26;j++)fir(rand()*99,360,rand()*120+20,ink);
    }else{
      const ink='#502e49';
      for(let j=0;j<28;j++){
        let x=rand()*900;if(x>290&&x<555)continue;
        const h=rand()*82+30;rect(x,494-h,52,h,ink);
        for(let l=0;l<7;l++)rect(x+6+rand()*36,499-h+rand()*h,4,6,'#f99a6e')
      }
      for(let [x,y] of [[763,115],[621,266]]){
        line(x,y,x,477,ink,9);line(x-38,y+24,x+38,y+24,ink,6);
        for(let k of [-27,27]){line(x+k,y+14,x+k,y+31,ink,5);
          c.beginPath();c.moveTo(x+k,y+14);c.quadraticCurveTo(x-85,y+205,x-259,y+225);c.strokeStyle=ink;c.lineWidth=2;c.stroke();
          line(x+k,y+14,910,y-81,ink,2)}
      }
    }
  }
  if(i===1){
    glow(491,237,270,'#fff8eacf');
    for(let j=0;j<34;j++){
      const x=rand()*900,y=rand()*395;
      for(let n=0;n<6;n++)dot(x+rand()*110,y+rand()*24,7+rand()*28,'#fff4e920')
    }
    const pink=['#f39baecf','#ec889bbe','#ffd7d9ed','#fff2ecae','#f8b5c8cc'];
    twig(-45,190,134,-.67,5,'#845460',pink);twig(953,31,105,2.6,5,'#9e5c61',pink);
    twig(-30,505,110,-.67,4,'#9e5c61',pink);
    twig(915,458,80,-2.56,4,'#9e5c61',pink);
    for(let j=0;j<89;j++){
      let x=rand()*900,y=rand()*500;
      c.beginPath();c.ellipse(x,y,3+rand()*8,2+rand()*3,rand()*6,0,Math.PI*2);fill(pick(pink));
    }
    c.save();c.translate(456,351);c.rotate(-.15);
    rect(-55,-33,110,66,'#f9efe1');c.strokeStyle='#bd7374';c.lineWidth=2;c.strokeRect(-55,-33,110,66);
    line(-55,-33,0,6,'#bd7374',2);line(0,6,55,-33,'#bd7374',2);dot(0,5,8,'#b75062');c.restore()
  }
  if(i===2){
    glow(455,213,346,'#fff9d5c0');
    for(let j=0;j<3;j++){
      const col=['#668f8840','#456f6860','#32564e8b'][j];
      for(let k=0;k<94;k++){
        const x=rand()*900;fir(x,391+43*j,76+rand()*73+Math.abs(x-460)*.52,col);
      }
      rect(0,220,900,270,grad(220,490,'#e5ebd300','#a7bfb0aa'));
    }
    const ink='#213f3d';
    for(let [x,y,w] of [[360,374,180],[466,338,67],[350,354,54]]){
      rect(x,y,w,100,ink);poly(ink,x-9,y,x+w*.52,y-w*.63,x+w+9,y);
      for(let a=x+11;a<x+w-9;a+=21)for(let h=0;h<3;h++)rect(a,y+14+24*h,7,13,pick(['#6c806e','#ffd389','#a3956b']));
    }
    ridge(417,22,'#2c4e48',4);ridge(452,20,'#1d3837',3);
    for(let x of [6,71,115,188,738,813,853,891])fir(x,488,36+Math.abs(x-460)*rand()*.97,'#152f31');
    for(let [x,y] of [[344,141],[392,122],[423,136],[460,110]]){
      line(x-13,y-6,x,y,ink,2.5);line(x,y,x+9,y-8,ink,2.5)
    }
  }
  if(i===4){
    stars();glow(438,354,280,'#ffddd45c');dot(473,362,68,'#ffe9ce');
    ridge(427,43,'#524773',2);ridge(458,38,'#332c51',3);
    for(let k=0;k<50;k++){
      const x=rand()*900,h=34+rand()*(Math.abs(x-460)*.69);
      line(x,0,x,h,'#45355d');
      for(let y=0;y<h;y+=6)dot(x+rand()*22-10,y,4+rand()*9,pick(['#8c79cd','#a896df','#c9b6e7','#594888']))
    }
    for(let x of [56,122,778,844])rect(x,0,9,494,'#30264e');
    rect(0,424,900,12,'#30264e')
  }
  if(i===5){
    for(let n=0;n<16;n++){
      const x=rand()*915;
      poly('#a7fffa0c',x,0,x+rand()*88,0,x-157,494,x-319,494);
    }
    for(let j=0;j<135;j++)dot(rand()*900,rand()*494,rand()*3,'#cbfff68a');
    for(let [x,y,r] of [[140,159,72],[730,314,64],[844,148,32],[223,410,28]]){
      glow(x,y,r*1.9,'#a1fff433');
      for(let j=0;j<13;j++){
        c.beginPath();c.moveTo(x+rand()*r-r*.55,y);
        c.bezierCurveTo(x-83,y+r,x+61,y+r*1.5,x+rand()*82-86,y+rand()*r*3+r);
        c.lineWidth=1+rand()*2;c.strokeStyle='#a0efe755';c.stroke()
      }
      c.beginPath();c.arc(x,y,r,Math.PI,2*Math.PI);fill(grad(y-r,y,'#b9fff7bf','#55a9b4cc'));
      for(let j=0;j<7;j++)dot(x-r+r*(j+.5)/3.5,y,r/7,'#95dcd5ac');
    }
  }
  for(let n=0;n<8500;n++)rect(rand()*900,rand()*494,1.7,1.7,n%2?'#ffffff15':'#0000000a');
  const color=['#fff8ea','#80394a','#193e38','#fff7dc','#fff6ea','#e2fcfb'][i];
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
  const chars=Array.from(record.title);
  const title=chars.length>17?chars.slice(0,16).join('')+'…':record.title;
  c.font=(ti<2?'600 ':'400 ')+(chars.length>10?49:70)+'px '+fontCSS(ti);
  c.letterSpacing='7px';
  if(![1,2].includes(i)){c.shadowColor='#1610379c';c.shadowBlur=14;c.shadowOffsetY=3}
  c.fillText(title,450,227,645);c.shadowBlur=0;c.shadowColor='transparent';
  line(334,297,425,297,color,1.4);line(475,297,566,297,color,1.4);
  poly(color,450,286,453,294,462,297,453,300,450,308,447,300,438,297,447,294);
  c.restore();
}
