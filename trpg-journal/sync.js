'use strict';
// Transfer a whitelisted snapshot, never browser settings or script credentials.
const syncLimit=128*1024*1024;
function syncSnapshot(){
  return {format:'interlude-1',folders:checkTree(folders),labels:validStars(labels),
    authorStars:validStars(authorStars),records:local.filter(r=>!r.demo).map(r=>({...normalize(r),shared:false}))};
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
    labels:unique([...labels,...validStars(data.labels)])};
}
async function applySnapshot(plan,chosen){
  const changes=plan.incoming.filter((_,i)=>chosen[i]).map(({r,prev})=>{
    if(prev?.image&&!r.image&&!r.design)return {...r,image:prev.image};
    return r;
  });
  const next={local:mergeLocal(changes),folders:plan.folders,labels:plan.labels,authorStars:plan.authorStars};
  // Keep a single local rollback copy in the same transaction.
  await write({...next,preSync:{local,folders,labels,authorStars,removed}});
  ({local,folders,labels,authorStars}=next);
  onlineView=false;
  return changes.length;
}
async function pairingCode(sdp){
  const bytes=new TextEncoder().encode(sdp);
  if(bytes.length>24576)throw Error('网络信息过长，请用同步文件。');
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
  if(!/^MJ1[ZT][a-zA-Z0-9+/=]+$/.test(raw)||raw.length>36000)throw Error('请粘贴完整的配对码。');
  const b=Uint8Array.from(atob(raw.slice(4)),c=>c.charCodeAt(0));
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
function syncDevices(){
  modal('设备同步','<div class="stack"><div class="note">两台设备打开手记，连接同一个 Wi-Fi。任选一台发起，另一台加入。配对码只交给自己的设备。关掉窗口即断开。</div>'+
    '<div class="two"><button id="makePair">发起配对</button><button id="joinPair">加入配对</button></div>'+
    '<div id="pairSteps" class="stack" hidden><div id="pairOwn" hidden><div class="between"><b id="codeLabel">发起码</b><button class="link" id="copyPair">复制</button></div>'+
    '<textarea rows="2" id="pairOutput" aria-label="本机配对码" readonly></textarea></div>'+
    '<div id="pairOther"><textarea id="pairInput" rows="3" maxlength="36000" spellcheck="false" aria-label="另一台设备的配对码"></textarea>'+
    '<button id="applyPair" class="primary">连接</button></div></div>'+
    '<div class="sub" id="pairState" role="status"></div>'+
    '<div class="stack" id="pairedActions" hidden><b id="pairDigits"></b><span>请核对两端数字一致后再发送。需要双向同步时，两边各点一次发送。</span>'+
    '<button id="sendNotes" class="primary">发送本机记录</button></div>'+
    '<div class="stack" id="syncReview" hidden></div>'+
    '<details id="syncFile"><summary>也可以用文件同步</summary><p class="sub">导出后将文件传到自己的另一台设备，点「读取同步文件」预览再合并。</p>'+
    '<div class="row"><button id="outNotes">导出同步文件</button><button id="inNotes">读取同步文件</button>'+
    '<input type="file" id="syncInput" hidden accept=".json,application/json"></div></details>'+
    '<p class="sub">仅传本机模组（含封面、评价、购买备注）、文件夹、标签和收藏作者。密钥和网站偏好留在本机，不同步删除。单次最多 128 MB。</p>'+
    '<button id="undoSync" hidden class="link">恢复上次合并前的本机记录</button></div>');
  let pc=null,dc=null,seq=0,timer=0,incoming=null,receiving=false,writing=false;
  const state=id('pairState'),steps=id('pairSteps'),own=id('pairOwn'),other=id('pairOther'),
    input=id('pairInput'),out=id('pairOutput'),send=id('sendNotes'),review=id('syncReview'),undo=id('undoSync'),
    buttons=[id('makePair'),id('joinPair')];
  const say=s=>{if(state.isConnected)state.textContent=s};
  const error=e=>say(e?.message||'连接失败，可以改用同步文件。');
  const drop=()=>{seq++;clearTimeout(timer);dc?.close();pc?.close();pc=dc=null;incoming=null;receiving=false};
  popupCleanup=drop;
  read('preSync').then(old=>undo.hidden=!old).catch(()=>{});
  undo.onclick=async()=>{
    if(writing||!confirm('恢复上次合并前的全部本机记录和分组？合并后的编辑也会撤销。'))return;
    try{
      const old=await read('preSync');
      if(!old||!state.isConnected)return;
      await write({...old,preSync:null});
      ({local,folders,labels,authorStars,removed}=old);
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
      clearTimeout(timer);
      const code=[session.localDescription,session.remoteDescription].map(d=>d.sdp.match(/a=fingerprint:sha-256 ([\w:]+)/i)?.[1]).sort().join('/');
      const digits=await shaText(code);
      if(version!==seq)return;
      id('pairDigits').textContent='核对码　'+digits.slice(0,4).toUpperCase()+' '+digits.slice(4,8).toUpperCase();
      id('pairedActions').hidden=false;send.disabled=false;steps.hidden=true;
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
  async function pair(first){
    drop();
    const version=seq;
    steps.hidden=false;own.hidden=true;other.hidden=false;input.value='';
    const apply=id('applyPair');
    apply.textContent=first?'完成配对':'生成回应码';
    input.placeholder=first?'粘贴另一台设备的回应码':'粘贴发起设备的发起码';
    id('pairedActions').hidden=true;
    const session=pc=new RTCPeerConnection({iceServers:[]});
    session.ondatachannel=e=>listen(e.channel,session,version);
    session.onconnectionstatechange=()=>{
      if(version===seq&&session.connectionState==='failed')say('连接失败，请检查是否在同一网络，或改用同步文件。');
    };
    function output(code){
      if(version!==seq)return;
      out.value=code;own.hidden=false;
      id('codeLabel').textContent=first?'发起码':'回应码';
      say(first?'复制发起码，交给另一台设备点「加入配对」。':'把回应码发回第一台设备，粘贴后点「完成配对」。');
    }
    apply.disabled=true;
    if(first){
      listen(session.createDataChannel('interlude-1',{ordered:true}),session,version);
      say('正在生成发起码…');
      output(await gatherPairing(session,await session.createOffer()));
    }else say('请粘贴发起码。');
    if(version!==seq)return;
    apply.disabled=false;
    apply.onclick=async()=>{
      apply.disabled=true;
      try{
        const sdp=await decodePairing(input.value);
        if(version!==seq)return;
        await session.setRemoteDescription({type:first?'answer':'offer',sdp});
        if(!first)output(await gatherPairing(session,await session.createAnswer()));
        if(version!==seq)return;
        other.hidden=true;
        if(first&&dc?.readyState!=='open')say('正在连接同一局域网内的设备…');
        if(dc?.readyState!=='open')timer=setTimeout(()=>say('尚未连上。确认已交换两段配对码，或改用同步文件。'),45000);
      }catch(e){if(version===seq){error(e);apply.disabled=false}}
    };
  }
  buttons.forEach((b,i)=>b.onclick=()=>pair(!i).catch(error));
}
