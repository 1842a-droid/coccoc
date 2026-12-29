'use strict';
const WebDavSync=(()=>{
  const nut='https://dav.jianguoyun.com/dav/',filename='coccoc-sync.json';
  const scriptURL=new URL('webdav.user.js',location.href).href;
  const hasBridge=()=>document.documentElement.dataset.journalWebdav==='1';
  function fields(){
    return '<div id="davPanel" class="stack">'+
      '<div class="between"><b>网盘连接</b><button id="davClear" class="link">忘记配置</button></div>'+
      '<label>服务商<select id="davService"><option value="nut">坚果云</option><option value="infini">InfiniCLOUD</option><option value="custom">其他 WebDAV</option></select></label>'+
      '<label>WebDAV 目录地址<input id="davUrl" type="url" autocomplete="off" autocapitalize="none" spellcheck="false" inputmode="url"></label>'+
      '<div class="two"><label>账号<input id="davUser" autocomplete="username" autocapitalize="none" spellcheck="false"></label>'+
      '<label>应用密码<input id="davPass" type="password" autocomplete="current-password"></label></div>'+
      '<div id="davHelp" class="sub"></div><div class="sub" id="davBridge"></div>'+
      '<label class="check"><input type="checkbox" id="davRemember">在本机记住地址和账号，手记不保存密码</label>'+
      '<div class="between"><button id="davTest">测试连接</button><span class="sub">本机 '+local.filter(x=>!x.demo).length+' 条</span></div>'+
      '<div class="two"><button id="davUp">同步到云端 ↑</button><button class="primary" id="davDown">从云端同步 ↓</button></div>'+
      '<span class="sub">两端填写相同目录。上传会更新 '+filename+'，下载后先预览再确认。</span></div>';
  }
  function target(value,provider){
    let url;
    try{url=new URL(value.trim())}catch{throw Error('请填写完整的 WebDAV 目录地址。')}
    if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname.endsWith('.json'))
      throw Error('请填写 HTTPS 目录地址，不要带账号、密码、参数或文件名。');
    const type=url.hostname==='dav.jianguoyun.com'?'nut':
      /\.(?:teracloud\.jp|infini-cloud\.net)$/i.test(url.hostname)?'infini':'custom';
    if(provider!=='custom'&&(type!==provider||url.port))throw Error('地址与所选服务商不符，请检查域名。');
    if(!url.pathname.endsWith('/'))url.pathname+='/';
    if(type!=='custom'&&url.pathname==='/')url.pathname='/dav/';
    return {base:url.href,host:url.host,official:type!=='custom'&&!url.port};
  }
  const describe=s=>({
    400:'请求格式错误，请检查目录地址。',401:'账号或应用密码不正确，请确认已开启 WebDAV。',
    403:'拒绝访问，请检查应用授权和目录权限。',404:'未找到目录或同步文件。',
    405:'此地址不允许该操作，请填写 WebDAV 目录。',409:'目录不存在，请先在网盘中建立目录。',
    412:'云端已被修改，请先下载核对后再上传。',413:'文件超过网盘上传上限。',
    423:'文件被占用，请稍后重试。',429:'请求过于频繁，请稍后重试。',507:'网盘剩余空间不足。'
  })[s]||'访问失败，请检查目录地址与服务状态。';
  function checked(r,expected){
    if(!expected.includes(r.status))throw Error('HTTP '+r.status+' · '+describe(r.status));
    return r;
  }
  function fetchViaScript(method,text,condition,signal){
    const key=crypto.randomUUID();
    return new Promise((resolve,reject)=>{
      const done=(result,error)=>{
        clearTimeout(timer);signal.removeEventListener('abort',stop);
        document.removeEventListener('journal:dav:reply',reply);
        if(error)reject(Error(error));else resolve(result);
      };
      function stop(){
        document.dispatchEvent(new CustomEvent('journal:dav:abort',{detail:key}));
        done(null,'已断开 WebDAV。');
      }
      function reply(e){
        if(e.target!==document||typeof e.detail!=='string'||!e.detail.startsWith(key+'\n'))return;
        const pos=e.detail.indexOf('\n',key.length+1);
        try{
          const r=JSON.parse(e.detail.slice(key.length+1,pos));
          r.text=e.detail.slice(pos+1);
          done(r,r.error);
        }catch{done(null,'网盘脚本未能读取响应。')}
      }
      const timer=setTimeout(stop,190000);
      signal.addEventListener('abort',stop,{once:true});
      document.addEventListener('journal:dav:reply',reply);
      document.dispatchEvent(new CustomEvent('journal:dav:request',{detail:JSON.stringify({key,method,condition})+'\n'+text}));
    });
  }
  function connection(cfg,signal){
    const script=cfg.official&&hasBridge();
    return async(method,text='',condition='')=>{
      if(signal.aborted)throw Error('已取消。');
      if(script)return fetchViaScript(method,text,condition,signal);
      const headers={Authorization:'Basic '+btoa(unescape(encodeURIComponent(cfg.user+':'+cfg.password)))};
      if(method==='PROPFIND')headers.Depth='0';
      if(method==='PUT'){
        headers['Content-Type']='application/json; charset=utf-8';
        if(condition)headers[condition==='*'?'If-None-Match':'If-Match']=condition;
      }
      const cancel=new AbortController(),stop=()=>cancel.abort();
      signal.addEventListener('abort',stop,{once:true});
      const timer=setTimeout(stop,180000);
      try{
        const r=await fetch(cfg.base+(method==='PROPFIND'?'':filename),{method,headers,signal:cancel.signal,
          credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',body:method==='PUT'?text:undefined});
        if(+r.headers.get('Content-Length')>syncLimit)throw Error('云端文件超过 128 MB。');
        return {status:r.status,etag:r.headers.get('etag')||'',text:method==='GET'&&r.ok?await r.text():''};
      }catch(e){
        if(e.name==='AbortError')throw Error('连接超时或已取消。');
        if(e instanceof TypeError)throw Error(cfg.official?'直连被拦截或网络不可用。请安装 WebDAV 脚本并刷新手记。':'自定义地址需允许本网站跨域访问，请检查 CORS、HTTPS 证书和网络。');
        throw e;
      }finally{clearTimeout(timer);signal.removeEventListener('abort',stop)}
    };
  }
  async function getSnapshot(request){
    const r=checked(await request('GET'),[200,404]);
    if(r.status===404)return null;
    if(new Blob([r.text]).size>syncLimit)throw Error('云端文件超过 128 MB。');
    let data;
    try{
      data=JSON.parse(r.text.replace(/^\uFEFF/,''));
      if(data?.cloud?.app!=='coccoc'||data.cloud.schema!==1||!Array.isArray(data.labels)||
         !Array.isArray(data.authorStars)||!data.authorNotes||typeof data.authorNotes!=='object')throw Error();
      compareSnapshot(data,'mirror');
    }catch{throw Error('云端同名文件不是有效的手记同步文件，已停止。请检查目录。')}
    return {data,etag:/^"[^"\r\n]+"$/.test(r.etag)?r.etag:'',version:await shaText(r.text)};
  }
  function summary(data){
    const date=new Date(data.cloud.savedAt);
    return data.records.length+' 条 · '+(Number.isFinite(date.getTime())?date.toLocaleString():'时间未知');
  }
  async function upload(request,target,notify){
    const data=syncSnapshot();
    data.cloud={app:'coccoc',schema:1,savedAt:new Date().toISOString()};
    const text=JSON.stringify(data),size=new Blob([text]).size;
    if(size>syncLimit)throw Error('本机同步文件超过 128 MB。');
    compareSnapshot(data,'mirror');
    notify('正在检查云端文件…');
    const remote=await getSnapshot(request);
    const count=data.records.length;
    if(remote?.data.records.length&&!count)throw Error('本机没有模组，已阻止覆盖云端。请先从云端同步。');
    const old=remote?'将覆盖云端 '+summary(remote.data)+'。如需保留云端独有内容，请先下载合并。':'将在指定目录新建同步文件。';
    if(!confirm('上传本机 '+count+' 条记录（含封面、备注，约 '+(size/1048576).toFixed(2)+' MB）到 '+target.host+'？\n'+old))
      return notify('已取消上传。');
    notify('正在上传，请保持页面打开…');
    if(remote&&!remote.etag&&(await getSnapshot(request))?.version!==remote.version)throw Error(describe(412));
    checked(await request('PUT',text,remote?remote.etag:'*'),[200,201,204]);
    notify('正在核对云端文件…');
    const saved=await getSnapshot(request);
    if(saved?.version!==await shaText(text))throw Error('云端内容与上传版本不一致，请检查网盘。');
    notify('已上传并核对 · '+summary(saved.data));
  }
  function bind({preview,say,begin,end}){
    const panel=id('davPanel'),service=id('davService'),url=id('davUrl'),username=id('davUser'),pass=id('davPass'),
      remember=id('davRemember'),bridge=id('davBridge'),help=id('davHelp'),controller=new AbortController();
    const controls=Array.from(panel.querySelectorAll('input,button,select'));
    let edited=false;
    function tips(){
      help.textContent=service.value==='nut'?'账号填坚果云注册邮箱。应用密码在「账户信息 → 安全选项 → 第三方应用管理」生成。':
        service.value==='infini'?'在 My Page 启用应用连接，复制 WebDAV Connection URL，填写 User ID 和 App Password。':
        '请使用支持跨域访问和 Basic 认证的 HTTPS WebDAV 地址。仅填写受信任的服务器。';
      bridge.replaceChildren();
      if(service.value==='custom')return;
      if(hasBridge()){bridge.textContent='WebDAV 脚本已连接';return}
      bridge.innerHTML='浏览器可能拦截直连。<a class="linkout" target="_blank" rel="noopener">安装 WebDAV 脚本</a> · <button class="link" id="davCopy">复制 Via 脚本网址</button>';
      bridge.querySelector('a').href=scriptURL;
      id('davCopy').onclick=async()=>{try{await navigator.clipboard.writeText(scriptURL);toast('已复制')}catch{prompt('脚本地址',scriptURL)}};
    }
    function defaults(){
      url.value=service.value==='nut'?nut:'';
      url.placeholder=service.value==='infini'?'https://个人节点.infini-cloud.net/dav/':'https://…/dav/';
      pass.value='';tips();
    }
    defaults();
    panel.oninput=()=>{edited=true};
    service.onchange=()=>{edited=true;defaults();username.value='';say('')};
    url.oninput=username.oninput=()=>{edited=true;pass.value=''};
    read('davAccount').then(saved=>{
      if(!saved||edited||!panel.isConnected||!['nut','infini','custom'].includes(saved.service))return;
      service.value=saved.service;defaults();url.value=saved.base;username.value=saved.user;remember.checked=true;
    }).catch(()=>{});
    remember.onchange=()=>{if(!remember.checked)write({davAccount:null}).catch(()=>toast('未能删除本机配置'))};
    id('davClear').onclick=async()=>{
      edited=true;pass.value=username.value='';service.value='nut';defaults();remember.checked=false;
      try{await write({davAccount:null});say('已忘记本机的网盘配置。')}catch(e){say(e.message)}
    };
    const notify=msg=>{if(panel.isConnected)say(msg)};
    async function run(action){
      if(!begin())return;
      edited=true;
      try{
        const cfg={...target(url.value,service.value),user:username.value.trim(),password:pass.value};
        if(!cfg.user||cfg.user.includes(':')||!cfg.password)throw Error('请填写网盘账号和应用密码。');
        const request=connection(cfg,controller.signal);
        const save=()=>write({davAccount:remember.checked?{service:service.value,base:cfg.base,user:cfg.user}:null});
        if(action==='test'){
          notify('正在检查目录访问权限…');
          // Some mobile request bridges implement GET and PUT but reject PROPFIND.
          const r=await request('PROPFIND').catch(e=>{
            if(controller.signal.aborted)throw e;
            return {status:501};
          });
          if(r.status===207||r.status===200&&/<(?:\w+:)?multistatus\b/i.test(r.text)){
            notify('目录连接成功。测试不会上传记录。');
          }else{
            checked(r,[400,405,501]);
            const remote=await getSnapshot(request);
            notify(remote?'连接成功 · 云端 '+summary(remote.data):'网盘不支持目录检查，未找到同步文件。首次上传后可再试。');
          }
        }else if(action==='up')await upload(request,cfg,notify);
        else{
          notify('正在读取云端文件…');
          const remote=await getSnapshot(request);
          if(!remote)throw Error('此目录没有同步文件。请先在有记录的设备上点「同步到云端」。');
          if(!panel.isConnected)return;
          preview(remote.data);
          notify('云端 · '+summary(remote.data)+'，请核对接收预览。');
        }
        if(panel.isConnected)await save().catch(()=>toast('未能保存本机网盘配置'));
      }catch(e){notify(e?.message||'网盘访问失败。')}finally{end()}
    }
    id('davTest').onclick=()=>run('test');
    id('davUp').onclick=()=>run('up');
    id('davDown').onclick=()=>run('down');
    return {
      lock(busy,review){panel.hidden=review;controls.forEach(el=>el.disabled=busy)},
      close(){controller.abort();pass.value=''}
    };
  }
  return {fields,bind};
})();
document.getElementById('cloudSync').onclick=()=>syncDevices('',true);
