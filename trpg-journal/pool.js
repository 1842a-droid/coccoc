'use strict';
function yen(value) {
  const s=String(value??'').normalize('NFKC').trim();
  if (/^(無料|免费|free)$/i.test(s))return 0;
  const m=s.match(/^(?:JPY|¥)?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.00?)?\s*(?:円|日元|JPY)?$/i);
  if(!m)return null;
  const n=Number(m[1].replaceAll(',',''));
  return Number.isSafeInteger(n)?n:null;
}

// The reader and the offline importer use the same parser. Match names and
// prices within a single offer, never by zipping two independent lists.
function boothVariants(product,root){
  function read(raw){
    if(!Array.isArray(raw))return [];
    const rows=[],seen=new Set();
    for(const v of raw){
      if(!v||typeof v!=='object')continue;
      const rawPrice=v.price?.amount??v.price?.value??v.price??v.price_jpy??v.priceJpy??v.amount;
      const price=yen(rawPrice);
      if(price===null)continue;
      const id=String(v.id??v.variation_id??v.variationId??'');
      const value=v.name||v.variation_name||v.variationName||v.label||v.title||'';
      const name=String(value?.ja??value?.['zh-cn']??value?.en??(typeof value==='string'?value:''))
        .replace(/\s+/g,' ').trim().slice(0,350);
      const ref=/^[a-z0-9_-]{1,90}$/i.test(id)?id:'';
      const key=ref?'id:'+ref:JSON.stringify([name,price]);
      if(seen.has(key))continue;
      seen.add(key);
      rows.push({id:ref,name,price});
    }
    return rows;
  }
  const raw=product?.variations??product?.variants??product?.item_variations;
  const json=read(raw);
  if(!root)return json;
  const markup=[];
  const names='.variation-name,[data-variation-name],.variation__name';
  for(const label of root.querySelectorAll(names)){
    const name=label.getAttribute('data-variation-name')||label.textContent;
    let row=label.parentElement;
    for(let depth=0;row&&depth<7;row=row.parentElement,depth++){
      if(row.querySelectorAll(names).length!==1)break;
      const el=row.querySelector('.variation-price,.variation__price,[data-variation-price],.price,[itemprop="price"]');
      const text=el?.getAttribute('data-variation-price')??el?.getAttribute('content')??el?.textContent;
      let price=yen(text);
      if(price===null){
        const copy=row.cloneNode(true);
        copy.querySelectorAll(names+',del,s,script,style').forEach(n=>n.remove());
        const hits=copy.textContent.normalize('NFKC').match(/¥\s*\d[\d,]*|\d[\d,]*\s*円/g)||[];
        if(hits.length===1)price=yen(hits[0]);
      }
      if(price!==null){
        const id=row.getAttribute('data-variation-id')||row.querySelector('[name="variation_id"],[name="cart_item[variation_id]"]')?.value||'';
        markup.push({id,name,price});
        break;
      }
      if(row.matches('li,.variation-item,[data-variation-id]'))break;
    }
  }
  const html=read(markup);
  if(!json.length)return html.length?html:read(product?.offers);
  if(html.length>json.length&&json.every(v=>html.some(h=>h.price===v.price&&(!v.name||v.name===h.name))))return html;
  for(const v of json){
    if(v.name)continue;
    const matches=html.filter(h=>v.id&&h.id?v.id===h.id:v.price===h.price);
    if(matches.length===1)v.name=matches[0].name;
  }
  if(html.length===json.length&&json.some(v=>!v.name)&&html.every(h=>h.name)&&
     html.map(h=>h.price).sort().join(',')===json.map(v=>v.price).sort().join(','))return html;
  return json;
}

function variantKey(v){
  return v.id?'id:'+v.id:'name:'+JSON.stringify([v.name,v.price]);
}
function selectedVariant(row){
  return row.variants?.find(v=>variantKey(v)===row.variantKey);
}
function versionPending(row){
  return row.variants?.length>1&&row.variantKey!=='manual'&&!selectedVariant(row);
}
function yenLabel(n){
  return '¥ '+n.toLocaleString('en-US');
}
function rangeLabel(list){
  const amounts=list.map(v=>v.price),low=Math.min(...amounts),high=Math.max(...amounts);
  return low===high?yenLabel(low):yenLabel(low)+' ～ '+yenLabel(high);
}
function restoreVersions(row,data){
  row.variants=boothVariants({variants:data.variants});
  row.variantKey=typeof data.variantKey==='string'?data.variantKey:'';
  if(row.variantKey==='manual')return;
  const choice=selectedVariant(row)||(row.variants.length===1?row.variants[0]:null);
  row.variantKey=choice?variantKey(choice):'';
  if(choice)row.price=yenLabel(choice.price);
  else if(row.variants.length&&!row.price)row.price=rangeLabel(row.variants);
}
// Refresh by stable BOOTH ID. Never guess from the amount: e.g. two chapters
// or a free preview and a bonus can share the same price.
function refreshVersions(row,product){
  const next=product.variants||[];
  if(!next.length){
    if(!row.variants?.length&&row.variantKey!=='manual'&&(!row.price||yen(row.price)===null))
      row.price=product.price||row.price;
    return;
  }
  const old=selectedVariant(row);
  const match=next.find(v=>old?.id&&v.id===old.id)||
    next.find(v=>old?.name&&v.name===old.name&&v.price===old.price);
  row.variants=next;
  if(row.variantKey==='manual')return;
  if(!old&&yen(row.price)!==null&&next.length===1&&yen(row.price)!==next[0].price){
    row.variantKey='manual';
    return;
  }
  if(old||yen(row.price)===null)row.price=rangeLabel(next);
  row.variantKey=match?variantKey(match):'';
  restoreVersions(row,row);
}
function versionPicker(row,holder,amount,changed=()=>{}){
  const list=row.variants||[];
  holder.replaceChildren();
  holder.hidden=!list.length;
  const legacy=versionPending(row)&&yen(row.price)!==null?row.price:'';
  const select=document.createElement('select');
  const title=String(row.title||'模组');
  const options=list.map((v,i)=>[String(i),(v.name||('版本 '+(i+1)))+'　·　'+yenLabel(v.price)]);
  if(list.length>1)options.unshift(['','选择版本（'+list.length+' 项）']);
  if(legacy)options.push(['prior','沿用已填价格 · '+yenLabel(yen(legacy))]);
  options.push(['manual','手动填写价格']);
  function sync(){
    const idx=list.findIndex(v=>variantKey(v)===row.variantKey);
    select.value=idx>=0?String(idx):row.variantKey==='manual'?'manual':'';
    const pending=versionPending(row);
    amount.value=pending?'':row.price??'';
    amount.placeholder=pending?'待选版本':'日元价格';
    select.classList.toggle('pending',!!pending);
    select.title=select.selectedOptions[0]?.textContent||'';
  }
  if(list.length){
    const label=document.createElement('span');
    label.textContent='版本';
    select.setAttribute('aria-label',title+' 的 BOOTH 版本');
    select.innerHTML=opts(options,'');
    holder.append(label,select);
    select.onchange=()=>{
      const val=select.value;
      if(val==='manual'||val==='prior'){
        row.variantKey='manual';
        row.price=val==='prior'?legacy:'';
      }else if(val===''){
        row.variantKey='';
        row.price=legacy||rangeLabel(list);
      }else{
        const v=list[Number(val)];
        row.variantKey=variantKey(v);
        row.price=yenLabel(v.price);
      }
      sync();
      if(val==='manual')amount.focus();
      changed();
    };
  }
  amount.oninput=()=>{
    row.price=amount.value.trim();
    row.variantKey='manual';
    if(list.length){
      select.value='manual';
      select.classList.remove('pending');
      select.title='手动填写价格';
    }
    changed();
  };
  sync();
}
function poolReport(rows,rate,count,fields) {
  const valid=Number.isFinite(rate)&&rate>0&&Number.isSafeInteger(count)&&count>0;
  let unknown=0, sum=0;
  const lines=rows.map((r,i)=>{
    const pending=versionPending(r), option=selectedVariant(r);
    const price=pending?null:yen(r.price);
    if(price===null) unknown++;
    else sum+=price;
    const parts=[fields.title?r.title:'',fields.creator?'作者 '+(r.creator||'未填'):'',
      fields.variant&&option?.name?'版本 '+option.name:'',
      fields.price?(pending?'待选版本':price===null?(r.price||'待补价'):price+' 日元'):'',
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
  const keys=[['title','名称'],['creator','作者'],['variant','版本'],['price','价格'],['booth','BOOTH 号'],['spll','SPLL 号'],['url','商品链接'],['total','合计与人均']];
  let previous={};
  try{previous=JSON.parse(localStorage.getItem('interlude:pool')||'{}')||{}}catch{}
  const items=rows.map(r=>{
    const x={...r,price:String(r.price??''),spll:r.spll||''};
    restoreVersions(x,r);
    return x;
  });
  modal('拼车',`<div class="stack">
    <div class="between"><b id="poolCount"></b><div class="row">
      <button id="markAll" class="link">全选</button><button id="clearAll" class="link">清空</button>
      <button id="readPrices" class="link">读取版本与价格</button></div></div>
    <div class="poolList">${items.map((r,i)=>`<div class="poolRow">
      <label class="check"><input class="include" type="checkbox" data-booth="${esc(r.booth)}" checked><span>${esc(r.title)}<small>${esc([r.creator,r.booth?'#'+r.booth:''].filter(Boolean).join(' · '))}</small></span></label>
      ${input('jp'+i,r.price,'日元价格','inputmode="numeric" aria-label="日元价格" autocomplete="off"')}
      ${input('sp'+i,r.spll,'SPLL 号','aria-label="SPLL 号"')}<div class="versionPicker" id="versions${i}" hidden></div></div>`).join('')}</div>
    <div class="between poolFoot"><span id="poolMsg" class="sub" role="status">多版本请先选一项，也可手动填价。</span>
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
      if(!versionPending(r))r.price=id('jp'+i).value.trim();
      r.spll=id('sp'+i).value.trim().replace(/^splle?\s*[:：#]?\s*/i,'');
      id('jp'+i).classList.toggle('invalid',checks[i].checked&&(versionPending(r)||yen(r.price)===null));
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
  function showOptions(i){
    versionPicker(items[i],id('versions'+i),id('jp'+i),update);
  }
  items.forEach((x,i)=>showOptions(i));
  const readPrices=id('readPrices');
  const filePrices=document.createElement('button');
  filePrices.type='button';
  filePrices.className='link';
  filePrices.textContent='从文件更新';
  readPrices.after(filePrices);
  {
    const files=document.createElement('input');
    files.type='file';files.hidden=true;files.multiple=true;
    files.accept='.html,.htm,.mht,.mhtml,.json';
    filePrices.after(files);
    filePrices.onclick=()=>{
      if(!items.some((x,i)=>checks[i].checked&&x.booth))return toast('请勾选带 BOOTH 号的模组');
      files.click();
    };
    files.onchange=async()=>{
      const selection=Array.from(files.files);
      if(!selection.length)return;
      files.value='';
      let count=0;
      filePrices.disabled=readPrices.disabled=true;
      try{
        for(const file of selection){
          if(controller.signal.aborted)return;
          let p;
          try{p=await readItemFile(file)}catch{continue}
          if(controller.signal.aborted)return;
          items.forEach((row,i)=>{
            if(!checks[i].checked||row.booth!==p.id||(!p.variants.length&&!p.price&&!p.spll))return;
            refreshVersions(row,p);
            if(!row.spll&&p.spll)id('sp'+i).value=p.spll;
            showOptions(i);
            count++;
          });
        }
        info.textContent=count?'已匹配 '+count+' 条，请核对版本与价格。':'请选择与勾选编号相符的商品网页或 JSON。';
        update();
      }finally{filePrices.disabled=readPrices.disabled=false}
    };
  }
  id('markAll').onclick=()=>{checks.forEach(b=>b.checked=true);update()};
  id('clearAll').onclick=()=>{checks.forEach(b=>b.checked=false);update()};
  if(id('savePrices'))id('savePrices').onclick=async()=>{
    const changed=items.filter((x,i)=>checks[i].checked&&(x.price!==rows[i].price||x.spll!==rows[i].spll||
      x.variantKey!==(rows[i].variantKey||'')||JSON.stringify(x.variants)!==JSON.stringify(rows[i].variants||[])));
    if(!changed.length)return toast('已选模组没有改动');
    try{
      await save(mergeLocal(changed.map(x=>({...x,updated:Date.now()}))));
      rows=items.map((x,i)=>changed.includes(x)?{...x}:rows[i]);
      toast('已更新 '+changed.length+' 个模组');
    }catch(e){fail(e)}
  };
  readPrices.onclick=async e=>{
    const groups=new Map();
    items.forEach((x,i)=>{
      if(!checks[i].checked||!x.booth)return;
      if(!groups.has(x.booth))groups.set(x.booth,[]);
      groups.get(x.booth).push(i);
    });
    if(!groups.size)return toast('请勾选带 BOOTH 号的模组');
    const button=e.currentTarget,saveBtn=id('savePrices'),signal=controller.signal;
    const controls=[button,filePrices,copy,saveBtn,id('markAll'),id('clearAll'),...checks].filter(Boolean);
    let done=0, withOptions=0, failed=0, reason='';
    controls.forEach(el=>el.disabled=true);
    try{
      for(const [no,indices] of groups){
        if(signal.aborted)return;
        info.textContent='正在读取 '+(++done)+' / '+groups.size+' · #'+no;
        try{
          const product=await fetchItem(no,signal);
          if(signal.aborted)return;
          for(const i of indices){
            const x=items[i];
            refreshVersions(x,product);
            if(!x.spll&&product.spll)id('sp'+i).value=product.spll;
            showOptions(i);
          }
          if(product.variants.length)withOptions++;
          update();
          copy.disabled=true;
        }catch(err){
          if(signal.aborted)return;
          failed++;
          reason=err.message;
        }
        if(done<groups.size)await new Promise(resolve=>setTimeout(resolve,750));
      }
      const plain=done-failed-withOptions;
      info.textContent=[
        withOptions?'已读取 '+withOptions+' 件商品的版本':'',
        plain?plain+' 件未提供可识别的版本，可手动填价':'',
        failed?failed+' 件读取失败。'+reason:'',
        saveBtn&&failed<done?'核对后可保存。':''
      ].filter(Boolean).join(' · ');
    }finally{
      if(!signal.aborted){controls.forEach(el=>el.disabled=false);update()}
    }
  };
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(output.value);toast('已复制拼车清单')}
    catch{output.focus();output.select();toast(document.execCommand('copy')?'已复制拼车清单':'已选中清单，请手动复制')}
  };
  update();
}
