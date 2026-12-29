'use strict';
// Transfer a whitelisted snapshot, never browser settings or script credentials.
const syncLimit=128*1024*1024;
function syncSnapshot(){
  return {format:'interlude-1',folders:checkTree(folders),labels:validStars(labels),
    authorStars:validStars(authorStars),authorNotes:validNotes(authorNotes),records:local.filter(r=>!r.demo).map(r=>({...normalize(r),shared:false}))};
}
function compareSnapshot(data){
  if(data?.format!=='interlude-1'||!Array.isArray(data.records)||data.records.length>25000||
    !Array.isArray(data.folders)||data.folders.length>2000)throw Error('无法识别同步文件。');
  const tree=checkTree(data.folders),empty=!local.length&&JSON.stringify(folders)===JSON.stringify(initialFolders);
  const merged=empty?tree:checkTree([...folders,...tree.filter(f=>!folder(f.id))]);
  const rows=libraryRows(),seen=new Set(),known=new Map(rows.map(x=>[x.id,x]));
  const booth=new Set(rows.map(x=>x.booth).filter(Boolean)),deletions=new Set(removed);
  const incoming=[],counts={add:0,update:0,skip:0,review:0};
  for(const raw of data.records){
    if(!raw||!/^[\w-]{1,90}$/.test(raw.id)||typeof raw.id!=='string'||seen.has(raw.id))throw Error('记录编号缺失或重复。');
    seen.add(raw.id);
    if(deletions.has(raw.id)){counts.skip++;continue}
    const r=normalize(raw,merged),prev=known.get(r.id);
    r.shared=prev?.shared===true;
    if(prev&&r.updated<prev.updated){counts.skip++;continue}
    if(prev&&JSON.stringify(normalize(prev,merged))===JSON.stringify(r)){counts.skip++;continue}
    const review=prev?r.updated===prev.updated:r.booth&&booth.has(r.booth);
    const kind=review?'review':prev?'update':'add';
    counts[kind]++;
    incoming.push({r,kind,prev});
  }
  return {incoming,counts,folders:merged,authorStars:unique([...authorStars,...validStars(data.authorStars)]),
    authorNotes:{...validNotes(data.authorNotes),...authorNotes},
    labels:unique([...labels,...validStars(data.labels)])};
}
async function applySnapshot(plan,chosen){
  const changes=plan.incoming.filter((_,i)=>chosen[i]).map(({r,prev})=>{
    if(prev?.image&&!r.image&&!r.design)return {...r,image:prev.image};
    return r;
  });
  const next={local:mergeLocal(changes),folders:plan.folders,labels:plan.labels,authorStars:plan.authorStars,authorNotes:plan.authorNotes||authorNotes};
  // Keep a single local rollback copy in the same transaction.
  await write({...next,preSync:{local,folders,labels,authorStars,authorNotes,removed}});
  ({local,folders,labels,authorStars,authorNotes}=next);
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
  page.search='?v=56';page.hash='pair='+code;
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
  }else if(/^MJ(?:1[ZT]|2T)/.test(s))code=s;
  if(!/^MJ(?:1[ZT]|2T)[a-zA-Z0-9+/]+={0,2}$/.test(code)||code.length>36000)throw Error('二维码不是有效的手记配对码。');
  return code;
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
  modal('设备同步','<div class="stack pairing"><div class="note" id="pairIntro">两台设备连接同一 Wi-Fi。一台显示二维码，另一台扫码后会生成回应码。发起端再扫一下即可连接。</div>'+
    '<div class="two" id="pairRoles"><button id="makePair" class="primary">发起配对</button><button id="joinPair">扫码加入</button></div>'+
    '<div id="pairSteps" class="stack" hidden>'+
    '<div id="pairOwn" hidden><div class="between"><b id="codeLabel">发起码</b><button class="link" id="saveQr" hidden>保存二维码</button></div>'+
    '<canvas id="pairQr" hidden aria-label="配对二维码"></canvas>'+
    '<details id="codeDetails"><summary>显示文字配对码</summary><textarea rows="2" id="pairOutput" aria-label="本机配对码" readonly></textarea><button class="link" id="copyPair">复制配对码</button></details></div>'+
    '<div id="pairOther"><div class="two"><button id="scanPair">扫码</button><button id="readPairImage">从图片识别</button></div>'+
    '<input type="file" id="pairImage" accept="image/*" hidden>'+
    '<div id="cameraWrap" hidden><video id="pairVideo" muted playsinline aria-label="扫描配对码"></video><button id="stopCamera" class="link">关闭相机</button></div>'+
    '<details id="manualPair"><summary>使用文字配对</summary><textarea id="pairInput" rows="3" maxlength="36000" spellcheck="false" aria-label="另一台设备的配对码"></textarea>'+
    '<button id="applyPair" class="primary">连接</button></details></div></div>'+
    '<div class="sub" id="pairState" role="status"></div>'+
    '<div class="stack" id="pairedActions" hidden><b id="pairDigits"></b><span>请核对两端数字一致后再发送。需要双向同步时，两边各发送一次。</span>'+
    '<button id="sendNotes" class="primary">发送本机记录</button></div>'+
    '<div id="inviteButtons" class="two" hidden><button class="primary" id="acceptInvite">生成回应码</button><button id="dismissInvite">取消</button></div>'+
    '<div class="stack" id="syncReview" hidden></div>'+
    '<details id="syncFile"><summary>也可以用文件同步</summary><p class="sub">导出后将文件传到自己的另一台设备，点「读取同步文件」预览再合并。</p>'+
    '<div class="row"><button id="outNotes">导出同步文件</button><button id="inNotes">读取同步文件</button>'+
    '<input type="file" id="syncInput" hidden accept=".json,application/json"></div></details>'+
    '<p class="sub">配对码只给自己的设备。扫码后仍需手动发送，关闭窗口即断开。只传本机记录（含封面、评价、购买备注）、文件夹、标签和收藏作者，不传密钥、网站偏好和删除操作。单次上限 128 MB。</p>'+
    '<button id="undoSync" hidden class="link">恢复上次合并前的本机记录</button></div>');
  let pc=null,dc=null,seq=0,timer=0,incoming=null,receiving=false,writing=false;
  const state=id('pairState'),steps=id('pairSteps'),own=id('pairOwn'),other=id('pairOther'),
    input=id('pairInput'),out=id('pairOutput'),send=id('sendNotes'),review=id('syncReview'),undo=id('undoSync'),
    buttons=[id('makePair'),id('joinPair')];
  const say=s=>{if(state.isConnected)state.textContent=s};
  const error=e=>say(e instanceof DOMException?'配对未完成。请重新配对，或改用同步文件。':e?.message||'连接失败，可以改用同步文件。');
  const scan=id('scanPair'),loadImage=id('readPairImage'),picker=id('pairImage'),qr=id('pairQr'),
    manual=id('manualPair'),saveQr=id('saveQr'),video=id('pairVideo'),camera=id('cameraWrap'),
    ownText=id('codeDetails'),apply=id('applyPair'),intro=id('pairIntro');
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
  const drop=()=>{seq++;clearTimeout(timer);stopCamera();dc?.close();pc?.close();pc=dc=null;incoming=null;receiving=false};
  popupCleanup=()=>{pairWindow.removeEventListener('paste',pasteImage);drop()};
  read('preSync').then(old=>undo.hidden=!old).catch(()=>{});
  undo.onclick=async()=>{
    if(writing||!confirm('恢复上次合并前的全部本机记录和分组？合并后的编辑也会撤销。'))return;
    try{
      const old=await read('preSync');
      if(!old||!state.isConnected)return;
      await write({...old,preSync:null});
      ({local,folders,labels,authorStars,removed}=old);authorNotes=validNotes(old.authorNotes||authorNotes);
      closeModal();reset();toast('已恢复合并前的记录');
    }catch(e){error(e)}
  };
  function preview(data){
    if(!review.isConnected)return;
    const plan=compareSnapshot(data),{counts,incoming}=plan;
    review.hidden=false;
    review.innerHTML='<b>合并预览</b><span>新增 '+counts.add+' 篇，更新 '+counts.update+' 篇，待确认 '+counts.review+' 篇，跳过 '+counts.skip+' 篇。</span>'+
      '<p class="sub">按记录 ID 对照，默认选择新增和对方较新的记录。同一 BOOTH 号不同记录、时间相同但内容不同的记录，需手动勾选。会合并新增的文件夹、标签和收藏作者，同 ID 文件夹保留本机设置。</p>'+
      '<div class="poolList">'+incoming.map(({r,kind,prev})=>'<label class="check listItem"><input type="checkbox" '+(kind==='review'?'':'checked')+'><span>'+esc(r.title)+'<small>'+
       (kind==='add'?'新增':kind==='update'?'更新':prev?'同时间有差异 · 覆盖本机':'编号已存在 · 另存一篇')+
       (r.booth?' · #'+r.booth:'')+(r.updated?' · '+esc(new Date(r.updated).toLocaleString()):'')+'</small></span></label>').join('')+'</div>'+
       '<div class="formEnd"><button id="skipNotes">忽略</button><button id="mergeNotes" class="primary">合并到本机</button></div>';
    id('skipNotes').onclick=()=>{review.hidden=true;review.replaceChildren()};
    id('mergeNotes').onclick=async e=>{
      if(writing)return;
      const chosen=Array.from(review.querySelectorAll('input'),b=>b.checked);
      writing=true;e.target.disabled=true;
      try{
        const count=await applySnapshot(plan,chosen);
        review.hidden=true;review.replaceChildren();undo.hidden=false;
        reset();say('已合并 '+count+' 篇，分组、标签和收藏作者已更新。');
      }catch(err){error(err)}finally{e.target.disabled=false;writing=false}
    };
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
    if(!file)return;
    try{
      if(file.size>syncLimit)throw Error('同步文件超过 128 MB。');
      if(!review.hidden||receiving)throw Error('请先处理当前收到的记录。');
      preview(JSON.parse(await file.text()));
    }catch(e){error(e)}
  };
  if(typeof RTCPeerConnection!=='function'){
    buttons.forEach(b=>b.hidden=true);id('syncFile').open=true;
    say('此浏览器没有开放 WebRTC，可用文件合并记录。');return;
  }
  id('copyPair').onclick=async()=>{
    try{await navigator.clipboard.writeText(out.value);toast('已复制')}
    catch{out.focus();out.select();toast('请复制已选中的配对码')}
  };
  function listen(channel,session,version){
    if(version!==seq||dc||channel.label!=='interlude-1'){channel.close();return}
    dc=channel;dc.binaryType='arraybuffer';
    dc.onopen=async()=>{
      if(version!==seq)return;
      clearTimeout(timer);stopCamera();
      const code=[session.localDescription,session.remoteDescription].map(d=>d.sdp.match(/a=fingerprint:sha-256 ([\w:]+)/i)?.[1]).sort().join('/');
      const digits=await shaText(code);
      if(version!==seq)return;
      id('pairDigits').textContent='核对码　'+digits.slice(0,4).toUpperCase()+' '+digits.slice(4,8).toUpperCase();
      id('pairedActions').hidden=false;send.disabled=false;steps.hidden=true;
      intro.textContent='配对完成。关闭窗口后连接会断开。';
      say('已连接。每一端自行决定是否发送和合并记录。');
    };
    dc.onclose=()=>{if(version===seq){say('连接已断开。');id('pairedActions').hidden=true;incoming=null;receiving=false}};
    dc.onmessage=async e=>{
      if(version!==seq)return;
      try{
        if(typeof e.data==='string'){
          if(e.data==='busy'){say('对方仍有未处理的记录，请稍后再发。');return}
          const size=Number(e.data);
          if(!Number.isSafeInteger(size)||size<=0||size>syncLimit||incoming)throw Error('收到的同步资料格式异常。');
          const skip=!review.hidden||receiving;
          if(skip)channel.send('busy');
          incoming={size,bytes:0,parts:[],skip};receiving=true;
          return;
        }
        if(!incoming||!(e.data instanceof ArrayBuffer)||!e.data.byteLength||incoming.bytes+e.data.byteLength>incoming.size)
          throw Error('同步数据不完整。');
        if(!incoming.skip)incoming.parts.push(e.data);
        incoming.bytes+=e.data.byteLength;
        if(!incoming.skip)say('接收中 '+Math.floor(100*incoming.bytes/incoming.size)+'%');
        if(incoming.bytes===incoming.size){
          const packet=incoming;incoming=null;
          if(!packet.skip){
            const data=JSON.parse(await new Blob(packet.parts).text());
            if(version!==seq)return;
            preview(data);say('已收到资料，请核对后合并。');
          }
          receiving=false;
        }
      }catch(err){drop();id('pairedActions').hidden=true;error(err)}
    };
  }
  send.onclick=async()=>{
    const channel=dc,version=seq;
    if(channel?.readyState!=='open')return;
    send.disabled=true;
    try{
      const data=snapshotFile(),chunk=Math.min(16384,pc.sctp?.maxMessageSize||16384);
      channel.send(String(data.size));
      for(let i=0;i<data.size;i+=chunk){
        while(channel.bufferedAmount>524288&&channel.readyState==='open')await new Promise(r=>setTimeout(r,40));
        if(version!==seq)return;
        channel.send(await data.slice(i,i+chunk).arrayBuffer());
        if(!receiving)say('发送中 '+Math.floor(100*Math.min(data.size,i+chunk)/data.size)+'%');
      }
      if(!receiving)say('已发送，请在另一台设备核对。');
    }catch(e){if(version===seq){drop();id('pairedActions').hidden=true;error(e)}}
    finally{send.disabled=false}
  };
  async function pair(first,offer=''){
    drop();
    const version=seq;
    firstRole=first;
    intro.textContent=first?'请用另一台设备扫描发起码。收到回应码后，在这里扫码或粘贴二维码截图。':'扫描另一台设备的发起码，或从相册选择截图。';
    steps.hidden=false;own.hidden=true;qr.hidden=saveQr.hidden=true;
    other.hidden=false;manual.open=ownText.open=false;input.value=out.value='';
    id('pairRoles').hidden=false;id('inviteButtons').hidden=true;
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
      if(version!==seq||dc?.readyState==='open')return;
      out.value=code;own.hidden=false;
      id('codeLabel').textContent=first?'发起码':'回应码';
      try{
        await showPairQr(qr,first,code,()=>version===seq);
        if(version!==seq||dc?.readyState==='open')return;
        saveQr.hidden=false;
        say(first?'手机可用系统相机，或在手记中点「扫码加入」。':'回到发起设备，点「扫描回应码」。没有摄像头时可以传回这张图片。');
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
        const sdp=await decodePairing(code);
        if(version!==seq)return;
        say(first?'正在连接…':'正在生成回应码…');
        await session.setRemoteDescription({type:first?'answer':'offer',sdp});
        if(version!==seq)return;
        other.hidden=true;
        if(!first){
          await output(await gatherPairing(session,await session.createAnswer()));
          if(version!==seq)return;
          intro.textContent='请让发起设备扫描这个回应码。确认两边核对码一致后再发送。';
        }
        if(dc?.readyState!=='open')timer=setTimeout(()=>say('尚未连上。请确认两端已互相扫码，并连接同一 Wi-Fi。'),60000);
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
      listen(session.createDataChannel('interlude-1',{ordered:true}),session,version);
      say('正在生成发起码…');
      await output(await gatherPairing(session,await session.createOffer()));
      if(version===seq)enablePairing(true);
    }else{
      enablePairing(true);
      if(offer){input.value=offer;apply.click()}
      else cameraOn();
    }
  }
  buttons.forEach((b,i)=>b.onclick=()=>pair(!i).catch(error));
  if(invite){
    id('pairRoles').hidden=true;id('inviteButtons').hidden=false;
    intro.textContent='收到手记配对邀请。请确认是你自己的设备发起的。生成回应码后才会尝试连接，不会自动发送记录。';
    id('acceptInvite').onclick=()=>pair(false,invite).catch(error);
    id('dismissInvite').onclick=closeModal;
  }
}
