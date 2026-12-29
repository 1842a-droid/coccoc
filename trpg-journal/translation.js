'use strict';

// One engine per operation. Never retry a local request on a network provider.
let nativePair, nativeTask, nativeSession, nativeStatus = '';
const bridgeInstalled = () => document.documentElement.dataset.storyTranslator === '1';
function storyTools(){
  return '<div class="storyTools">'+
    '<button type="button" class="link" id="translateStory">翻译简介</button>'+
    '<button type="button" class="link" id="stopStory" hidden>停止翻译</button>'+
    '<button type="button" class="link" id="restoreStory" hidden>恢复原文</button>'+
    '<button type="button" class="link" id="storySettings">翻译设置</button>'+
    '<button type="button" class="link" id="otherStory">其他译法</button></div>'+
    '<div class="sub" role="status" id="translatedNote"></div>'+
    '<div class="storyExternal" hidden><div class="storyTools">'+
    '<button type="button" id="openDeepl">DeepL ↗</button>'+
    '<button type="button" id="openGoogle">Google 翻译 ↗</button>'+
    '<button type="button" id="copyStoryPrompt">复制 AI 翻译指令和原文</button></div>'+
    '<small>点网页翻译会在新标签页打开原文，译文可粘回上方。仅复制指令不会发送内容。</small></div>';
}
function nativeError(e){
  switch(e?.name){
    case 'NotAllowedError':return '浏览器需要你亲自启动语言包。请点击「准备日中语言包」并允许下载。';
    case 'NotSupportedError':return '当前浏览器或设备暂不支持日中语言包，也可能受浏览器策略限制。';
    case 'SecurityError':return '浏览器权限或页面策略阻止了本地翻译。请在独立标签页打开手记。';
    case 'QuotaExceededError':return '这段简介超出本地模型限制，请缩短后重试。';
    case 'NetworkError':return '语言包下载失败，请检查网络和可用空间后重试。';
    case 'AbortError':return '本地翻译已取消。';
    default:return '本地翻译未能启动，请检查语言包下载及剩余空间。'+(e?.name?'（'+e.name+'）':'');
  }
}
async function inspectNative(){
  if(nativeSession)return 'available';
  if(!window.isSecureContext)throw Error('本地翻译需要通过 HTTPS 访问手记。');
  if(typeof window.Translator?.create!=='function')
    throw Error('这个浏览器没有向网页开放 Translator 接口。可改用新版桌面 Chrome 或 Edge，也可用其他译法。');
  const policy=document.permissionsPolicy||document.featurePolicy;
  if(policy?.features?.().includes('translator')&&!policy.allowsFeature('translator'))
    throw Error('当前页面被禁止使用翻译接口，请直接打开手记或检查浏览器策略。');
  if(typeof window.Translator.availability!=='function'){
    nativePair={sourceLanguage:'ja',targetLanguage:'zh'};
    return 'unknown';
  }
  let state;
  for(const targetLanguage of ['zh','zh-Hans','zh-CN']){
    const pair={sourceLanguage:'ja',targetLanguage};
    try {
      state=await window.Translator.availability(pair);
      if(state && state!=='unavailable'){nativePair=pair;return state}
    }catch(e){if(e.name==='SecurityError')throw Error(nativeError(e))}
  }
  throw Error('浏览器暂不提供日语到简体中文的语言包。可能受设备资源、下载限制或浏览器策略影响。');
}
function showNativeStatus(msg,retry=false){
  nativeStatus=msg;
  if(id('translatorChoice')?.value!=='local'||!id('engineInfo'))return;
  id('engineInfo').textContent=msg;
  id('prepareLanguage').hidden=!retry;
}
async function prepareNative(){
  if(nativeSession)return nativeSession;
  if(nativeTask)return nativeTask;
  if(!nativePair)await inspectNative();
  if(nativeTask)return nativeTask;
  showNativeStatus('正在准备日中语言包，首次使用可能需要下载…');
  nativeTask=(async()=>{
    try{
      const session=await window.Translator.create({...nativePair,monitor(monitor){
        monitor.addEventListener('downloadprogress',e=>{
          if(!nativeSession)showNativeStatus('日中语言包下载中 · '+Math.round(e.loaded/(e.total||1)*100)+'%');
        });
      }});
      nativeSession=session;
      showNativeStatus('日中语言包已就绪，翻译在本机完成。');
      return session;
    }catch(e){
      showNativeStatus(nativeError(e),true);
      throw Error(nativeError(e));
    }
  })();
  try{return await nativeTask}finally{nativeTask=null}
}
function bridgeCall(mode,text,signal,list=false,options={}){
  return new Promise((resolve,reject)=>{
    if(signal.aborted)return reject(Error('翻译已停止'));
    if(!bridgeInstalled())return reject(Error('请安装简介翻译脚本并刷新页面。'));
    const key=uid();
    const dispatch=data=>document.dispatchEvent(new CustomEvent('interlude:translation-request',{
      detail:JSON.stringify({key,...data})
    }));
    function finish(value,error){
      clearTimeout(timer);
      document.removeEventListener('interlude:translation-result',receive);
      signal.removeEventListener('abort',abort);
      if(error)reject(Error(error));else resolve(value);
    }
    function receive(e){
      if(e.target!==document||typeof e.detail!=='string')return;
      let r;
      try{r=JSON.parse(e.detail)}catch{return}
      if(r?.key===key)finish(r.value,r.error);
    }
    function abort(){finish(null,'翻译已停止');dispatch({abort:true})}
    const timer=setTimeout(()=>{
      finish(null,'翻译脚本响应超时，请检查脚本权限和服务状态。');dispatch({abort:true})
    },list?16000:mode==='ollama'||mode.startsWith('custom')?200000:126000);
    document.addEventListener('interlude:translation-result',receive);
    signal.addEventListener('abort',abort,{once:true});
    dispatch({mode,text,list,prompt:options.prompt,model:options.model,signed:options.signed});
  });
}
function storyChunks(text,max){
  const encoder=new TextEncoder(),chunks=[];
  let piece='',bytes=0;
  for(const unit of text.split(/(?<=[。！？!?…\n])/u)){
    const n=encoder.encode(unit).length;
    if(bytes+n>max&&piece){chunks.push(piece);piece='';bytes=0}
    if(n<=max){piece+=unit;bytes+=n;continue}
    for(const c of unit){
      const size=encoder.encode(c).length;
      if(bytes+size>max){chunks.push(piece);piece='';bytes=0}
      piece+=c;bytes+=size;
    }
  }
  if(piece)chunks.push(piece);
  return chunks;
}
async function translatePiece(part,mode,signal,config=translatorConfig(mode)){
  if(mode==='local'){
    const translator=await prepareNative();
    if(signal.aborted)throw Error('已取消');
    try{return await translator.translate(part,{signal})}
    catch(e){
      if(e.name==='InvalidStateError'){nativeSession=null;showNativeStatus('语言包会话已过期，请重新准备。',true)}
      throw Error(nativeError(e));
    }
  }
  if(dictionaryAPI(mode))return dictionaryTranslate(mode,part,signal,config);
  if(mode!=='web')return translateAPI(part,mode,signal,config);
  const url=new URL('https://api.mymemory.translated.net/get');
  url.search=new URLSearchParams({q:part,langpair:'ja|zh-CN'});
  const cancel=new AbortController();
  const abort=()=>cancel.abort();
  signal.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(abort,16000);
  try{
    const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:cancel.signal});
    if(!res.ok)throw Error('MyMemory 请求失败（HTTP '+res.status+'）。');
    const data=await res.json();
    if(+data.responseStatus!==200||data.quotaFinished)throw Error('MyMemory 暂不可用或额度已用完。');
    return data.responseData?.translatedText;
  }finally{clearTimeout(timer);signal.removeEventListener('abort',abort)}
}
async function translateDraft(x,mode,signal,report=()=>{}){
  if(!mode)return true;
  if(!x.story?.trim()){report('没有可翻译的简介。');return false}
  try{
    const config=translatorConfig(mode),problem=missingEngine(mode,config);
    if(problem)throw Error(problem);
    const chunks=storyChunks(x.story,{web:480,local:2400,youdao:4200,baidu:4500,aliyun:6000,ollama:4800,caiyun:3600,deepseek:14000}[mode]||9000);
    const output=[];
    for(const [index,part] of chunks.entries()){
      if(signal.aborted)return false;
      if(!part.trim()){output.push(part);continue}
      report(translatorLabel(mode)+'翻译中'+(chunks.length>1?' · '+(index+1)+' / '+chunks.length:'')+'…');
      if(index&&dictionaryAPI(mode))await new Promise(r=>setTimeout(r,1050));
      if(signal.aborted)return false;
      const result=await translatePiece(part.trim(),mode,signal,config);
      if(typeof result!=='string'||!result.trim())throw Error('翻译服务没有返回译文。');
      output.push(part.match(/^\s*/)[0]+result.trim()+part.match(/\s*$/)[0]);
    }
    if(signal.aborted)return false;
    x.sourceStory=x.story;
    x.story=output.join('');
    return true;
  }catch(e){
    if(!signal.aborted)report(e.message||'翻译未完成。');
    return false;
  }
}

// Every retranslation starts from the saved Japanese source. A failed operation
// or a late response must never erase an edit or a previous translation.
function storyEditor(x,signal,quick){
  const field=id('fstory'), select=id('translation');
  const dock=id('storyDock'),note=id('translatedNote'),status=id('translationStatus');
  const restore=id('restoreStory'),stop=id('stopStory'),start=id('translateStory');
  const submit=id('submit'),get=id('getItem');
  let job=null;
  const original=()=>x.sourceStory||field.value;
  const report=message=>{
    note.textContent=message;
    status.textContent=quick?message:'';
  };
  function refresh(){
    const busy=!!job;
    start.textContent=x.sourceStory&&x.sourceStory!==field.value?'重新翻译':'翻译简介';
    stop.hidden=!busy;
    start.hidden=busy;
    start.title=translatorLabel(select.value);
    id('storySettings').disabled=id('translationSetup').disabled=id('autoStory').disabled=busy;
    restore.hidden=busy||!x.sourceStory||x.sourceStory===field.value;
    submit.disabled=busy||get.disabled||submit.dataset.uploading==='1';
    submit.dataset.translating=busy?'1':'0';
  }
  function halt(){
    const prev=job;
    job=null;
    prev?.abort();
    refresh();
  }
  signal.addEventListener('abort',()=>job?.abort(),{once:true});
  bindTranslation(signal,()=>{
    refresh();
    report('');
  });
  stop.onclick=()=>{halt();report('翻译已停止，正文保持不变。')};
  field.oninput=()=>{halt();report('')};
  restore.onclick=()=>{halt();field.value=x.sourceStory;refresh();report('已恢复原文。')};
  function openSettings(){id('translationSetup').click()}
  id('storySettings').onclick=openSettings;
  async function translate(manual){
    const raw=original(),before=field.value,mode=select.value;
    if(!raw.trim()){
      if(manual){report('请先填入日文简介。');field.focus()}
      return;
    }
    if(!mode){if(manual)openSettings();return}
    const error=missingEngine(mode);
    if(error){report(error);if(manual)openSettings();return}
    const task=new AbortController();
    job=task;refresh();
    const draft={story:raw};
    const ok=await translateDraft(draft,mode,task.signal,message=>{
      if(!signal.aborted&&job===task)report(message);
    });
    if(signal.aborted||job!==task)return;
    job=null;
    if(ok&&field.value===before){
      x.sourceStory=raw;field.value=draft.story;
      report('译文已填入，保存时同时保留原文。');
    }else if(!ok)report(note.textContent+' 已保留当前内容。');
    refresh();
  }
  start.onclick=()=>translate(true);
  id('otherStory').onclick=()=>{
    const panel=$('.storyExternal');
    panel.hidden=!panel.hidden;
    if(!panel.hidden)panel.scrollIntoView({block:'nearest'});
  };
  async function copy(text){
    try{await navigator.clipboard.writeText(text);return true}
    catch{
      const tmp=document.createElement('textarea');
      tmp.value=text;tmp.readOnly=true;tmp.style.position='absolute';tmp.style.opacity='0';
      dock.append(tmp);tmp.select();
      try{return document.execCommand('copy')}catch{return false}finally{tmp.remove()}
    }
  }
  async function external(kind){
    const raw=original();
    if(!raw.trim())return report('请先填入日文简介。');
    halt();
    if(!x.sourceStory)x.sourceStory=raw;
    if(kind==='prompt'){
      const copied=await copy((translatorConfig().prompt||defaultStoryPrompt)+'\n\n待译简介\n'+raw);
      report(copied?'已复制翻译指令和原文。将 AI 译文粘回简介即可。':'复制失败，请检查剪贴板权限。');
      return;
    }
    const google=kind==='google';
    const home=google?'https://translate.google.com/':'https://www.deepl.com/translator';
    const url=home+(google?'?sl=ja&tl=zh-CN&op=translate&text=':'#ja/zh-Hans/')+encodeURIComponent(raw);
    const long=url.length>7200;
    window.open(long?home:url,'_blank','noopener,noreferrer');
    if(long){
      const copied=await copy(raw);
      report(copied?'简介较长，已复制原文。请粘贴到翻译页。':'简介较长，请手动复制到翻译页。');
    }else report('将网页译文粘回简介，保存时同时保留日文原文。');
  }
  id('openDeepl').onclick=()=>external('deepl');
  id('openGoogle').onclick=()=>external('google');
  id('copyStoryPrompt').onclick=()=>external('prompt');
  refresh();
  return {
    halt,
    import(raw){
      halt();
      x.sourceStory='';
      field.value=raw||'';
      report('');refresh();
      if(importEngine())translate(false);
    }
  };
}
