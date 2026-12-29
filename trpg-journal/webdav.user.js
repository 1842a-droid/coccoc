// ==UserScript==
// @name        幕间手记 · WebDAV 云端同步
// @namespace   https://1842a-droid.github.io/coccoc/
// @version     1.0.0
// @description 仅在手记的云端同步面板中手动测试、上传或下载，支持坚果云与 InfiniCLOUD。不保存密码。
// @match       https://1842a-droid.github.io/coccoc/trpg-journal/*
// @noframes
// @run-at      document-end
// @connect     dav.jianguoyun.com
// @connect     infini-cloud.net
// @connect     teracloud.jp
// @grant       GM_xmlhttpRequest
// @grant       GM.xmlHttpRequest
// @downloadURL https://1842a-droid.github.io/coccoc/trpg-journal/webdav.user.js
// @updateURL   https://1842a-droid.github.io/coccoc/trpg-journal/webdav.user.js
// ==/UserScript==
(()=>{
  'use strict';
  const root=document.documentElement;
  if(window.top!==window||location.origin!=='https://1842a-droid.github.io'||
    !/^\/coccoc\/trpg-journal\/(?:index\.html)?$/.test(location.pathname)||root.dataset.journalWebdav)return;
  const request=typeof GM_xmlhttpRequest==='function'?GM_xmlhttpRequest:
    typeof GM!=='undefined'&&typeof GM.xmlHttpRequest==='function'?GM.xmlHttpRequest.bind(GM):null;
  if(!request)return;
  const file='coccoc-sync.json',limit=128*1024*1024;
  const field=k=>document.getElementById(k)?.value||'';
  let ticket=null,active=null;
  // Scope each click to a fixed directory and operation. Requests cannot
  // supply URLs, credentials, arbitrary headers, or paths.
  function directory(){
    const u=new URL(field('davUrl').trim());
    if(u.protocol!=='https:'||u.port||u.search||u.hash||u.username||u.password||u.pathname.endsWith('.json'))throw Error();
    if(u.hostname!=='dav.jianguoyun.com'&&!/\.(?:teracloud\.jp|infini-cloud\.net)$/.test(u.hostname))throw Error();
    if(!u.pathname.endsWith('/'))u.pathname+='/';
    if(u.pathname==='/')u.pathname='/dav/';
    return u.href;
  }
  document.addEventListener('click',e=>{
    if(!e.isTrusted)return;
    const button=e.target.closest?.('dialog[open] #davPanel button');
    if(!button||button.disabled)return;
    ticket=null;
    const action=button.id;
    if(!['davUp','davDown','davTest'].includes(action))return;
    try{
      ticket={button,base:directory(),until:Date.now()+600000,read:action==='davUp'?3:1,
        write:action==='davUp',test:action==='davTest',checked:false};
    }catch{}
  },true);
  document.addEventListener('journal:dav:abort',e=>{
    if(e.target===document&&active?.key===e.detail){active.cancel();ticket=null}
  });
  document.addEventListener('journal:dav:request',e=>{
    if(e.target!==document||typeof e.detail!=='string')return;
    const i=e.detail.indexOf('\n');
    if(i<0||i>512)return;
    let m;
    try{m=JSON.parse(e.detail.slice(0,i))}catch{return}
    const {method,key,condition}=m;
    if(!/^[a-f0-9-]{36}$/.test(key))return;
    function reply(meta,body=''){
      document.dispatchEvent(new CustomEvent('journal:dav:reply',{detail:key+'\n'+JSON.stringify(meta)+'\n'+body}));
    }
    const auth=ticket;
    let url;
    try{
      if(active||!auth?.button.isConnected||!auth.button.closest('dialog[open]')||
        auth.base!==directory()||Date.now()>auth.until)throw Error();
      if(method==='GET'&&auth.read>0)auth.read--;
      else if(method==='PROPFIND'&&auth.test)auth.test=false;
      else if(method==='PUT'&&auth.write&&auth.checked)auth.write=false;
      else throw Error();
      url=auth.base+(method==='PROPFIND'?'':file);
    }catch{return reply({error:'请重新在手记的云端同步面板中点击对应按钮。'})}
    const user=field('davUser').trim(),pass=field('davPass');
    if(!user||user.includes(':')||!pass)return reply({error:'请填写网盘账号和应用密码。'});
    const headers={Authorization:'Basic '+btoa(unescape(encodeURIComponent(user+':'+pass))),'Cache-Control':'no-cache'};
    let data;
    if(method==='PROPFIND')headers.Depth='0';
    if(method==='PUT'){
      data=e.detail.slice(i+1);
      if(!data.startsWith('{"format":"interlude-1",')||new Blob([data]).size>limit)return reply({error:'上传文件格式或大小异常。'});
      headers['Content-Type']='application/json; charset=utf-8';
      if(condition==='*')headers['If-None-Match']='*';
      else if(/^"[^"\r\n]+"$/.test(condition))headers['If-Match']=condition;
    }
    let finished=false,handle;
    const finish=(result,text)=>{
      if(finished)return;
      finished=true;active=null;clearTimeout(timer);
      reply(result,text);
    };
    const fail=()=>finish({error:'WebDAV 请求失败。请检查网盘地址、网络与脚本的跨域授权。'});
    const cancel=()=>{
      finish({error:'连接已取消或超时，请检查网络和网盘文件。'});
      try{handle?.abort?.()}catch{}
    };
    const timer=setTimeout(cancel,180000);
    active={key,cancel};
    try{
      handle=request({url,method,headers,data,anonymous:true,redirect:'error',timeout:180000,
        onerror:fail,onabort:fail,ontimeout:cancel,
        onprogress:r=>{if(r.loaded>limit)cancel()},
        onload:r=>{
          if(finished)return;
          if(!r.status)return fail();
          if(r.finalUrl&&r.finalUrl!==url)return finish({error:'网盘地址发生跳转，请使用最终的 WebDAV 目录地址。'});
          const status=Number(r.status);
          const text=status===200&&method!=='PUT'?(r.responseText??r.response??''):'';
          if(typeof text!=='string'||text.length>limit)return finish({error:'云端文件过大或不支持文本读取。'});
          if(method==='GET'&&(status===200||status===404))auth.checked=true;
          const etag=String(r.responseHeaders||'').match(/^etag:[ \t]*([^\r\n]+)/im)?.[1].trim()||'';
          finish({status,etag},text);
        }});
      handle?.catch?.(fail);
    }catch{fail()}
  });
  root.dataset.journalWebdav='1';
})();
