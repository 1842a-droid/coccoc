'use strict';
// Transfer a whitelisted snapshot, never browser settings or script credentials.
const syncLimit=128*1024*1024;
function syncSnapshot(){
  return {format:'interlude-1',folders:checkTree(folders),labels:validStars(labels),
    authorStars:validStars(authorStars),authorNotes:validNotes(authorNotes),records:local.filter(r=>!r.demo).map(r=>({...normalize(r),shared:false}))};
}
const syncModes={
  newer:['较新优先','新增缺少的记录，同一条记录保留较新版。时间相同但内容不同的，手动选择。'],
  missing:['仅补全','只添加缺少的记录，已有记录整条保留。'],
  source:['来源优先','同一条记录用来源端整条覆盖，即使来源更旧。保留接收端独有的记录。'],
  mirror:['全部替换','用来源端的模组、文件夹、标签、收藏作者和作者备注替换本机对应数据。接收端独有的内容将删除。']
};
function modeOptions(mode){
  return Object.entries(syncModes).map(([key,[name]])=>
    '<option value="'+key+'" '+(mode===key?'selected':'')+'>'+name+'</option>').join('');
}
function compareSnapshot(data,mode='newer'){
  if(!Object.hasOwn(syncModes,mode)||data?.format!=='interlude-1'||!Array.isArray(data.records)||data.records.length>25000||
    !Array.isArray(data.folders)||data.folders.length>2000)throw Error('无法识别同步文件。');
  const mirror=mode==='mirror',source=mode==='source';
  if(mirror&&(!Array.isArray(data.labels)||!Array.isArray(data.authorStars)||!data.authorNotes||
     typeof data.authorNotes!=='object'||Array.isArray(data.authorNotes)))throw Error('文件缺少完整分类或作者资料，请重新导出后再替换。');
  const tree=checkTree(data.folders),empty=!local.length&&JSON.stringify(checkTree(folders))===JSON.stringify(checkTree(initialFolders));
  const merged=mirror||empty?tree:checkTree([...folders,...tree.filter(f=>!folder(f.id))]);
  const rows=mirror?local:libraryRows(),seen=new Set(),known=new Map(rows.map(x=>[x.id,x]));
  const booth=new Set(rows.map(x=>x.booth).filter(Boolean)),deletions=new Set(removed);
  const incoming=[],counts={add:0,update:0,skip:0,review:0};
  for(const raw of data.records){
    if(!raw||typeof raw.id!=='string'||!/^[\w-]{1,90}$/.test(raw.id)||seen.has(raw.id))throw Error('记录编号缺失或重复。');
    seen.add(raw.id);
    const prev=known.get(raw.id);
    if(!mirror&&((prev&&mode==='missing')||(deletions.has(raw.id)&&!source))){counts.skip++;continue}
    const r=normalize(raw,tree);
    r.shared=prev?.shared===true;
    if(prev&&mode==='newer'){
      if(r.updated<prev.updated){counts.skip++;continue}
      if(prev.image&&!r.image&&!r.design)r.image=prev.image;
    }
    const sameFields=prev&&prev.updated===r.updated&&JSON.stringify({...normalize(prev),image:''})===JSON.stringify({...r,image:''});
    if(sameFields&&prev.image===r.image){counts.skip++;continue}
    // A prior text-only transfer left the same record without its picture.
    const fillsArt=sameFields&&!prev.image&&!prev.design&&r.image;
    const review=!mirror&&(prev?mode==='newer'&&r.updated===prev.updated&&!fillsArt:booth.has(r.booth)||deletions.has(r.id));
    const kind=review?'review':prev?'update':'add';
    counts[kind]++;
    incoming.push({r,kind,prev,restoring:deletions.has(r.id)});
  }
  const stars=validStars(data.authorStars),notes=validNotes(data.authorNotes),tags=validStars(data.labels);
  const meta={folders:merged,labels:mirror?tags:unique([...labels,...tags]),
    authorStars:mirror?stars:unique([...authorStars,...stars]),
    authorNotes:mirror?notes:source?{...authorNotes,...notes}:{...notes,...authorNotes}};
  const deleted=mirror?local.filter(x=>!seen.has(x.id)):[];
  const metaChanges=[];
  for(const [name,before,after,key] of [
    ['文件夹',checkTree(folders),merged,f=>f.id],
    ['标签',labels,meta.labels,x=>x],
    ['收藏作者',authorStars,meta.authorStars,x=>x],
    ['作者备注',Object.entries(authorNotes),Object.entries(meta.authorNotes),x=>x[0]]
  ]){
    const old=new Map(before.map(x=>[key(x),x])),next=new Map(after.map(x=>[key(x),x]));
    const added=after.filter(x=>!old.has(key(x))).length;
    const changed=after.filter(x=>old.has(key(x))&&JSON.stringify(x)!==JSON.stringify(old.get(key(x)))).length;
    const lost=before.length+added-after.length;
    if(added||changed||lost)metaChanges.push(name+' '+[added&&'新增 '+added,changed&&'更新 '+changed,lost&&'删除 '+lost].filter(Boolean).join('、'));
    else if(name!=='作者备注'&&before.some((x,i)=>key(x)!==key(after[i])))metaChanges.push(name+'顺序变更');
  }
  return {mode,incoming,counts,deleted,meta,metaChanges,seen};
}
async function applySnapshot(plan,chosen){
  const mirror=plan.mode==='mirror';
  const changes=plan.incoming.filter((_,i)=>mirror||chosen[i]).map(({r})=>r);
  const changed=new Map(changes.map(r=>[r.id,r]));
  const kept=new Map(local.map(r=>[r.id,r]));
  const next={...plan.meta,
    local:mirror?Array.from(plan.seen,k=>changed.get(k)||kept.get(k)):mergeLocal(changes),
    removed:removed.filter(k=>!(mirror?plan.seen:changed).has(k))};
  // Prevent a previously edited public record resurfacing when its local copy is removed.
  if(mirror){
    const publicIds=new Set(published.map(x=>x.id));
    next.removed=unique([...next.removed,...plan.deleted.filter(x=>publicIds.has(x.id)).map(x=>x.id)]);
  }
  await write({...next,preSync:{local,folders,labels,authorStars,authorNotes,removed}});
  ({local,folders,labels,authorStars,authorNotes,removed}=next);
  onlineView=false;
  return changes.length;
}
// Compact repeated browser SDP syntax only. Keep unpredictable values and
// unfamiliar browser extensions intact. These dictionary indices are stable.
const pairTerms=[
  'v=0\r\no=- ',
  ' 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=group:BUNDLE 0\r\n',
  'a=extmap-allow-mixed\r\n','a=msid-semantic: WMS\r\n',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\nc=IN IP4 0.0.0.0\r\n',
  ' UDP/DTLS/SCTP webrtc-datachannel\r\nc=IN IP4 0.0.0.0\r\n',
  'a=candidate:',' 1 udp ',' 1 UDP ',' typ host generation 0',' network-cost 999',
  ' network-id ',' network-cost ',' typ host','.local ','192.168.','a=ice-ufrag:',
  'a=ice-pwd:','a=ice-options:trickle\r\n','a=setup:actpass','a=setup:active',
  'a=mid:0\r\na=sctp-port:5000\r\na=max-message-size:262144\r\n',
  'a=mid:0\r\n','a=sctp-port:5000\r\n','a=max-message-size:','a=end-of-candidates\r\n',
  'a=group:BUNDLE ','a=msid-semantic:','m=application ','a=fingerprint:sha-256 ',
  'IN IP4 127.0.0.1','\r\n'
];
function unpackPairTerms(raw){
  const plain=raw.replace(/\x00([A-Z0-5])/g,(_,i)=>{
    const index='ABCDEFGHIJKLMNOPQRSTUVWXYZ012345'.indexOf(i);
    return pairTerms[index];
  });
  return plain.replace(/\x00!([a-zA-Z0-9+/]{43}=)/g,(_,value)=>{
    const bytes=atob(value);
    return 'a=fingerprint:sha-256 '+Array.from(bytes,c=>c.charCodeAt(0).toString(16).padStart(2,'0').toUpperCase()).join(':');
  });
}
function packPairTerms(sdp){
  if(sdp.includes('\0'))return '';
  let raw=sdp.replace(/a=fingerprint:sha-256 ((?:[A-F0-9]{2}:){31}[A-F0-9]{2})/g,(_,hex)=>
    '\0!'+btoa(String.fromCharCode(...hex.split(':').map(b=>parseInt(b,16)))));
  pairTerms.forEach((term,i)=>{raw=raw.replaceAll(term,'\0'+'ABCDEFGHIJKLMNOPQRSTUVWXYZ012345'[i])});
  return unpackPairTerms(raw)===sdp?raw:'';
}
async function pairingCode(sdp){
  const bytes=new TextEncoder().encode(sdp);
  if(bytes.length>24576)throw Error('网络信息过长，请用同步文件。');
  const compact=packPairTerms(sdp);
  if(compact){
    const packed=new TextEncoder().encode(compact);
    if(packed.length<bytes.length&&packed.length<1200)return 'MJ2T'+btoa(String.fromCharCode(...packed));
  }
  const zip=typeof CompressionStream==='function';
  const data=zip?new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()):bytes;
  return (zip?'MJ1Z':'MJ1T')+btoa(String.fromCharCode(...data));
}
function privateCandidate(line){
  const p=line.split(/\s+/),ip=p[4]?.toLowerCase();
  return p[6]==='typ'&&p[7]==='host'&&(
    /^[\w-]+\.local\.?$/.test(ip)||/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|169\.254\.)[\d.]+$/.test(ip)||
    /^(?:f[cd][\da-f]{2}|fe[89ab][\da-f]):[\da-f:]+$/.test(ip));
}
function localSDP(sdp){
  const lines=sdp.trim().split(/\r?\n/);
  const filtered=lines.filter(x=>!x.startsWith('a=candidate:')||privateCandidate(x));
  if(lines.filter(x=>x.startsWith('m=')).length!==1||!filtered.some(x=>x.startsWith('m=application '))||
     !filtered.some(x=>x.startsWith('a=fingerprint:sha-256 '))||!filtered.some(x=>x.startsWith('a=ice-ufrag:')))
    throw Error('配对码格式不对，请重新复制。');
  if(!filtered.some(x=>x.startsWith('a=candidate:')))throw Error('浏览器没有提供局域网地址，请使用下方的同步文件。');
  return filtered.map(x=>x.startsWith('c=IN ')?'c=IN IP4 0.0.0.0':x).join('\r\n')+'\r\n';
}
async function decodePairing(input){
  const raw=input.replace(/\s+/g,'');
  if(!/^MJ(?:1[ZT]|2T)[a-zA-Z0-9+/=]+$/.test(raw)||raw.length>36000)throw Error('请粘贴完整的配对码。');
  const b=Uint8Array.from(atob(raw.slice(4)),c=>c.charCodeAt(0));
  if(raw.startsWith('MJ2T')){
    const sdp=unpackPairTerms(new TextDecoder().decode(b));
    if(sdp.length>24576||sdp.includes('\0'))throw Error('配对码无效或过长。');
    return localSDP(sdp);
  }
  if(raw[3]==='T')return localSDP(new TextDecoder().decode(b));
  if(typeof DecompressionStream!=='function')throw Error('此浏览器无法解压配对码，请用同步文件。');
  const stream=new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  let n=0;const chunks=[];
  for(;;){
    const {value,done}=await stream.read();
    if(done)break;
    n+=value.length;
    if(n>24576){await stream.cancel();throw Error('配对码过长。')}
    chunks.push(value);
  }
  return localSDP(await new Blob(chunks).text());
}
async function gatherPairing(pc,description){
  await pc.setLocalDescription(description);
  if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
    const done=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',state);resolve()};
    const state=()=>{if(pc.iceGatheringState==='complete')done()};
    const timer=setTimeout(done,5500);
    pc.addEventListener('icegatheringstatechange',state);
    state();
  });
  return pairingCode(localSDP(pc.localDescription.sdp));
}
// Pairing QR data stays local. A URL fragment supports scanning with a phone's
// camera too. Never follow URLs decoded by the in-app scanner.
const qrScripts=new Map();
function getQrLibrary(scanner){
  const key=scanner?'QrScanner':'qrcode';
  if(qrScripts.has(key))return qrScripts.get(key);
  const promise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=scanner?'./vendor/qr-scan.js?v=55':'./vendor/qr-encode.js?v=55';
    script.onerror=()=>{script.remove();qrScripts.delete(key);reject(Error('二维码组件没有加载好，可改用文字配对。'))};
    script.onload=()=>typeof window[key]==='function'?resolve(window[key]):script.onerror();
    document.head.append(script);
  });
  qrScripts.set(key,promise);
  return promise;
}
function pairPayload(first,code){
  if(!first)return 'MJ55A:'+code;
  const page=new URL('index.html',location.href);
  page.search='?v=61';page.hash='pair='+code;
  return page.href;
}
function parsePairQr(text,first){
  const s=String(text||'').trim();
  let code='';
  if(s.startsWith('MJ55A:')){
    if(!first)throw Error('这是回应码。请扫描发起设备上的二维码。');
    code=s.slice(6);
  }else if(/^https?:\/\//.test(s)){
    const url=new URL(s),here=new URL('index.html',location.href);
    if(url.origin!==here.origin||url.pathname!==here.pathname||!url.hash.startsWith('#pair='))throw Error('请扫描手记的配对二维码。');
    if(first)throw Error('这是发起码。请扫描另一台设备生成的回应码。');
    code=url.hash.slice(6);
  }else if(s.startsWith('MJ'))code=s;
  if(!first&&JournalLink.valid(code))return code;
  if(/^MJ3\./.test(code))throw Error('这是旧版配对码。请刷新发起端，在「设备同步 · v61」重新发起。');
  if(!/^MJ(?:1[ZT]|2T)[a-zA-Z0-9+/]+={0,2}$/.test(code)||code.length>36000)throw Error('二维码不是有效的手记配对码。');
  return code;
}
// Build a candidate direct channel without affecting the QR or active link.
function directCandidate(signal){
  if(signal.aborted)throw Error('已取消');
  const peer=new RTCPeerConnection({iceServers:[]});
  let channel,markReady;
  const ready=new Promise(resolve=>{markReady=resolve});
  const close=()=>{markReady(false);channel?.close();peer.close()};
  signal.addEventListener('abort',close,{once:true});
  function watch(ch,initiator){
    if(channel||ch.label!=='interlude-2'){ch.close();return}
    channel=ch;
    ch.onmessage=e=>{
      if(!initiator&&e.data==='probe')ch.send('pong');
      if(initiator&&e.data==='pong')markReady(true);
    };
    ch.onclose=()=>markReady(false);
    if(initiator)ch.onopen=()=>ch.send('probe');
  }
  return {
    ready,close,get channel(){if(channel)channel.maxPacket=peer.sctp?.maxMessageSize;return channel},
    async describe(offer){
      if(!offer){
        watch(peer.createDataChannel('interlude-2',{ordered:true}),true);
        return gatherPairing(peer,await peer.createOffer());
      }
      peer.ondatachannel=e=>watch(e.channel,false);
      await peer.setRemoteDescription({type:'offer',sdp:await decodePairing(offer)});
      return gatherPairing(peer,await peer.createAnswer());
    },
    async answer(code){await peer.setRemoteDescription({type:'answer',sdp:await decodePairing(code)})}
  };
}
async function showPairQr(canvas,first,code,isCurrent=()=>true){
  canvas.hidden=true;
  const make=await getQrLibrary(false);
  if(!canvas.isConnected||!isCurrent())return;
  const payload=pairPayload(first,code);
  if(payload.length>2900)throw Error('配对资料过长，请用文字配对。');
  const qr=make(0,payload.length>1500?'L':'M');
  qr.addData(payload,'Byte');qr.make();
  const n=qr.getModuleCount(),unit=Math.max(5,Math.floor(1024/(n+8)));
  canvas.width=canvas.height=unit*(n+8);
  const c=canvas.getContext('2d');
  c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);
  c.fillStyle='#090d14';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))c.fillRect((x+4)*unit,(y+4)*unit,unit,unit);
  if(canvas.parentElement&&canvas.style){
    const d=window.devicePixelRatio||1;
    const available=Math.min(canvas.parentElement.clientWidth-2,400,Math.max(255,window.innerHeight*.51));
    const squares=n+8;
    const scale=Math.floor(available*d/squares);
    canvas.style.width=scale>=3?Math.round(squares*scale)/d+'px':'';
    canvas.style.maxWidth='100%';
  }
  canvas.hidden=false;
}
// The index includes all record IDs so that mirror mode and preview remain
// exact. A bitmap requests only the cover contents missing on the receiver.
const JournalPack=(()=>{
  const hashes=new WeakMap();
  async function imageHash(row){
    const image=row.image,cached=hashes.get(row);
    if(cached?.image===image)return cached.hash;
    const hash=await shaText(image);
    hashes.set(row,{image,hash});
    return hash;
  }
  function base64(bytes){
    if(bytes.toBase64)return bytes.toBase64();
    const chunks=[];
    for(let i=0;i<bytes.length;i+=24576)
      chunks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
    return chunks.join('');
  }
  function binary(image){
    const value=image.slice(image.indexOf(',')+1);
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(value);
    const str=atob(value),bytes=new Uint8Array(str.length);
    for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
    return bytes;
  }
  const invalid=()=>Error('同步包校验失败，未写入记录，请重新同步。');
  function checkSize(n){
    if(n>syncLimit)throw Error('同步文件超过 128 MB。请取消「传输封面图片」后重试。');
  }
  async function pack(include,zip){
    const snapshot=syncSnapshot(),source=new Map(local.map(r=>[r.id,r]));
    const art=[],index=new Map(),images=[];
    let total=0;
    for(const row of snapshot.records){
      if(!row.image)continue;
      const image=row.image;
      row.image='';
      if(!include){row.coverOmitted=true;continue}
      checkSize(total+=image.length);
      const original=source.get(row.id);
      const hash=await imageHash(original?.image===image?original:{image});
      if(!index.has(hash)){
        const prefix=image.slice(0,image.indexOf(',')+1),length=image.length-prefix.length;
        const size=Math.floor(length*3/4)-(image.endsWith('==')?2:image.endsWith('=')?1:0);
        if(size<1||length%4)throw Error('封面数据格式不完整，请取消传输封面后重试。');
        index.set(hash,art.length);
        art.push({prefix,hash,size});
        images.push(image);
      }
      row.artIndex=index.get(hash);
    }
    const token=crypto.randomUUID();
    let blob=asJSON({snapshot,art,token});
    checkSize(blob.size+total);
    if(zip&&blob.size>1024){
      const compact=await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob();
      if(compact.size<blob.size)return {blob:compact,images,token,format:'gzip'};
    }
    return {blob,images,token,format:'json'};
  }
  async function unpack(blob,format){
    if(format==='gzip'){
      const stream=blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
      const chunks=[];let length=0;
      for(;;){
        const {value,done}=await stream.read();
        if(done)break;
        if((length+=value.length)>syncLimit){await stream.cancel();throw invalid()}
        chunks.push(value);
      }
      blob=new Blob(chunks);
    }
    const {snapshot,art,token}=JSON.parse(await blob.text());
    if(!/^[0-9a-f-]{36}$/.test(token)||!Array.isArray(art)||art.length>25000||
       snapshot?.format!=='interlude-1'||!Array.isArray(snapshot.records)||snapshot.records.length>25000)throw invalid();
    const rows=new Map(local.map(r=>[r.id,r])),used=new Set(),ids=new Set();
    let total=blob.size,omitted=false;
    for(const photo of art){
      if(!photo||!Number.isSafeInteger(photo.size)||photo.size<1||photo.size>syncLimit||
        !/^data:image\/(png|webp|jpeg|gif);base64,$/.test(photo.prefix)||!/^[a-f0-9]{64}$/.test(photo.hash))throw invalid();
      photo.image='';
    }
    for(const row of snapshot.records){
      if(!row||typeof row.id!=='string'||ids.has(row.id)||row.image!=='')throw invalid();
      ids.add(row.id);
      const prev=rows.get(row.id);
      if(row.coverOmitted===true){
        if(row.artIndex!==undefined)throw invalid();
        omitted=true;row.image=prev?.image||'';row.design=prev?.design||0;
        delete row.coverOmitted;
      }
      if(row.artIndex===undefined)continue;
      const i=row.artIndex;
      if(!Number.isInteger(i)||!art[i])throw invalid();
      used.add(i);
      const photo=art[i],length=photo.prefix.length+4*Math.ceil(photo.size/3);
      checkSize(total+=length);
      if(!photo.image&&prev?.image?.length===length&&await imageHash(prev)===photo.hash)photo.image=prev.image;
    }
    if(used.size!==art.length)throw invalid();
    const mask=new Uint8Array(1+Math.ceil(art.length/8));
    mask[0]=61;
    let bytes=0,missing=0;
    art.forEach((photo,i)=>{
      if(!photo.image){mask[1+(i>>3)]|=1<<(i%8);bytes+=photo.size;missing++}
    });
    return {snapshot,art,mask:mask.buffer,token,bytes,missing,omitted};
  }
  function select(pack,buffer){
    const mask=new Uint8Array(buffer),parts=[];
    if(mask[0]!==61||mask.length!==1+Math.ceil(pack.images.length/8))throw invalid();
    for(const [i,image] of pack.images.entries())if(mask[1+(i>>3)]&(1<<(i%8)))parts.push(binary(image));
    return {blob:new Blob(parts),count:parts.length};
  }
  async function restore(pack,blob){
    if(blob.size!==pack.bytes)throw invalid();
    let start=0;
    for(const photo of pack.art){
      if(photo.image)continue;
      const bytes=new Uint8Array(await blob.slice(start,start+photo.size).arrayBuffer());
      photo.image=photo.prefix+base64(bytes);
      if(await shaText(photo.image)!==photo.hash)throw invalid();
      start+=photo.size;
    }
    for(const row of pack.snapshot.records){
      if(row.artIndex!==undefined){row.image=pack.art[row.artIndex].image;delete row.artIndex}
    }
    return pack.snapshot;
  }
  return {pack,unpack,select,restore};
})();
function syncDevices(invite='',cloud=false){
  if(typeof invite!=='string')invite='';
  modal(cloud?'云端同步 · WebDAV':'设备同步 · v61','<div class="stack pairing">'+
    (cloud?WebDavSync.fields():'')+
    '<div class="stack" id="pairPanel" '+(cloud?'hidden':'')+'><div class="note" id="pairIntro">一端发起，另一端点「扫码加入」。扫一次即可，无需回应码。</div>'+
    '<div id="oneScanInfo"><label class="check"><input type="checkbox" id="oneScan" checked>联网单次扫码</label><div class="sub">通过 ppng.io 交换加密配对信息，优先局域网直连。直连失败可选择加密中转。服务能看到网络地址和流量大小。取消勾选可离线互扫。</div><button class="link" id="probePair">检查配对网络</button></div>'+
    '<button class="link" id="useCloud" hidden>改用 WebDAV 云端同步</button>'+
    '<div class="two" id="pairRoles"><button id="makePair" class="primary">发起配对</button><button id="joinPair">扫码加入</button></div>'+
    '<div id="pairSteps" class="stack" hidden>'+
    '<div id="pairOwn" hidden><div class="between"><b id="codeLabel">发起码</b><button class="link" id="saveQr" hidden>保存二维码</button></div>'+
    '<canvas id="pairQr" hidden aria-label="配对二维码"></canvas>'+
    '<details id="codeDetails"><summary>显示文字配对码</summary><textarea rows="2" id="pairOutput" aria-label="本机配对码" readonly></textarea><button class="link" id="copyPair">复制配对码</button></details></div>'+
    '<button id="stopPair" class="link">取消配对</button>'+
    '<div id="pairOther"><div class="two"><button id="scanPair">扫码</button><button id="readPairImage">从图片识别</button></div>'+
    '<input type="file" id="pairImage" accept="image/*" hidden>'+
    '<div id="cameraWrap" hidden><video id="pairVideo" muted playsinline aria-label="扫描配对码"></video><button id="stopCamera" class="link">关闭相机</button></div>'+
    '<details id="manualPair"><summary>使用文字配对</summary><textarea id="pairInput" rows="3" maxlength="36000" spellcheck="false" aria-label="另一台设备的配对码"></textarea>'+
    '<button id="applyPair" class="primary">连接</button></details></div></div>'+

    '<div class="stack" id="pairedActions" hidden><div class="between"><b id="pairDigits"></b><button id="leavePair" class="link">断开</button></div><div id="pairRoute" class="note"></div>'+
    '<div id="artSwitch" hidden><label class="check"><input id="syncArt" type="checkbox" checked>传输封面图片</label><div class="sub">自动跳过相同图片。网速慢可取消勾选，已有封面会保留。</div></div>'+
    '<div id="syncChoices" class="stack"><div class="two syncFields">'+
    '<label>同步方向<select id="syncDirection"><option value="push">本机 → 对方</option><option value="pull">对方 → 本机</option></select></label>'+
    '<label>接收方式<select id="syncMode">'+modeOptions('newer')+'</select></label></div>'+
    '<span id="syncHint" class="sub"></span><button id="sendNotes" class="primary">发送本机数据</button></div>'+
    '<div id="pullInvite" class="stack" hidden><b id="pullText"></b><div class="two"><button id="denyPull">拒绝</button><button class="primary" id="allowPull">同意发送</button></div></div></div>'+
    '<div id="inviteButtons" class="two" hidden><button class="primary" id="acceptInvite">加入配对</button><button id="dismissInvite">取消</button></div>'+
    '</div><div class="sub" id="pairState" role="status"></div>'+
    '<div class="stack" id="syncReview" hidden></div>'+
    '<details id="syncFile" '+(cloud?'hidden':'')+'><summary>也可以用文件同步</summary><p class="sub">导出后将文件传到自己的另一台设备，点「读取同步文件」选择方式并预览。</p>'+
    '<div class="row"><button id="outNotes">导出同步文件</button><button id="inNotes">读取同步文件</button>'+
    '<input type="file" id="syncInput" hidden accept=".json,application/json"></div></details>'+
    '<p class="sub">'+(cloud?'云端文件为普通 JSON，请使用私人目录。':'配对码只给自己的设备。核对两端数字一致后再发送，关闭窗口即断开。')+'同步包含本机模组（含封面、评价、购买备注）、文件夹、标签、收藏作者和作者备注。不同步密钥和网站偏好。单次上限 128 MB。</p>'+
    '<button id="undoSync" hidden class="link">恢复上次同步前的本机记录</button></div>');
  let pc=null,dc=null,seq=0,timer=0,incoming=null,receiving=false,writing=false;
  const state=id('pairState'),steps=id('pairSteps'),own=id('pairOwn'),other=id('pairOther'),
    input=id('pairInput'),out=id('pairOutput'),send=id('sendNotes'),review=id('syncReview'),undo=id('undoSync'),
    buttons=[id('makePair'),id('joinPair')];
  const say=s=>{if(state.isConnected)state.textContent=s};
  const error=e=>say(e instanceof DOMException?'配对未完成。请重新配对，或改用同步文件。':e?.message||'连接失败，可以改用同步文件。');
  const scan=id('scanPair'),loadImage=id('readPairImage'),picker=id('pairImage'),qr=id('pairQr'),
    manual=id('manualPair'),saveQr=id('saveQr'),video=id('pairVideo'),camera=id('cameraWrap'),
    ownText=id('codeDetails'),apply=id('applyPair'),intro=id('pairIntro');
  const direction=id('syncDirection'),mode=id('syncMode'),choices=id('syncChoices'),request=id('pullInvite');
  let cloudPanel=null,artTask=null;
  id('useCloud').onclick=()=>syncDevices('',true);
  let outbound=null,requested='',offered='',sending=false,reading=false,awaiting=false;
  function busy(){
    return !!(requested||offered||sending||reading||receiving||writing||awaiting||!review.hidden);
  }
  function refresh(){
    const pull=direction.value==='pull',hint=id('syncHint');
    const locked=busy();
    cloudPanel?.lock(locked,!review.hidden);
    id('useCloud').disabled=locked;
    choices.hidden=!!offered||!review.hidden;
    request.hidden=!offered;
    id('artSwitch').hidden=!dc?.fast||!review.hidden;
    id('syncArt').disabled=locked&&!offered;
    send.disabled=direction.disabled=mode.disabled=id('inNotes').disabled=undo.disabled=locked;
    buttons.forEach(b=>b.disabled=locked);
    hint.classList.toggle('red',mode.value==='mirror');
    hint.textContent=(pull?'对方同意发送后，由本机预览确认。':'由对方预览确认，本机不变。')+syncModes[mode.value][1];
    send.textContent=pull?'请求对方发送':dc?.relay?'经加密中转发送本机数据':'发送本机数据';
    id('allowPull').textContent=dc?.relay?'同意加密中转':'同意发送';
  }
  direction.onchange=mode.onchange=refresh;
  refresh();
  let scanner=null,scanRun=0,firstRole=false;
  function stopCamera(){
    scanRun++;scanner?.destroy();scanner=null;
    for(const t of video.srcObject?.getTracks?.()||[])t.stop();
    video.srcObject=null;camera.hidden=true;scan.hidden=false;
    if(!qr.hidden&&!steps.hidden)own.hidden=false;
  }
  function enablePairing(on){
    apply.disabled=scan.disabled=loadImage.disabled=!on;
  }
  function useQr(text,run){
    if(run!==scanRun||!state.isConnected||other.hidden||apply.disabled)return;
    try{
      const code=parsePairQr(text,firstRole);
      stopCamera();
      input.value=code;
      apply.click();
    }catch(e){error(e)}
  }
  async function cameraOn(){
    if(apply.disabled||other.hidden||!state.isConnected)return;
    stopCamera();
    const run=scanRun;
    if(!navigator.mediaDevices?.getUserMedia){
      say('浏览器没有开放相机。可以选二维码图片，或粘贴配对码。');return
    }
    camera.hidden=false;own.hidden=true;scan.hidden=true;
    say(firstRole?'请对准另一台设备上的回应码。':'请对准发起设备上的二维码。');
    try{
      const Scanner=await getQrLibrary(true);
      if(run!==scanRun)return;
      const current=new Scanner(video,r=>useQr(r.data,run),{
        preferredCamera:'environment',returnDetailedScanResult:true,maxScansPerSecond:8,onDecodeError:()=>{},
        calculateScanRegion(v){
          const side=Math.min(v.videoWidth,v.videoHeight);
          const length=Math.min(side,840);
          return {x:Math.floor((v.videoWidth-side)/2),y:Math.floor((v.videoHeight-side)/2),
            width:side,height:side,downScaledWidth:length,downScaledHeight:length};
        }
      });
      scanner=current;await current.start();
      if(run!==scanRun)current.destroy();
    }catch{
      if(run!==scanRun)return;
      stopCamera();say('无法打开相机。允许相机权限后可重试，也可以选择二维码截图。');
    }
  }
  async function fromImage(file){
    if(!file||other.hidden||apply.disabled)return;
    stopCamera();
    const run=scanRun;
    say('正在本机识别图片…');
    try{
      if(file.size>20*1024*1024)throw Error('图片过大');
      const Scanner=await getQrLibrary(true);
      if(run!==scanRun)return;
      const result=await Scanner.scanImage(file,{returnDetailedScanResult:true});
      useQr(result.data,run);
    }catch{if(run===scanRun)say('未识别到二维码，请使用清晰的原图，或改用文字配对。')}
  }
  scan.onclick=cameraOn;
  id('stopCamera').onclick=()=>{stopCamera();say('已关闭相机。')};
  loadImage.onclick=()=>picker.click();
  picker.onchange=()=>{const f=picker.files[0];picker.value='';fromImage(f)};
  const pairWindow=state.closest('dialog');
  pairWindow.addEventListener('paste',pasteImage);
  function pasteImage(e){
    if(steps.hidden||other.hidden||!e.clipboardData?.files?.length)return;
    const image=Array.from(e.clipboardData.files).find(f=>f.type.startsWith('image/'));
    if(image){e.preventDefault();fromImage(image)}
  }
  saveQr.onclick=()=>qr.toBlob(b=>{if(b)download(b,'手记-'+(firstRole?'发起码':'回应码')+'.png')},'image/png');
  const oneScan=id('oneScan');
  oneScan.onchange=()=>{intro.textContent=oneScan.checked?'另一端扫码一次即可。':'离线互扫需要两端都扫一次，仅适用于局域网直连。'};
  let signaling=null,probe=null;
  const probeButton=id('probePair');
  probeButton.onclick=async()=>{
    if(busy()||probeButton.disabled)return;
    probeButton.disabled=true;
    say('正在用随机数据检查配对服务，不会读取手记…');
    const test=probe=new AbortController();
    try{
      await JournalLink.probe(test.signal);
      if(!test.signal.aborted)say('本机加密收发正常。另一端也需能访问配对服务。');
    }catch{
      if(!test.signal.aborted)say('本机暂时无法连通配对服务。建议改用「设置与备份 → 云端同步」。');
    }finally{probeButton.disabled=false}
  };
  function disconnected(){
    incoming=outbound=null;requested=offered='';sending=receiving=awaiting=false;
    steps.hidden=true;
    id('pairedActions').hidden=true;
    id('oneScanInfo').hidden=id('pairRoles').hidden=false;
    refresh();
  }
  const drop=()=>{
    seq++;artTask?.abort();artTask=null;clearTimeout(timer);probe?.abort();dc?.leave?.();signaling?.abort();stopCamera();
    qr.hidden=true;qr.width=qr.height=1;out.value=input.value='';
    dc?.close();pc?.close();pc=dc=null;
    if(state.isConnected)disconnected();
  };
  id('stopPair').onclick=id('leavePair').onclick=()=>{
    drop();intro.textContent='可重新发起配对或扫码加入。';say('已断开。');
  };
  popupCleanup=()=>{pairWindow.removeEventListener('paste',pasteImage);drop()};
  read('preSync').then(old=>undo.hidden=!old).catch(()=>{});
  undo.onclick=async()=>{
    if(busy()||!confirm('恢复上次同步前的全部本机记录、分组、标签和作者资料？同步后的编辑也会撤销。'))return;
    writing=true;refresh();
    try{
      const old=await read('preSync');
      if(!old||!state.isConnected)return;
      await write({...old,preSync:null});
      ({local,folders,labels,authorStars,removed}=old);authorNotes=validNotes(old.authorNotes||authorNotes);
      closeModal();reset();toast('已恢复同步前的记录');
    }catch(e){error(e)}finally{writing=false;if(state.isConnected)refresh()}
  };
  function preview(data,initial='newer',channel=null){
    if(!review.isConnected)return;
    const start=compareSnapshot(data,initial);
    review.hidden=false;
    review.innerHTML='<b>'+(cloud?'云端 → 本机':channel?'对方 → 本机':'同步文件 → 本机')+' · 接收预览</b>'+
      '<label>接收方式<select id="receiveMode">'+modeOptions(initial)+'</select></label>'+
      '<div id="planDetails" class="stack"></div>'+
      '<div class="formEnd"><button id="skipNotes">取消</button><button id="mergeNotes" class="primary">确认同步</button></div>';
    refresh();
    const select=id('receiveMode'),details=id('planDetails'),merge=id('mergeNotes'),skip=id('skipNotes');
    let plan;
    function finish(result){
      review.hidden=true;review.replaceChildren();
      if(channel?.readyState==='open'){
        try{channel.send(result)}catch{}
      }
      refresh();
    }
    function draw(next){
      plan=next;
      const {mode,counts,incoming,deleted,metaChanges}=plan,mirror=mode==='mirror';
      const metaHint=mirror?'':(mode==='source'?'同名作者备注以来源为准。':'同名作者备注保留本机内容。')+
        '同 ID 文件夹保留本机设置。分类和作者资料独立合并。';
      details.innerHTML='<div class="'+(mirror?'red':'sub')+'">'+syncModes[mode][1]+metaHint+'</div>'+
        '<div>新增 '+counts.add+' · 更新 '+counts.update+' · 待选 '+counts.review+' · 跳过 '+counts.skip+
        (mirror?' · <strong class="red">删除 '+deleted.length+'</strong>':'')+'</div>'+
        (metaChanges.length?'<div class="sub">'+metaChanges.join('　')+'</div>':'')+
        (counts.review?'<div class="sub">待选项默认不勾选。同一 BOOTH 号可以有多条不同记录。</div>':'')+
        '<div class="poolList">'+deleted.map(r=>'<div class="listItem red"><span>删除 · '+esc(r.title)+(r.booth?' #'+esc(r.booth):'')+'</span></div>').join('')+
        incoming.map(({r,kind,prev,restoring})=>'<label class="check listItem">'+
          (mirror?'':'<input type="checkbox" '+(kind==='review'?'':'checked')+'>')+
          '<span>'+esc(r.title)+'<small>'+
          (kind==='add'?'新增':kind==='update'?'覆盖本机':restoring?'恢复本机已删除记录':prev?'同时间有差异 · 覆盖本机':'编号已存在 · 另存一篇')+
          (r.booth?' · #'+r.booth:'')+(r.updated?' · '+esc(new Date(r.updated).toLocaleString()):'')+'</small></span></label>').join('')+'</div>';
      merge.textContent=mirror?'全部替换本机数据':'确认同步';
      merge.classList.toggle('danger',mirror);
      const enable=()=>merge.disabled=!deleted.length&&!metaChanges.length&&!(mirror?incoming.length:details.querySelector('input:checked'));
      details.onchange=enable;enable();
    }
    draw(start);
    select.onchange=()=>{
      try{draw(compareSnapshot(data,select.value));say('请核对变更后再确认。')}
      catch(e){select.value=plan.mode;error(e)}
    };
    skip.onclick=()=>{if(!writing){finish('cancelled');say('已取消，本机未改动。')}};
    merge.onclick=async()=>{
      if(writing||merge.disabled)return;
      if(plan.mode==='mirror'&&!confirm('确定全部替换本机数据？来源共 '+plan.seen.size+' 条模组，将覆盖 '+plan.counts.update+
        ' 条、删除本机独有的 '+plan.deleted.length+' 条。文件夹、标签、收藏作者和作者备注也会替换。'))return;
      const chosen=Array.from(details.querySelectorAll('input'),b=>b.checked);
      writing=true;merge.disabled=skip.disabled=select.disabled=true;
      try{
        const count=await applySnapshot(plan,chosen);
        reset();
        if(!state.isConnected)return;
        finish('applied:'+plan.mode);undo.hidden=false;
        say('已同步到本机，写入 '+count+' 条，删除 '+plan.deleted.length+' 条。可恢复上次同步前的数据。');
      }catch(err){say(err?.message||'保存失败，请检查本机存储空间。')}
      finally{writing=false;merge.disabled=skip.disabled=select.disabled=false;if(state.isConnected)refresh()}
    };
    review.scrollIntoView({block:'nearest'});
  }
  function snapshotFile(){
    const blob=asJSON(syncSnapshot());
    if(blob.size>syncLimit)throw Error('资料超过 128 MB，请改用完整备份。');
    return blob;
  }
  id('outNotes').onclick=()=>{try{download(snapshotFile(),'幕间同步-'+today()+'.json')}catch(e){error(e)}};
  id('inNotes').onclick=()=>id('syncInput').click();
  id('syncInput').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file||busy())return;
    reading=true;refresh();
    try{
      if(file.size>syncLimit)throw Error('同步文件超过 128 MB。');
      preview(JSON.parse(await file.text()));
      say('已读取同步文件，请核对后确认。');
    }catch(e){error(e)}finally{reading=false;if(state.isConnected)refresh()}
  };
  if(cloud){
    const cleanup=popupCleanup;
    cloudPanel=WebDavSync.bind({preview,say,begin(){if(busy())return false;reading=true;refresh();return true},
      end(){reading=false;if(state.isConnected)refresh()}});
    popupCleanup=()=>{cloudPanel.close();cleanup()};
    return;
  }
  if(!globalThis.crypto?.subtle){
    buttons.forEach(b=>b.hidden=true);id('syncFile').open=true;
    say('浏览器无法使用加密配对，请通过 HTTPS 打开手记，或用文件同步。');return;
  }
  if(typeof RTCPeerConnection!=='function'){
    oneScan.disabled=true;
    intro.textContent='此浏览器不支持直连。扫码后可选择加密中转。';
  }
  id('copyPair').onclick=async()=>{
    try{await navigator.clipboard.writeText(out.value);toast('已复制')}
    catch{out.focus();out.select();toast('请复制已选中的配对码')}
  };
  // Only an explicit local click can create an outgoing snapshot. A pull
  // request alone never authorizes a read. Replies refer to the one active job.
  async function offerData(method){
    const channel=dc,version=seq;
    if(channel?.readyState!=='open')return;
    sending=true;refresh();
    say('正在整理记录并压缩文字…');
    try{
      const item=channel.fast?await JournalPack.pack(id('syncArt').checked,channel.fast===2):{blob:snapshotFile()};
      if(version!==seq||channel.readyState!=='open')return;
      outbound={...item,stage:'offer'};
      channel.send('offer:'+method+':'+item.blob.size+(item.format?':'+item.format:''));
      say('等待对方接收 · '+amount(item.blob.size)+(item.format?' 记录索引':''));
    }catch(e){
      if(version!==seq)return;
      outbound=null;sending=false;refresh();error(e);
      if(channel.readyState==='open')channel.send('declined');
    }
  }
  send.onclick=()=>{
    if(busy()||dc?.readyState!=='open')return;
    if(direction.value==='push')return offerData(mode.value);
    requested=mode.value;refresh();
    dc.send('pull:'+requested+(dc.fast&&!id('syncArt').checked?':lite':''));
    say('已请求对方发送，请在另一端点「同意发送」。');
  };
  id('denyPull').onclick=()=>{
    if(!offered)return;
    offered='';refresh();dc.send('declined');say('已拒绝，未发送任何记录。');
  };
  id('allowPull').onclick=()=>{
    if(!offered)return;
    const method=offered;offered='';offerData(method);
  };
  const amount=n=>n<1048576?Math.ceil(n/1024)+' KB':(n/1048576).toFixed(1)+' MB';
  function meter(label,size,version){
    const start=Date.now();
    let last=0;
    return (n,retry=0)=>{
      if(version!==seq)return;
      const now=Date.now();
      if(n<size&&!retry&&now-last<200)return;
      last=now;
      const rate=n&&now-start>350?' · '+amount(n*1000/(now-start))+'/s':'';
      say(label+' '+amount(n)+' / '+amount(size)+rate+(retry?' · 重试 '+retry+'/3':''));
    };
  }
  async function writable(channel){
    while(channel.readyState==='open'&&channel.bufferedAmount>2097152){
      await new Promise(resolve=>{
        const resume=()=>{clearTimeout(timer);channel.removeEventListener('bufferedamountlow',resume);resolve()};
        const timer=setTimeout(resume,350);
        channel.addEventListener('bufferedamountlow',resume,{once:true});
        if(channel.bufferedAmount<=1048576)resume();
      });
    }
  }
  async function stream(channel,data,version,progress){
    const chunk=Math.min(65536,channel.maxPacket||pc?.sctp?.maxMessageSize||65536);
    const slab=channel.blockSize||1048576;
    if(!channel.relay)channel.bufferedAmountLowThreshold=1048576;
    for(let i=0;i<data.size;i+=slab){
      const bytes=await data.slice(i,i+slab).arrayBuffer();
      if(version!==seq||channel.readyState!=='open')return;
      if(channel.relay)await channel.send(bytes);
      else for(let j=0;j<bytes.byteLength;j+=chunk){
        if(channel.bufferedAmount>2097152)await writable(channel);
        if(version!==seq||channel.readyState!=='open')return;
        channel.send(new Uint8Array(bytes,j,Math.min(chunk,bytes.byteLength-j)));
      }
      progress(i+bytes.byteLength);
    }
  }
  function sent(msg){
    outbound=null;sending=false;awaiting=true;refresh();
    say(msg+'，等待对方预览确认。');
  }
  async function sendChunks(channel,version){
    const item=outbound;
    item.stage=item.format?'mask':'sending';
    await stream(channel,item.blob,version,meter(item.format?'发送索引':'发送中',item.blob.size,version));
    if(version!==seq||outbound!==item)return;
    if(!item.format)sent('已发送');
    else if(item.stage==='mask')say('正在比对两端封面…');
  }
  async function sendArt(channel,version,mask){
    const item=outbound;
    item.stage='art';
    const {blob,count}=JournalPack.select(item,mask);
    const progress=meter('发送 '+count+' 张封面',blob.size,version);
    if(blob.size){
      progress(0);
      if(channel.relay){
        artTask=new AbortController();
        await channel.covers(item.token,blob,progress,artTask.signal);
      }else await stream(channel,blob,version,progress);
    }
    if(version!==seq||outbound!==item)return;
    sent('已发送 '+amount(item.blob.size+blob.size)+' · '+count+' 张封面');
  }
  async function finishArt(channel,version,packet,blob){
    const {pack,method}=packet;
    const data=await JournalPack.restore(pack,blob);
    if(version!==seq)return;
    if(pack.bytes&&channel.relay)channel.send('art-done');
    receiving=false;
    preview(data,method,channel);
    say(pack.omitted?'此次未传图片，缺图的新记录使用文字封面。':'已接收 '+pack.missing+' 张封面，复用 '+(pack.art.length-pack.missing)+' 张。请核对后确认。');
  }
  async function receiveIndex(channel,version,packet,blob){
    say('正在比对本机封面…');
    const pack=await JournalPack.unpack(blob,packet.format);
    if(version!==seq)return;
    const progress=meter('接收 '+pack.missing+' 张封面',pack.bytes,version);
    const next={method:packet.method,pack,progress,size:pack.bytes,bytes:0,parts:[]};
    if(pack.bytes&&!channel.relay)incoming=next;
    channel.send(pack.mask);
    if(!pack.bytes)return finishArt(channel,version,next,new Blob());
    progress(0);
    if(channel.relay){
      artTask=new AbortController();
      const photos=await channel.covers(pack.token,pack.bytes,progress,artTask.signal);
      if(version===seq)await finishArt(channel,version,next,photos);
    }
  }
  function listen(channel,session,version){
    if(version!==seq||dc||channel.label!=='interlude-2'){
      channel.close();
      if(version===seq&&!dc)say('两端版本不同，请都刷新手记后重新配对。');
      return;
    }
    dc=channel;dc.binaryType='arraybuffer';
    let opened=false;
    dc.onopen=async()=>{
      if(opened)return;
      opened=true;
      if(version!==seq)return;
      clearTimeout(timer);stopCamera();
      const code=channel.digits||[session.localDescription,session.remoteDescription].map(d=>d.sdp.match(/a=fingerprint:sha-256 ([\w:]+)/i)?.[1]).sort().join('/');
      const digits=channel.digits||await shaText(code);
      if(version!==seq||channel.readyState!=='open')return;
      qr.hidden=true;qr.width=qr.height=1;out.value=input.value='';
      id('pairRoute').textContent=channel.relay?'加密中转 · 未连通局域网。通过 ppng.io 传输。大量封面首次同步建议用 WebDAV。':'局域网直传 · 资料只在两端传输。';
      id('useCloud').hidden=!channel.relay;
      if(!channel.fast&&channel.digits)id('pairRoute').textContent+=' 对方使用旧版本，刷新到 v61 可跳过相同图片。';
      id('pairDigits').textContent='核对码　'+digits.slice(0,4).toUpperCase()+' '+digits.slice(4,8).toUpperCase();
      id('pairedActions').hidden=false;id('pairRoles').hidden=true;steps.hidden=true;
      intro.textContent='确认两端核对码一致。任选一端发起同步，关闭窗口会断开。';
      refresh();say('请选择数据来源和接收方式。');
      channel.start?.();
    };
    dc.onclose=e=>{if(version===seq){drop();id('useCloud').hidden=!channel.relay;intro.textContent='连接已断开。';say(e?.reason||'请重新发起配对。')}};
    dc.onmessage=async e=>{
      if(version!==seq)return;
      try{
        if(typeof e.data==='string'){
          const [type,method,len,format]=e.data.split(':');
          if(type==='art-done'&&channel.relay){
            if(outbound?.stage==='art'){
              sent('对方已收到封面');
              artTask?.abort();
            }
            return;
          }
          if(type==='busy'||type==='declined'){
            if(requested||outbound){
              requested='';outbound=null;sending=false;refresh();
              say(type==='busy'?'对方正在同步，请稍后从一端重试。':'对方未发送，本机未改动。');
            }
            return;
          }
          if(type==='ready'&&sending&&outbound?.stage==='offer')return await sendChunks(channel,version);
          if(type==='cancelled'||type==='applied'){
            if(awaiting){
              awaiting=false;refresh();
              say(type==='applied'&&Object.hasOwn(syncModes,method)?'对方已确认同步（'+syncModes[method][0]+'）。':'对方取消了此次同步。');
            }
            return;
          }
          if(!Object.hasOwn(syncModes,method))throw Error('同步方式无效，请刷新两端。');
          if(type==='pull'){
            if(busy())return channel.send('busy');
            if(channel.fast&&len==='lite')id('syncArt').checked=false;
            offered=method;refresh();
            id('pullText').textContent='对方请求读取本机数据（'+syncModes[method][0]+'）。仅对方会写入，本机不变。';
            say('请核对设备后决定是否发送。');return;
          }
          const size=Number(len);
          if(type!=='offer'||!Number.isSafeInteger(size)||size<=0||size>syncLimit)throw Error('收到的同步资料格式异常。');
          if(busy()&&!requested)return channel.send('busy');
          if(requested&&requested!==method)throw Error('接收方式与请求不一致，请重新连接。');
          requested='';receiving=true;refresh();
          if(format&&(!channel.fast||!['gzip','json'].includes(format)))throw Error('请刷新两端后重新配对。');
          incoming={size,method,format,bytes:0,parts:[],progress:meter(format?'接收索引':'接收中',size,version)};
          channel.send('ready');say('正在接收…');return;
        }
        if(outbound?.stage==='mask'&&e.data instanceof ArrayBuffer){
          try{await sendArt(channel,version,e.data)}catch(err){
            if(err.name==='AbortError'&&artTask?.signal.aborted)return;
            throw err;
          }
          return;
        }
        if(!incoming||!(e.data instanceof ArrayBuffer)||!e.data.byteLength||incoming.bytes+e.data.byteLength>incoming.size)
          throw Error('同步数据不完整。');
        incoming.parts.push(e.data);
        incoming.bytes+=e.data.byteLength;
        incoming.progress(incoming.bytes);
        if(incoming.bytes===incoming.size){
          const packet=incoming;incoming=null;
          const blob=new Blob(packet.parts);
          packet.parts=[];
          if(packet.pack)return await finishArt(channel,version,packet,blob);
          if(packet.format)return await receiveIndex(channel,version,packet,blob);
          const data=JSON.parse(await blob.text());
          if(version!==seq)return;
          receiving=false;preview(data,packet.method,channel);say('已收到资料，请核对后确认。');
        }
      }catch(err){if(version===seq){drop();id('useCloud').hidden=!channel.relay;error(err)}}
    };
    if(channel.readyState==='open')dc.onopen();
  }
  async function pair(first,offer=''){
    drop();
    const version=seq;
    firstRole=first;id('useCloud').hidden=true;id('syncArt').checked=true;
    const controller=signaling=new AbortController(),automatic=oneScan.checked;
    id('oneScanInfo').hidden=true;
    const active=()=>version===seq&&!controller.signal.aborted;
    const report=msg=>{if(active())say(msg)};
    const failPair=err=>{
      if(!active())return;
      drop();id('useCloud').hidden=false;intro.textContent='配对未完成，两端都没有写入记录。';
      error(err);
    };
    intro.textContent=first?(automatic?'另一端用「扫码加入」扫一次，3 分钟内有效。':'离线互扫 · 请用另一端扫描发起码。'):'扫描另一端的发起码，或从相册选择截图。';
    steps.hidden=false;own.hidden=true;qr.hidden=saveQr.hidden=true;
    other.hidden=first;manual.open=ownText.open=false;input.value=out.value='';
    id('pairRoles').hidden=id('inviteButtons').hidden=true;
    scan.textContent=first?'扫描回应码':'扫描发起码';
    apply.textContent=first?'完成配对':'连接';
    input.placeholder=first?'粘贴另一端的回应码':'粘贴发起端的配对码或链接';
    id('pairedActions').hidden=true;
    enablePairing(false);
    function localPeer(){
      if(pc)return pc;
      if(typeof RTCPeerConnection!=='function')throw Error('此浏览器没有开放 WebRTC。请双方启用联网单次扫码。');
      const session=pc=new RTCPeerConnection({iceServers:[]});
      session.ondatachannel=e=>listen(e.channel,session,version);
      session.onconnectionstatechange=()=>{
        if(active()&&session.connectionState==='failed')failPair(Error('局域网直连失败，请改用联网单次扫码。'));
      };
      return session;
    }
    async function output(code){
      if(!active()||dc?.readyState==='open')return;
      out.value=code;own.hidden=false;
      id('codeLabel').textContent=first?(automatic?'单次配对码':'离线发起码'):'离线回应码';
      try{
        await showPairQr(qr,first,code,()=>active()&&dc?.readyState!=='open');
        if(!active()||dc?.readyState==='open')return;
        saveQr.hidden=false;
      }catch{
        if(!active())return;
        ownText.open=true;report('二维码组件加载失败，可复制文字配对码。');
      }
    }
    async function online(code){
      try{
        const channel=await JournalLink.connect(code,first,controller.signal,report,()=>directCandidate(controller.signal));
        if(!active()){channel.close();return}
        listen(channel,null,version);
      }catch(e){failPair(e)}
    }
    apply.onclick=async()=>{
      if(!active()||!input.value.trim())return report('请先扫码或输入配对码。');
      stopCamera();enablePairing(false);
      try{
        const code=parsePairQr(input.value.trim(),first);
        if(JournalLink.valid(code)){
          if(!automatic)throw Error('这是联网配对码。请取消本次配对后，勾选联网单次扫码，或让发起端选择离线互扫。');
          other.hidden=true;
          intro.textContent='正在配对，请保持两端页面打开。';
          return await online(code);
        }
        if(automatic)throw Error('对方使用了旧版或离线配对码。请在两端打开 v61，勾选「联网单次扫码」后重新发起。');
        const sdp=await decodePairing(code);
        if(!active())return;
        const session=localPeer();
        report(first?'正在连接…':'正在生成离线回应码…');
        await session.setRemoteDescription({type:first?'answer':'offer',sdp});
        if(!active())return;
        other.hidden=own.hidden=true;
        if(!first){
          const answer=await gatherPairing(session,await session.createAnswer());
          if(!active())return;
          intro.textContent='离线互扫 · 请让发起设备扫描回应码。';
          report('等待发起端回扫。');await output(answer);
        }else{
          intro.textContent='已收到回应，正在建立局域网直连。';
        }
        if(active()&&dc?.readyState!=='open')timer=setTimeout(()=>failPair(Error('离线互扫超时，请改用联网单次扫码。')),90000);
      }catch(e){
        if(!active())return;
        if(pc?.remoteDescription)return failPair(e);
        other.hidden=false;error(e);enablePairing(true);
      }
    };
    try{
      if(first&&automatic){
        const code=JournalLink.invite();
        report('等待另一端扫码…');
        await output(code);
        if(active())await online(code);
      }else if(first){
        const session=localPeer();
        listen(session.createDataChannel('interlude-2',{ordered:true}),session,version);
        report('正在生成离线发起码…');
        await output(await gatherPairing(session,await session.createOffer()));
        if(active()){other.hidden=false;enablePairing(true);report('请在另一端扫码后，用本机扫描回应码。')}
      }else{
        enablePairing(true);
        if(offer){input.value=offer;apply.click()}
        else cameraOn();
      }
    }catch(e){failPair(e)}
  }
  buttons.forEach((b,i)=>b.onclick=()=>pair(!i).catch(error));
  if(invite){
    if(!JournalLink.valid(invite)&&!invite.startsWith('MJ3.'))oneScan.checked=false;
    id('pairRoles').hidden=true;id('inviteButtons').hidden=false;
    intro.textContent='收到手记配对邀请。请确认是自己的设备发起的，加入后不会自动发送记录。';
    id('acceptInvite').onclick=()=>pair(false,invite).catch(error);
    id('dismissInvite').onclick=closeModal;
  }
}
