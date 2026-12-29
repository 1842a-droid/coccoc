'use strict';
// Key material stays on the device. The optional request bridge accepts only
// provider-specific, already signed forms, with a fixed HTTPS destination.
const dictionaryServices={
  youdao:['有道智云','应用 ID','应用密钥','https://openapi.youdao.com/api'],
  baidu:['百度翻译','APP ID','密钥','https://fanyi-api.baidu.com/api/trans/vip/translate'],
  aliyun:['阿里云翻译','AccessKey ID','AccessKey Secret','https://mt.cn-hangzhou.aliyuncs.com/']
};
const dictionaryAPI=m=>Object.hasOwn(dictionaryServices,m);
const utf8Bytes=s=>new TextEncoder().encode(s);
const hexBytes=buffer=>Array.from(new Uint8Array(buffer),n=>n.toString(16).padStart(2,'0')).join('');
const shaText=async text=>hexBytes(await crypto.subtle.digest('SHA-256',utf8Bytes(text)));

// Baidu's text translation API specifies the MD5 of the original UTF-8 fields.
function baiduDigest(text){
  const bytes=utf8Bytes(text),padded=new Uint8Array(Math.ceil((bytes.length+9)/64)*64);
  padded.set(bytes);padded[bytes.length]=128;
  const view=new DataView(padded.buffer);
  view.setUint32(padded.length-8,bytes.length*8,true);
  view.setUint32(padded.length-4,Math.floor(bytes.length/536870912),true);
  const s=[7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21];
  const state=new Uint32Array([0x67452301,0xefcdab89,0x98badcfe,0x10325476]);
  for(let pos=0;pos<padded.length;pos+=64){
    let [a,b,c,d]=state;
    for(let i=0;i<64;i++){
      const group=i>>4,shift=s[group*4+(i%4)];
      const f=[(b&c)|(~b&d),(b&d)|(c&~d),b^c^d,c^(b|~d)][group];
      const j=[i,i*5+1,i*3+5,i*7][group]&15;
      const t=(a+f+view.getUint32(pos+j*4,true)+Math.floor(Math.abs(Math.sin(i+1))*4294967296))|0;
      [a,b,c,d]=[d,(b+((t<<shift)|(t>>>(32-shift))))|0,b,c];
    }
    state[0]+=a;state[1]+=b;state[2]+=c;state[3]+=d;
  }
  const out=new DataView(new ArrayBuffer(16));
  state.forEach((v,i)=>out.setUint32(i*4,v,true));
  return hexBytes(out.buffer);
}
async function signTranslation(mode,text,app,secret){
  if(!dictionaryAPI(mode)||!app||!secret)throw Error('请在设置里填写应用 ID 和密钥。');
  const salt=crypto.randomUUID().replaceAll('-',''),curtime=String(Math.floor(Date.now()/1000));
  let form,headers={};
  if(mode==='youdao'){
    const chars=Array.from(text),q=chars.length<=20?text:chars.slice(0,10).join('')+chars.length+chars.slice(-10).join('');
    form={q:text,from:'ja',to:'zh-CHS',appKey:app,salt,curtime,signType:'v3',sign:await shaText(app+q+salt+curtime+secret)};
  }else if(mode==='baidu'){
    form={q:text,from:'jp',to:'zh',appid:app,salt,sign:baiduDigest(app+text+salt+secret)};
  }else{
    form={FormatType:'text',SourceLanguage:'ja',TargetLanguage:'zh',SourceText:text,Scene:'general'};
    const digest=await shaText(new URLSearchParams(form).toString());
    headers={'x-acs-action':'TranslateGeneral','x-acs-content-sha256':digest,
      'x-acs-date':new Date().toISOString().replace(/\.\d+Z$/,'Z'),
      'x-acs-signature-nonce':salt,'x-acs-version':'2018-10-12'};
    const signed={host:new URL(dictionaryServices[mode][3]).host,...headers};
    const names=Object.keys(signed).sort(),list=names.join(';');
    const canonical='POST\n/\n\n'+names.map(k=>k+':'+signed[k]+'\n').join('')+'\n'+list+'\n'+digest;
    const alg='ACS3-HMAC-SHA256';
    const key=await crypto.subtle.importKey('raw',utf8Bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    const signature=hexBytes(await crypto.subtle.sign('HMAC',key,utf8Bytes(alg+'\n'+await shaText(canonical))));
    headers.Authorization=alg+' Credential='+app+',SignedHeaders='+list+',Signature='+signature;
  }
  return {body:new URLSearchParams(form).toString(),headers};
}
function dictionaryText(mode,data){
  const translated=mode==='baidu'?data?.trans_result?.map(v=>v.dst).join('\n'):
    mode==='youdao'?data?.translation?.join('\n'):data?.Data?.Translated;
  if(typeof translated==='string'&&translated.trim())return translated;
  const code=String(data?.error_code??data?.errorCode??data?.Code??'').replace(/[^\w.-]/g,'').slice(0,50);
  throw Error(dictionaryServices[mode][0]+'未返回译文'+(code?'（'+code+'）':'')+'，请检查密钥、服务权限和额度。');
}
async function dictionaryTranslate(mode,text,signal,config){
  const signed=await signTranslation(mode,text,config.appId,currentSecret(mode,config));
  if(signal.aborted)throw Error('翻译已停止。');
  if(document.documentElement.dataset.storySigned==='1'){
    return dictionaryText(mode,await bridgeCall(mode,'',signal,false,{signed}));
  }
  const controller=new AbortController(),abort=()=>controller.abort();
  signal.addEventListener('abort',abort,{once:true});
  const timeout=setTimeout(abort,35000);
  try{
    const r=await fetch(dictionaryServices[mode][3],{method:'POST',headers:{
      'Content-Type':'application/x-www-form-urlencoded',...signed.headers},body:signed.body,
      credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
    if(!r.ok)throw Error('翻译请求失败（HTTP '+r.status+'），请核对服务权限和密钥。');
    return dictionaryText(mode,await r.json());
  }catch(e){
    if(e instanceof TypeError)throw Error('网页无法直连，请在「翻译与密钥」安装新版翻译脚本后刷新。');
    if(controller.signal.aborted)throw Error('翻译超时或已停止。');
    throw e;
  }finally{clearTimeout(timeout);signal.removeEventListener('abort',abort)}
}
