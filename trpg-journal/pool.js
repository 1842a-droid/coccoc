'use strict';
function yen(value) {
  const s=String(value??'').normalize('NFKC').trim();
  if (/^(無料|免费|free)$/i.test(s))return 0;
  const m=s.match(/^(?:JPY|¥)?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.00?)?\s*(?:円|日元|JPY)?$/i);
  if(!m)return null;
  const n=Number(m[1].replaceAll(',',''));
  return Number.isSafeInteger(n)?n:null;
}
function poolReport(rows,rate,count,fields) {
  const valid=Number.isFinite(rate)&&rate>0&&Number.isSafeInteger(count)&&count>0;
  let unknown=0, sum=0;
  const lines=rows.map((r,i)=>{
    const price=yen(r.price);
    if(price===null) unknown++;
    else sum+=price;
    const parts=[fields.title?r.title:'',fields.creator?'作者 '+(r.creator||'未填'):'',
      fields.price?(price===null?(r.price||'待补价'):price+' 日元'):'',
      fields.booth?'BOOTH '+(r.booth||'未填'):'',fields.spll?'SPLL:'+(r.spll||'未填'):'',
      fields.url&&r.booth?'https://booth.pm/ja/items/'+r.booth:''];
    return parts.filter(Boolean).join(' ｜ ');
  });
  const total=sum*rate/100;
  const caption=!rows.length?'请选择模组':unknown?unknown+' 项价格待确认，暂不计算总价':
    '共 '+sum+' 日元'+(valid?' ≈ '+total.toFixed(2)+' 元　'+count+' 人均摊 · 每人约 '+(total/count).toFixed(2)+' 元':' · 请填写汇率和人数');
  if(fields.total&&rows.length&&valid&&!unknown)lines.push('合计 '+sum+' 日元 ≈ '+total.toFixed(2)+' 元（100 日元 = '+rate+' 元），'+count+' 人均摊，每人约 '+(total/count).toFixed(2)+' 元');
  return {caption,text:lines.filter(Boolean).join('\n'),unknown};
}
function poolDialog(rows){
  if(!rows.length)return toast('请先添加或选择模组');
  const keys=[['title','名称'],['creator','作者'],['price','价格'],['booth','BOOTH 号'],['spll','SPLL 号'],['url','商品链接'],['total','合计与人均']];
  let previous={};
  try{previous=JSON.parse(localStorage.getItem('interlude:pool')||'{}')||{}}catch{}
  const items=rows.map(r=>({...r,price:r.price||'',spll:r.spll||''}));
  modal('拼车',`<div class="stack">
    <div class="between"><b id="poolCount"></b><div class="row">
      <button id="markAll" class="link">全选</button><button id="clearAll" class="link">清空</button>
      <button id="readPrices" class="link">补全价格与编号</button></div></div>
    <div class="poolList">${items.map((r,i)=>`<div class="poolRow">
      <label class="check"><input class="include" type="checkbox" checked><span>${esc(r.title)}<small>${esc([r.creator,r.booth?'#'+r.booth:''].filter(Boolean).join(' · '))}</small></span></label>
      ${input('jp'+i,r.price,'日元价格','inputmode="numeric" aria-label="日元价格"')}
      ${input('sp'+i,r.spll,'SPLL 号','aria-label="SPLL 号"')}</div>`).join('')}</div>
    <div class="between"><span id="poolMsg" class="sub">区间价请填实际版本的单价。</span>
    ${onlineView||examples?'':'<button class="link" id="savePrices">保存价格与编号</button>'}</div>
    <div class="two">${field('100 日元折合人民币（元）',input('rate',previous.rate,'填写实际汇率','inputmode="decimal"'))}
    ${field('均摊人数（含自己）',input('riders',previous.count||2,'','type="number" min="1" step="1"'))}</div>
    <div class="note" id="poolTotal" role="status"></div>
    <div class="chips">${keys.map(([k,t])=>check('inc'+k,t,previous.fields?.[k]??(k!=='url'))).join('')}</div>
    <textarea id="output" rows="5" readonly aria-label="拼车清单"></textarea>
    <div class="formEnd"><button class="primary" id="copy">复制清单</button></div></div>`);
  const checks=$$('.include'),info=id('poolMsg'),copy=id('copy'),output=id('output');
  const controller=new AbortController();
  popupCleanup=()=>controller.abort();
  function update(){
    for(let [i,r] of items.entries()){
      r.price=id('jp'+i).value.trim();
      r.spll=id('sp'+i).value.trim().replace(/^splle?\s*[:：#]?\s*/i,'');
      id('jp'+i).classList.toggle('invalid',checks[i].checked&&yen(r.price)===null);
    }
    const chosen=items.filter((r,i)=>checks[i].checked);
    const fields=Object.fromEntries(keys.map(([k])=>[k,id('inc'+k).checked]));
    const rate=Number(id('rate').value.trim()),count=Number(id('riders').value);
    const result=poolReport(chosen,rate,count,fields);
    id('poolCount').textContent='已选 '+chosen.length+' / '+rows.length;
    id('poolTotal').textContent=result.caption;
    output.value=result.text;
    copy.disabled=!result.text;
    try{localStorage.setItem('interlude:pool',JSON.stringify({rate:rate>0?rate:'',count,fields}))}catch{}
  }
  for(const el of $$('#body input')) el.oninput=update;
  id('markAll').onclick=()=>{checks.forEach(b=>b.checked=true);update()};
  id('clearAll').onclick=()=>{checks.forEach(b=>b.checked=false);update()};
  if(id('savePrices'))id('savePrices').onclick=async()=>{
    const changed=items.filter((x,i)=>checks[i].checked&&(x.price!==rows[i].price||x.spll!==rows[i].spll));
    if(!changed.length)return toast('已选模组没有改动');
    try{
      await save(mergeLocal(changed.map(x=>({...x,updated:Date.now()}))));
      rows=items.map((x,i)=>changed.includes(x)?{...x}:rows[i]);
      toast('已更新 '+changed.length+' 个模组');
    }catch(e){fail(e)}
  };
  id('readPrices').onclick=async e=>{
    const work=items.map((x,i)=>[x,i]).filter(([x,i])=>checks[i].checked&&x.booth&&(!x.price||!x.spll));
    if(!work.length)return toast('所选模组没有 BOOTH 号或资料已齐全');
    if(!installed())return toast('请先在 BOOTH 导入中安装读取脚本');
    const button=e.currentTarget;
    button.disabled=true;
    let done=0, updated=0;
    for(const [x,i] of work){
      if(controller.signal.aborted)return;
      info.textContent='正在补全 '+(++done)+' / '+work.length;
      try{
        const product=await fetchItem(x.booth,controller.signal);
        if(controller.signal.aborted)return;
        if((!x.price&&product.price)||(!x.spll&&product.spll))updated++;
        if(!x.price)id('jp'+i).value=product.price;
        if(!x.spll)id('sp'+i).value=product.spll;
        update();
      }catch{}
      if(done<work.length)await new Promise(resolve=>setTimeout(resolve,750));
    }
    info.textContent='补全 '+updated+' 项，核对后可保存。';
    button.disabled=false;
  };
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(output.value);toast('已复制拼车清单')}
    catch{output.focus();output.select();toast(document.execCommand('copy')?'已复制拼车清单':'已选中清单，请手动复制')}
  };
  update();
}
