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
    if(prev&&JSON.stringify(normalize(prev))===JSON.stringify(r)){counts.skip++;continue}
    const review=!mirror&&(prev?mode==='newer'&&r.updated===prev.updated:booth.has(r.booth)||deletions.has(r.id));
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
  page.search='?v=59';page.hash='pair='+code;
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
  if(!first&&code.length<=36000&&oneScanPattern.test(code))return code;
  if(!/^MJ(?:1[ZT]|2T)[a-zA-Z0-9+/]+={0,2}$/.test(code)||code.length>36000)throw Error('二维码不是有效的手记配对码。');
  return code;
}
// The offer and random secret travel in the QR fragment only. A temporary
// public topic carries just the encrypted answer, never any library data.
const oneScanPattern=/^MJ3\.([a-f0-9]{64})\.(MJ(?:1[ZT]|2T)[a-zA-Z0-9+/]+={0,2})$/;
function singleInvite(offer){
  const secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
  return 'MJ3.'+secret+'.'+offer;
}
async function replyRoute(invite){
  const [,secret,offer]=invite.match(oneScanPattern);
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(secret.match(/../g),h=>parseInt(h,16)),'AES-GCM',false,['encrypt','decrypt']);
  const topic='mj-'+(await shaText(invite)).slice(0,40);
  const params=iv=>({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(offer)});
  return {key,topic,params};
}
async function postReply(invite,answer,signal){
  const {key,topic,params}=await replyRoute(invite);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const sealed=await crypto.subtle.encrypt(params(iv),key,new TextEncoder().encode(answer));
  if(sealed.byteLength>3000)throw Error('回应码过长');
  const body=btoa(String.fromCharCode(...iv,...new Uint8Array(sealed)));
  const res=await fetch('https://ntfy.sh/'+topic+'?cache=no&firebase=no',{
    method:'POST',body,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal
  });
  if(!res.ok)throw Error('回应未送达');
}
async function waitForReply(invite,signal,receive,offline){
  const {key,topic,params}=await replyRoute(invite);
  if(signal.aborted)return false;
  return new Promise(resolve=>{
    const socket=new WebSocket('wss://ntfy.sh/'+topic+'/ws');
    let ready=false,closed=false;
    function stop(){
      if(closed)return;
      closed=true;clearTimeout(timeout);signal.removeEventListener('abort',stop);
      socket.close();
      if(!ready)resolve(false);
    }
    function lost(){
      if(closed)return;
      stop();
      if(ready)offline();
    }
    let timeout=setTimeout(lost,5500);
    signal.addEventListener('abort',stop,{once:true});
    socket.onclose=socket.onerror=lost;
    socket.onmessage=async e=>{
      if(closed||typeof e.data!=='string'||e.data.length>8192)return;
      try{
        const event=JSON.parse(e.data);
        if(event.topic!==topic)return;
        if(!ready&&event.event==='open'){
          ready=true;clearTimeout(timeout);timeout=setTimeout(lost,180000);
          resolve(true);return;
        }
        if(!ready||event.event!=='message'||typeof event.message!=='string'||event.message.length>4096)return;
        const bytes=Uint8Array.from(atob(event.message),c=>c.charCodeAt(0));
        const plain=await crypto.subtle.decrypt(params(bytes.slice(0,12)),key,bytes.slice(12));
        const answer=parsePairQr(new TextDecoder().decode(plain),true);
        if(closed)return;
        stop();receive(answer);
      }catch{/* Ignore unrelated or invalid messages on the public topic. */}
    };
  });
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
function syncDevices(invite=''){
  if(typeof invite!=='string')invite='';
  modal('设备同步','<div class="stack pairing"><div class="note" id="pairIntro">两台设备连接同一 Wi-Fi。一端发起配对，另一端用「扫码加入」扫一次即可。</div>'+
    '<div id="oneScanInfo"><label class="check"><input type="checkbox" id="oneScan" checked>单次扫码配对</label><div class="sub">通过 ntfy.sh 转发加密的配对回应，服务可见网络地址。模组和封面只在设备间直传。取消勾选可离线互扫。</div></div>'+
    '<div class="two" id="pairRoles"><button id="makePair" class="primary">发起配对</button><button id="joinPair">扫码加入</button></div>'+
    '<div id="pairSteps" class="stack" hidden>'+
    '<div id="pairOwn" hidden><div class="between"><b id="codeLabel">发起码</b><button class="link" id="saveQr" hidden>保存二维码</button></div>'+
    '<canvas id="pairQr" hidden aria-label="配对二维码"></canvas>'+
    '<details id="codeDetails"><summary>显示文字配对码</summary><textarea rows="2" id="pairOutput" aria-label="本机配对码" readonly></textarea><button class="link" id="copyPair">复制配对码</button></details></div>'+
    '<button id="fallbackScan" hidden class="link">没有连上？改用回应码</button>'+
    '<div id="pairOther"><div class="two"><button id="scanPair">扫码</button><button id="readPairImage">从图片识别</button></div>'+
    '<input type="file" id="pairImage" accept="image/*" hidden>'+
    '<div id="cameraWrap" hidden><video id="pairVideo" muted playsinline aria-label="扫描配对码"></video><button id="stopCamera" class="link">关闭相机</button></div>'+
    '<details id="manualPair"><summary>使用文字配对</summary><textarea id="pairInput" rows="3" maxlength="36000" spellcheck="false" aria-label="另一台设备的配对码"></textarea>'+
    '<button id="applyPair" class="primary">连接</button></details></div></div>'+
    '<div class="sub" id="pairState" role="status"></div>'+
    '<div class="stack" id="pairedActions" hidden><b id="pairDigits"></b>'+
    '<div id="syncChoices" class="stack"><div class="two syncFields">'+
    '<label>同步方向<select id="syncDirection"><option value="push">本机 → 对方</option><option value="pull">对方 → 本机</option></select></label>'+
    '<label>接收方式<select id="syncMode">'+modeOptions('newer')+'</select></label></div>'+
    '<span id="syncHint" class="sub"></span><button id="sendNotes" class="primary">发送本机数据</button></div>'+
    '<div id="pullInvite" class="stack" hidden><b id="pullText"></b><div class="two"><button id="denyPull">拒绝</button><button class="primary" id="allowPull">同意发送</button></div></div></div>'+
    '<div id="inviteButtons" class="two" hidden><button class="primary" id="acceptInvite">加入配对</button><button id="dismissInvite">取消</button></div>'+
    '<div class="stack" id="syncReview" hidden></div>'+
    '<details id="syncFile"><summary>也可以用文件同步</summary><p class="sub">导出后将文件传到自己的另一台设备，点「读取同步文件」选择方式并预览。</p>'+
    '<div class="row"><button id="outNotes">导出同步文件</button><button id="inNotes">读取同步文件</button>'+
    '<input type="file" id="syncInput" hidden accept=".json,application/json"></div></details>'+
    '<p class="sub">配对码只给自己的设备。核对两端数字一致后再发送，关闭窗口即断开。同步包含本机模组（含封面、评价、购买备注）、文件夹、标签、收藏作者和作者备注。不同步密钥和网站偏好。单次上限 128 MB。</p>'+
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
  let outbound=null,requested='',offered='',sending=false,reading=false,awaiting=false;
  function busy(){
    return !!(requested||offered||sending||reading||receiving||writing||awaiting||!review.hidden);
  }
  function refresh(){
    const pull=direction.value==='pull',hint=id('syncHint');
    const locked=busy();
    choices.hidden=!!offered||!review.hidden;
    request.hidden=!offered;
    send.disabled=direction.disabled=mode.disabled=id('inNotes').disabled=undo.disabled=locked;
    buttons.forEach(b=>b.disabled=locked);
    hint.classList.toggle('red',mode.value==='mirror');
    hint.textContent=(pull?'对方同意发送后，由本机预览确认。':'由对方预览确认，本机不变。')+syncModes[mode.value][1];
    send.textContent=pull?'请求对方发送':'发送本机数据';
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
  const oneScan=id('oneScan'),fallback=id('fallbackScan');
  let signaling=null;
  function disconnected(){
    incoming=outbound=null;requested=offered='';sending=receiving=awaiting=false;
    id('pairedActions').hidden=true;
    id('oneScanInfo').hidden=id('pairRoles').hidden=false;
    refresh();
  }
  const drop=()=>{
    seq++;clearTimeout(timer);signaling?.abort();stopCamera();
    dc?.close();pc?.close();pc=dc=null;
    if(state.isConnected)disconnected();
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
    review.innerHTML='<b>'+(channel?'对方 → 本机':'同步文件 → 本机')+' · 接收预览</b>'+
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
  if(typeof RTCPeerConnection!=='function'){
    buttons.forEach(b=>b.hidden=true);id('syncFile').open=true;
    say('此浏览器没有开放 WebRTC，可用文件同步记录。');return;
  }
  id('copyPair').onclick=async()=>{
    try{await navigator.clipboard.writeText(out.value);toast('已复制')}
    catch{out.focus();out.select();toast('请复制已选中的配对码')}
  };
  // Only an explicit local click can create an outgoing snapshot. A pull
  // request alone never authorizes a read. Replies refer to the one active job.
  function offerData(method){
    if(dc?.readyState!=='open')return;
    try{
      outbound=snapshotFile();
      sending=true;refresh();
      dc.send('offer:'+method+':'+outbound.size);
      say('等待对方接收…');
    }catch(e){
      outbound=null;sending=false;refresh();error(e);
      if(dc?.readyState==='open')dc.send('declined');
    }
  }
  send.onclick=()=>{
    if(busy()||dc?.readyState!=='open')return;
    if(direction.value==='push')return offerData(mode.value);
    requested=mode.value;refresh();
    dc.send('pull:'+requested);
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
  async function sendChunks(channel,version){
    const data=outbound,chunk=Math.min(16384,pc.sctp?.maxMessageSize||16384);
    outbound=null;
    for(let i=0;i<data.size;i+=chunk){
      while(channel.bufferedAmount>524288&&channel.readyState==='open')await new Promise(r=>setTimeout(r,40));
      const bytes=await data.slice(i,i+chunk).arrayBuffer();
      if(version!==seq||channel.readyState!=='open')return;
      channel.send(bytes);
      say('发送中 '+Math.floor(100*Math.min(data.size,i+chunk)/data.size)+'%');
    }
    sending=false;awaiting=true;refresh();say('已发送，等待对方预览确认。');
  }
  function listen(channel,session,version){
    if(version!==seq||dc||channel.label!=='interlude-2'){
      channel.close();
      if(version===seq&&!dc)say('两端版本不同，请都刷新手记后重新配对。');
      return;
    }
    dc=channel;dc.binaryType='arraybuffer';
    dc.onopen=async()=>{
      if(version!==seq)return;
      clearTimeout(timer);signaling?.abort();stopCamera();
      const code=[session.localDescription,session.remoteDescription].map(d=>d.sdp.match(/a=fingerprint:sha-256 ([\w:]+)/i)?.[1]).sort().join('/');
      const digits=await shaText(code);
      if(version!==seq||channel.readyState!=='open')return;
      id('pairDigits').textContent='核对码　'+digits.slice(0,4).toUpperCase()+' '+digits.slice(4,8).toUpperCase();
      id('pairedActions').hidden=false;id('pairRoles').hidden=true;steps.hidden=true;
      intro.textContent='确认两端核对码一致。任选一端发起同步，关闭窗口会断开。';
      refresh();say('已连接。请选择数据来源和接收方式。');
    };
    dc.onclose=()=>{if(version===seq){drop();say('连接已断开。请确认两端都已刷新到最新版后重新配对。')}};
    dc.onmessage=async e=>{
      if(version!==seq)return;
      try{
        if(typeof e.data==='string'){
          const [type,method,len]=e.data.split(':');
          if(type==='busy'||type==='declined'){
            if(requested||outbound){
              requested='';outbound=null;sending=false;refresh();
              say(type==='busy'?'对方正在同步，请稍后从一端重试。':'对方未发送，本机未改动。');
            }
            return;
          }
          if(type==='ready'&&sending&&outbound)return await sendChunks(channel,version);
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
            offered=method;refresh();
            id('pullText').textContent='对方请求读取本机数据（'+syncModes[method][0]+'）。仅对方会写入，本机不变。';
            say('请核对设备后决定是否发送。');return;
          }
          const size=Number(len);
          if(type!=='offer'||!Number.isSafeInteger(size)||size<=0||size>syncLimit)throw Error('收到的同步资料格式异常。');
          if(busy()&&!requested)return channel.send('busy');
          if(requested&&requested!==method)throw Error('接收方式与请求不一致，请重新连接。');
          requested='';receiving=true;refresh();
          incoming={size,method,bytes:0,parts:[]};
          channel.send('ready');say('正在接收…');return;
        }
        if(!incoming||!(e.data instanceof ArrayBuffer)||!e.data.byteLength||incoming.bytes+e.data.byteLength>incoming.size)
          throw Error('同步数据不完整。');
        incoming.parts.push(e.data);
        incoming.bytes+=e.data.byteLength;
        say('接收中 '+Math.floor(100*incoming.bytes/incoming.size)+'%');
        if(incoming.bytes===incoming.size){
          const packet=incoming;incoming=null;
          const data=JSON.parse(await new Blob(packet.parts).text());
          if(version!==seq)return;
          receiving=false;preview(data,packet.method,channel);say('已收到资料，请核对后确认。');
        }
      }catch(err){if(version===seq){drop();error(err)}}
    };
  }
  async function pair(first,offer=''){
    drop();
    const version=seq;
    firstRole=first;
    const controller=signaling=new AbortController(),automatic=oneScan.checked;
    id('oneScanInfo').hidden=true;fallback.hidden=true;
    intro.textContent=first?'请用另一台设备扫描发起码。':'扫描另一台设备的发起码，或从相册选择截图。';
    let quick=false;
    function manualAnswer(){
      if(version!==seq||session.remoteDescription||dc?.readyState==='open')return;
      quick=false;fallback.hidden=true;other.hidden=false;
      intro.textContent='手动配对 · 在本机扫描另一端的回应码，或粘贴截图。';
      say('可在另一台设备点「显示回应码」。');
    }
    fallback.onclick=manualAnswer;
    steps.hidden=false;own.hidden=true;qr.hidden=saveQr.hidden=true;
    other.hidden=false;manual.open=ownText.open=false;input.value=out.value='';
    id('pairRoles').hidden=false;id('inviteButtons').hidden=true;
    fallback.textContent='没有连上？改用回应码';
    scan.textContent=first?'扫描回应码':'扫描发起码';
    apply.textContent=first?'完成配对':'生成回应码';
    input.placeholder=first?'粘贴另一台设备的回应码':'粘贴发起设备的发起码';
    id('pairedActions').hidden=true;
    enablePairing(false);
    const session=pc=new RTCPeerConnection({iceServers:[]});
    session.ondatachannel=e=>listen(e.channel,session,version);
    session.onconnectionstatechange=()=>{
      if(version===seq&&session.connectionState==='failed')say('连接失败，请确认两台设备在同一网络，或改用同步文件。');
    };
    async function output(code){
      if(version!==seq||dc?.readyState==='open'||(first&&session.remoteDescription))return;
      out.value=code;own.hidden=false;
      id('codeLabel').textContent=first?'发起码':'回应码';
      try{
        await showPairQr(qr,first,code,()=>version===seq);
        if(version!==seq||dc?.readyState==='open'||(first&&session.remoteDescription))return;
        saveQr.hidden=false;
        if(quick)say('等待扫码，3 分钟内有效。无需回扫。');
        else say(first?'请在另一端扫码后，用本机扫描回应码。':'请在发起设备点「扫描回应码」，也可使用图片或文字配对。');
      }catch{
        if(version!==seq)return;
        ownText.open=true;say('当前无法显示二维码，请复制文字配对码。');
      }
    }
    apply.onclick=async()=>{
      if(version!==seq||!input.value.trim())return say('请先扫码或输入配对码。');
      stopCamera();enablePairing(false);
      try{
        const code=parsePairQr(input.value.trim(),first);
        const single=!first&&oneScanPattern.exec(code);
        const sdp=await decodePairing(single?single[2]:code);
        if(version!==seq)return;
        say(first?'正在连接…':'正在生成回应码…');
        await session.setRemoteDescription({type:first?'answer':'offer',sdp});
        if(version!==seq)return;
        other.hidden=own.hidden=fallback.hidden=true;
        if(!first){
          const answer=await gatherPairing(session,await session.createAnswer());
          if(version!==seq)return;
          const showAnswer=async()=>{
            if(version!==seq||dc?.readyState==='open')return;
            clearTimeout(timer);fallback.hidden=true;
            intro.textContent='请让发起设备扫描回应码。';
            await output(answer);
          };
          if(single&&automatic){
            intro.textContent='已扫码，正在自动连接。';
            say('正在回传加密的配对回应…');
            timer=setTimeout(()=>controller.abort(),8500);
            try{
              await postReply(code,answer,controller.signal);
              clearTimeout(timer);
              if(version!==seq||dc?.readyState==='open')return;
              say('已回传，等待设备直连。无需回扫。');
              fallback.hidden=false;fallback.textContent='显示回应码';fallback.onclick=showAnswer;
              timer=setTimeout(showAnswer,16000);
              return;
            }catch{
              if(version!==seq||dc?.readyState==='open')return;
              clearTimeout(timer);
            }
          }
          await showAnswer();
        }else{
          controller.abort();
          intro.textContent='已收到回应，正在建立设备直连。';
        }
        if(version===seq&&dc?.readyState!=='open')timer=setTimeout(()=>say('尚未连上，请确认在同一 Wi-Fi 下，或改用同步文件。'),60000);
      }catch(e){
        if(version!==seq)return;
        other.hidden=false;
        if(session.remoteDescription){
          say('连接没有完成，请重新发起配对，或使用同步文件。');
        }else{
          error(e);enablePairing(true);
        }
      }
    };
    if(first){
      listen(session.createDataChannel('interlude-2',{ordered:true}),session,version);
      say('正在生成发起码…');
      const offerCode=await gatherPairing(session,await session.createOffer());
      if(version!==seq)return;
      let code=offerCode;
      if(automatic){
        say('正在准备单次扫码…');
        try{
          const inviteCode=singleInvite(offerCode);
          quick=await waitForReply(inviteCode,controller.signal,answer=>{
            if(version!==seq||session.remoteDescription||apply.disabled)return;
            input.value=answer;apply.click();
          },manualAnswer);
          if(quick)code=inviteCode;
        }catch{quick=false}
      }
      if(version!==seq)return;
      other.hidden=quick;fallback.hidden=!quick;
      intro.textContent=quick?'另一端打开「设备同步 → 扫码加入」，扫一次即可。':
        (automatic?'单次扫码服务暂不可用。':'离线配对。')+'请两端互扫。';
      enablePairing(true);
      await output(code);
    }else{
      enablePairing(true);
      if(offer){input.value=offer;apply.click()}
      else cameraOn();
    }
  }
  buttons.forEach((b,i)=>b.onclick=()=>pair(!i).catch(error));
  if(invite){
    id('pairRoles').hidden=true;id('inviteButtons').hidden=false;
    intro.textContent='收到手记配对邀请。请确认是自己的设备发起的，加入后不会自动发送记录。';
    id('acceptInvite').onclick=()=>pair(false,invite).catch(error);
    id('dismissInvite').onclick=closeModal;
  }
}
