'use strict';
function yen(value) {
  const s=String(value??'').normalize('NFKC').trim();
  if (/^(無料|免费|free)$/i.test(s))return 0;
  const m=s.match(/^(?:JPY|¥)?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.00?)?\s*(?:円|日元|JPY)?$/i);
  if(!m)return null;
  const n=Number(m[1].replaceAll(',',''));
  return Number.isSafeInteger(n)?n:null;
}

// BOOTH amounts may be plain numbers, currency labels or a range of versions.
function priceBounds(value){
  const s=String(value??'').normalize('NFKC').trim();
  const amount=yen(s);
  if(amount!==null)return [amount,amount];
  const ends=s.split(/\s*[~〜～–—-]\s*/).map(yen);
  return ends.length===2&&ends.every(n=>n!==null)?ends.sort((a,b)=>a-b):null;
}
function posterPrice(value){
  const price=String(value??'').trim().replace(/^价格\s*[:：]?\s*/,'');
  const range=priceBounds(price);
  if(!range)return price.replace(/[¥￥]\s*/g,'¥');
  const [lo,hi]=range;
  return '¥'+lo.toLocaleString('en-US')+(hi===lo?'':'～¥'+hi.toLocaleString('en-US'));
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
function poolReport(rows,fields) {
  return rows.map(r=>{
    const option=selectedVariant(r),price=yen(r.price);
    return [
      fields.title&&r.title,
      fields.creator&&displayCreator(r.creator),
      fields.variant&&option?.name,
      fields.price&&(versionPending(r)?rangeLabel(r.variants):price===null?r.price:price+' 日元'),
      fields.booth&&r.booth,
      fields.spll&&r.spll,
      fields.url&&r.booth&&'https://booth.pm/zh-cn/items/'+r.booth
    ].filter(Boolean).map(value=>String(value).trim()).filter(Boolean).join('｜');
  }).filter(Boolean).join('\n');
}
function poolDialog(rows){
  if(!rows.length)return toast('请先添加或选择模组');
  const keys=[['title','名称'],['creator','作者'],['variant','版本'],['price','价格'],['booth','BOOTH 号'],['spll','SPLL 号'],['url','BOOTH 链接']];
  let fields={};
  try{fields=JSON.parse(localStorage.getItem('interlude:pool')||'{}')?.fields||{}}catch{}
  modal('导出清单','<div class="stack"><div class="between"><b id="poolCount"></b><div class="row"><button id="markAll" class="link">全选</button><button id="clearAll" class="link">清空</button></div></div>'+
    '<div class="poolList">'+rows.map(r=>'<label class="check listItem"><input class="include" type="checkbox" checked><span>'+esc(r.title)+'<small>'+esc([r.creator,r.booth?'#'+r.booth:''].filter(Boolean).join(' · '))+'</small></span></label>').join('')+'</div>'+
    '<div class="chips">'+keys.map(([k,t])=>check('inc'+k,t,fields[k]??(k!=='url'))).join('')+'</div>'+
    '<textarea id="output" rows="6" readonly aria-label="清单预览" placeholder="请选择模组和需要导出的内容"></textarea>'+
    '<div class="formEnd"><button id="saveList">下载 TXT</button><button class="primary" id="copy">复制清单</button></div></div>');
  const checks=$$('#body .poolList .include'),output=id('output');
  function update(){
    fields=Object.fromEntries(keys.map(([k])=>[k,id('inc'+k).checked]));
    const chosen=rows.filter((_,i)=>checks[i].checked);
    id('poolCount').textContent='已选 '+chosen.length+' / '+rows.length;
    output.value=poolReport(chosen,fields);
    id('saveList').disabled=id('copy').disabled=!output.value;
    try{localStorage.setItem('interlude:pool',JSON.stringify({fields}))}catch{}
  }
  for(const box of [...checks,...keys.map(([k])=>id('inc'+k))])box.onchange=update;
  for(const k of ['markAll','clearAll'])id(k).onclick=()=>{for(const b of checks)b.checked=k==='markAll';update()};
  id('saveList').onclick=()=>download(new Blob(['\uFEFF',output.value],{type:'text/plain;charset=utf-8'}),'模组清单-'+today()+'.txt');
  id('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(output.value);toast('已复制清单')}
    catch{output.focus();output.select();toast(document.execCommand('copy')?'已复制清单':'请手动复制，或下载 TXT')}
  };
  update();
}
