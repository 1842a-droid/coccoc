'use strict';
// A short, single-use QR establishes an authenticated session independently of
// ICE. The private QR secret never occurs in a request path, header or body.
const JournalLink=(()=>{
  const endpoint='https://ppng.io',blockSize=1024*1024;
  const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
  const random=n=>hexBytes(crypto.getRandomValues(new Uint8Array(n)));
  const valid=code=>/^MJ4\.[a-f0-9]{64}$/.test(code);
  const invite=()=>'MJ4.'+random(32);
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  const timeoutError=()=>Error('连接超时。请保持两端手记在前台，检查网络后重新发起。');
  function check(signal){if(signal.aborted)throw new DOMException('已断开','AbortError')}
  async function limited(response,limit){
    if(!response.body||Number(response.headers.get('Content-Length'))>limit)
      throw Error('中转响应无效。');
    const reader=response.body.getReader(),parts=[];
    let size=0;
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>limit){await reader.cancel();throw Error('中转响应太大。')}
      parts.push(value);
    }
    return new Uint8Array(await new Blob(parts).arrayBuffer());
  }
  // One path per direction and sequence number. Only complete authenticated
  // frames are delivered, with a fresh IV even on a new connection.
  async function open(code,signal){
    if(!valid(code))throw Error('配对码版本不一致，请刷新两端。');
    const secret=code.slice(4);
    const key=await crypto.subtle.importKey('raw',Uint8Array.from(secret.match(/../g),x=>parseInt(x,16)),
      'AES-GCM',false,['encrypt','decrypt']);
    async function exchange(tag,content,deadline,limit,abort=signal,retry=null){
      const put=content!==null;
      const url=endpoint+'/mj-'+(await shaText(code+'/'+tag)).slice(0,48);
      const additionalData=encoder.encode(tag);
      const options={method:put?'POST':'GET',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'};
      if(put){
        const iv=crypto.getRandomValues(new Uint8Array(12));
        const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,content);
        options.body=new Blob([iv,bytes]);
      }
      let failures=0;
      while(Date.now()<deadline){
        check(abort);
        const task=new AbortController(),stop=()=>task.abort(),started=Date.now();
        abort.addEventListener('abort',stop,{once:true});
        const timer=setTimeout(stop,Math.min(deadline-Date.now(),retry?45000:put?90000:60000));
        try{
          const res=await fetch(url,{...options,signal:task.signal});
          if(!res.ok){
            await res.body?.cancel();
            if([408,409,429,500,502,503,504].includes(res.status)&&(!put||retry||res.status===429||res.status===503))
              throw Object.assign(new TypeError('网络暂时中断'),{notAccepted:res.status===429||res.status===503});
            throw Error('配对服务返回 '+res.status+'，请重新发起。');
          }
          // A POST can return headers before a receiver arrives.
          const bytes=await limited(res,put?8192:limit+28);
          check(abort);
          if(put)return;
          try{
            if(bytes.length<28)throw Error();
            return await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData},key,bytes.slice(12));
          }catch{throw Error('未通过配对校验，请重新发起。')}
        }catch(e){
          check(abort);
          if(Date.now()>=deadline)throw timeoutError();
          if(e.name!=='AbortError'&&!(e instanceof TypeError))throw e;
          if(!put&&!retry&&Date.now()-started>15000)failures=0;
          failures++;
          if((put&&!retry&&!e.notAccepted)||failures>3)throw Error('加密中转连接中断，本机记录未被自动替换。可重新配对并取消传输封面，或改用 WebDAV。');
          retry?.(failures);
        }finally{
          clearTimeout(timer);abort.removeEventListener('abort',stop);
        }
        await delay(500*2**Math.min(failures,3));
      }
      throw timeoutError();
    }
    return {
      post:(tag,value,ms=25000)=>exchange(tag,encoder.encode(JSON.stringify(value)),Date.now()+ms),
      get:async(tag,ms=25000)=>JSON.parse(decoder.decode(await exchange(tag,null,Date.now()+ms,40000))),
      exchange
    };
  }
  // Present the same ordered message interface as RTCDataChannel. Large
  // snapshots are encrypted in bounded blocks with backpressure.
  function transport(pipe,session,host,digits,signal){
    const tx=session+(host?'/a/':'/b/'),rx=session+(host?'/b/':'/a/');
    let out=0,next=0,queue=Promise.resolve();
    const channel={
      label:'interlude-2',readyState:'open',relay:true,digits,blockSize,bufferedAmount:0,
      close(){channel.readyState='closed'},
      send(value){
        if(channel.readyState!=='open')throw Error('连接已断开。');
        const text=typeof value==='string';
        const body=text?encoder.encode(value):new Uint8Array(value);
        const frame=new Uint8Array(body.length+1);
        frame[0]=text?0:1;frame.set(body,1);
        const path=tx+out++;
        queue=queue.then(()=>pipe.exchange(path,frame,Date.now()+90000)).catch(fail);
        return queue;
      },
      // The control channel stays independent. Two lanes keep only two
      // encrypted chunks in flight, each scoped to this transfer and index.
      async covers(token,value,update,abort){
        const upload=typeof value!=='number',size=upload?value.size:value,step=512*1024;
        const chunks=[],dir=upload?tx:rx;
        let cursor=0,done=0;
        const worker=async()=>{
          while(cursor<size){
            check(abort);
            const start=cursor,end=Math.min(start+step,size);
            cursor=end;
            const data=upload?await value.slice(start,end).arrayBuffer():null;
            const bytes=await pipe.exchange(dir+'art/'+token+'/'+start,data,Date.now()+150000,end-start,abort,n=>update(done,n));
            if(!upload){
              if(bytes.byteLength!==end-start)throw Error('收到的封面分块不完整。');
              chunks[start/step]=bytes;
            }
            done+=end-start;update(done);
          }
        };
        await Promise.all([worker(),worker()]);
        if(!upload)return new Blob(chunks);
      },
      async start(){
        try{
          while(channel.readyState==='open'){
            const packet=new Uint8Array(await pipe.exchange(rx+next++,null,Date.now()+600000,blockSize+1));
            if(channel.readyState!=='open'||signal.aborted)return;
            if(packet.length<2||packet[0]>1||(!packet[0]&&packet.length>512))throw Error('设备消息无效。');
            const data=packet[0]?packet.buffer.slice(1):decoder.decode(packet.subarray(1));
            if(data==='leave'){fail(Error('对方已断开。'));return}
            // Keep reading during outbound transfers (the next response
            // may already be in flight).
            channel.onmessage({data});
          }
        }catch(e){fail(e)}
      },
      leave(){
        if(channel.readyState!=='open')return;
        const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3000);
        pipe.exchange(tx+out,new Uint8Array([0,...encoder.encode('leave')]),Date.now()+3000,0,controller.signal)
          .catch(()=>{}).finally(()=>clearTimeout(timer));
      }
    };
    function fail(err){
      if(channel.readyState!=='open'||signal.aborted)return;
      channel.close();channel.onclose?.({reason:err.message});
    }
    return channel;
  }
  // Both peers wait for a round-trip on the actual data channel before
  // selecting it. ICE failures never start a second QR exchange.
  async function connect(code,host,signal,status,direct){
    const pipe=await open(code,signal);
    check(signal);
    const features=typeof CompressionStream==='function'&&typeof DecompressionStream==='function'?2:1;
    let nonce,rtc,offered=false,fast=0;
    const make=async offer=>{
      if(!direct)return '';
      try{
        rtc=direct();
        const result=await rtc.describe(offer);
        return result;
      }catch{rtc?.close();rtc=null;return ''}
    };
    if(host){
      const hello=await pipe.get('join',180000);
      if(!/^[a-f0-9]{32}$/.test(hello?.nonce))throw Error('邀请无效。');
      nonce=hello.nonce;
      fast=hello.features===2?features:hello.features===1?1:0;
      status('已收到扫码请求，正在确认传输通道…');
      const answer=hello.offer?await make(hello.offer):'';
      offered=!!answer;
      await pipe.post(nonce+'/welcome',{answer,fast});
    }else{
      nonce=random(16);
      status('已识别配对码，正在联系发起端…');
      const offer=await make('');
      await pipe.post('join',{nonce,offer,features});
      const welcome=await pipe.get(nonce+'/welcome');
      fast=welcome.fast===2?features:welcome.fast===1?1:0;
      if(welcome.answer&&rtc){
        status('发起端已回应，正在尝试局域网直连…');
        try{await rtc.answer(welcome.answer);offered=true}catch{rtc.close()}
      }
    }
    check(signal);
    let useRTC=false;
    if(host){
      const route=await pipe.get(nonce+'/route');
      useRTC=!!(route.direct&&offered&&rtc.channel?.readyState==='open');
      await pipe.post(nonce+'/commit',{direct:useRTC});
    }else{
      const ready=offered&&await Promise.race([rtc.ready,delay(5000).then(()=>false)]);
      await pipe.post(nonce+'/route',{direct:!!ready});
      useRTC=(await pipe.get(nonce+'/commit')).direct===true;
    }
    check(signal);
    const digits=await shaText(code+'/verify/'+nonce);
    if(useRTC){
      if(rtc?.channel?.readyState!=='open')throw Error('局域网连接中断，请重新配对。');
      rtc.channel.digits=digits;rtc.channel.fast=fast;
      return rtc.channel;
    }
    rtc?.close();
    return Object.assign(transport(pipe,nonce,host,digits,signal),{fast});
  }
  async function probe(signal){
    const pipe=await open(invite(),signal);
    const marker=random(32);
    const [message]=await Promise.all([pipe.get('test',15000),pipe.post('test',marker,15000)]);
    if(message!==marker)throw Error('配对响应错误。');
  }
  return {invite,valid,connect,probe};
})();
