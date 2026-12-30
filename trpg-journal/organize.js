'use strict';
// IDs stay independent of names, even for the five initial folders.
const swatches = ['#8b7acf','#609ac4','#d6a055','#56a38e','#d47c91','#8c97ac','#df886a','#ab80b7'];
const initialFolders = ['PL','KP','待买','已买','已跑'].map((name,i)=>({
  name, id:['PL','KP','want','bought','played'][i], parent:'', color:swatches[i],
}));
let folders = initialFolders.slice(), labels = [], layouts = [], byTag = '', selecting = false;
const selected = new Set(), collapsed = new Set();
const folder = key => folders.find(f=>f.id===key);
const currentFolder = () => folder(filter)?.id || '';
const groupName = (key=filter) => folder(key)?.name || (key==='fav'?'我的收藏':key==='none'?'未分组':'全部模组');
const unique = arr => [...new Set(arr.filter(Boolean))];
const tagsOf = t => unique(String(t||'').split(/[,，、·#＃;；\n]+/).map(s=>s.trim()));
const availableTags = () => unique([...labels,...scope().flatMap(r=>tagsOf(r.tags))]);
const tagColor = s => swatches[Array.from(s).reduce((n,c)=>n+c.codePointAt(0),0)%swatches.length];
const idsFor = id => folder(id)?[id]:[];
const cleanGroups = ids => unique(ids.filter(id=>folder(id)));
function membership(x,list=folders){
  const groups=Array.isArray(x.groups)?x.groups:isShelf(x.shelf)?[x.shelf]:['played',x.role||'PL'];
  return unique(groups.filter(k=>list.some(f=>f.id===k)));
}
function checkTree(arr) {
  if (!Array.isArray(arr)) return initialFolders.slice();
  const seen = new Set(['all','none','fav']);
  const clean = [];
  for (const f of arr) {
    if (!f || typeof f.id!=='string' || !/^[\w-]{1,90}$/.test(f.id) || seen.has(f.id) ||
       typeof f.name!=='string' || !f.name.trim()) throw Error('文件夹数据无效');
    seen.add(f.id);
    clean.push({id:f.id, name:f.name.trim().slice(0,50), parent:String(f.parent||''),
      color:/^#[a-f\d]{6}$/i.test(f.color)?f.color:swatches[0]});
  }
  const parents = new Map(clean.map(f=>[f.id,f.parent]));
  for(const f of clean) {
    let p=f.parent, visited=new Set([f.id]);
    while(p) {
      if(visited.has(p)||!parents.has(p)) throw Error('文件夹层级错误');
      visited.add(p);
      p=parents.get(p);
    }
  }
  return clean;
}
function tree(parent='',depth=0,visible=false) {
  return folders.filter(f=>f.parent===parent).flatMap(f=>[
    {...f,depth}, ...(visible&&collapsed.has(f.id)?[]:tree(f.id,depth+1,visible))
  ]);
}
function folderOptions(empty='未分组') {
  return [['',empty],...tree().map(f=>[f.id,'　'.repeat(f.depth)+(f.depth?'└ ':'')+f.name])];
}
function destinationField(key,v){
  return field('文件夹','<select id="'+key+'">'+opts(folderOptions(),v)+'</select>');
}
function visibleSource(items=scope()){
  if(filter==='fav') return items.filter(x=>x.fav);
  if(filter==='none') return items.filter(x=>!x.groups.length);
  if(!currentFolder()) return items;
  const ids=new Set([filter,...tree(filter).map(f=>f.id)]);
  return items.filter(x=>x.groups.some(k=>ids.has(k)));
}
// Extra filters are scoped to the current folder. Creator keys always use the original name.
let facets={};
const filterNumbers=new WeakMap();
function hoRange(row){
  if(/^\d{1,3}$/.test(row.hoCount))return [+row.hoCount,+row.hoCount];
  const players=searchText(row.players||'');
  const hints=searchText([players,row.tags,row.title,row.original].join(' '));
  const ho=hints.match(/(?:^|[^0-9a-z])(\d{1,3})\s*ho(?![0-9a-z])|ho\s*[数數]\s*[:=]?\s*(\d{1,3})/);
  if(ho){const n=+(ho[1]||ho[2]);return [n,n]}
  const m=players.match(/(\d{1,3})(?:\s*(?:pl|人)?\s*[-~〜–—至]\s*(\d{1,3}))?/);
  if(m)return [+m[1],+(m[2]||m[1])].sort((a,b)=>a-b);
  if(/タイマン|ソロ|单人/.test(players))return [1,1];
  const numbered=new Set(Array.from(hints.matchAll(/ho\s*([1-9]\d?)(?!\d)/g),m=>+m[1]));
  if(numbered.size>1&&Math.max(...numbered)===numbered.size)return [numbered.size,numbered.size];
  return null;
}
function hourRange(value){
  const s=searchText(String(value??'')).replace(/\s/g,'');
  const m=s.match(/(\d+(?:\.\d+)?)(時間|小时|时|hours?|hrs?|h|分(?:钟)?|min(?:utes?)?)?(半|(?:\d+)(?:分(?:钟)?|min))?(?:[-~〜–—至](\d+(?:\.\d+)?)(時間|小时|时|hours?|hrs?|h|分(?:钟)?|min(?:utes?)?)?(半|(?:\d+)(?:分(?:钟)?|min))?)?/);
  if(!m||(!m[2]&&!m[5]&&/[天日回场週周]/.test(s)))return null;
  const hours=(n,unit,extra)=>/^(分|min)/.test(unit||'')?n/60:
    +n+(extra==='半'?0.5:extra?parseInt(extra,10)/60:0);
  const lo=hours(m[1],m[2]||m[5],m[3]);
  const hi=m[4]?hours(m[4],m[5]||m[2],m[6]):lo;
  return [Math.min(lo,hi),Math.max(lo,hi)];
}
function numbersFor(row){
  let result=filterNumbers.get(row);
  if(!result){
    result={ho:hoRange(row),hours:hourRange(row.hours)||hourRange(row.expected),
      prices:versionPending(row)?row.variants.map(v=>[v.price,v.price]):[priceBounds(row.price)]};
    filterNumbers.set(row,result);
  }
  return result;
}
function within(range,lo,hi){
  return !!range&&(lo===undefined||range[1]>=lo)&&(hi===undefined||range[0]<=hi);
}
function matchesFacets(x,f){
  if(f.system&&x.system!==f.system)return false;
  if((f.ratingLow!==undefined&&x.rating<f.ratingLow)||(f.ratingHigh!==undefined&&x.rating>f.ratingHigh))return false;
  if(f.ho){
    const {ho}=numbersFor(x);
    if(f.ho==='unknown'?!!ho:!within(ho,Number(f.ho),f.ho==='11'?undefined:Number(f.ho)))return false;
  }
  if((f.priceLow!==undefined||f.priceHigh!==undefined)&&
    !numbersFor(x).prices.some(range=>within(range,f.priceLow,f.priceHigh)))return false;
  if((f.timeLow!==undefined||f.timeHigh!==undefined)&&
    !within(numbersFor(x).hours,f.timeLow,f.timeHigh))return false;
  return true;
}
function filterTotal(){
  return [byAuthor,byTag,facets.system,facets.ho].filter(Boolean).length+
    ['price','rating','time'].filter(k=>facets[k+'Low']!==undefined||facets[k+'High']!==undefined).length;
}
function libraryFilterDialog(){
  const source=visibleSource(),terms=searchTerms(id('search').value);
  const select=(key,pairs,selected='')=>'<select id="filter_'+key+'">'+opts(pairs,selected)+'</select>';
  const authors=knownCreators().map(v=>['='+v,creatorChoice(v)]);
  const asPairs=items=>items.map(v=>[v,v]);
  const choice=(key,title,options,value=facets[key])=>field(title,select(key,[['','不限'],...options],value));
  const hoList=Array.from({length:11},(_,i)=>[String(i),i+' HO']);
  const starList=Array.from({length:11},(_,i)=>[String(i/2),i?i/2+' 星':'未评分']);
  function range(key,title){
    const pair=['Low','High'].map((suffix,index)=>{
      const name=key+suffix,label=index?'最高':'最低';
      if(key==='rating')return select(name,[['',label+'不限'],...starList],facets[name]).replace('<select ','<select aria-label="'+label+'评分" ');
      return input('filter_'+name,facets[name],label+'不限','aria-label="'+label+title+'" type="number" min="0" '+
        (key==='price'?'inputmode="numeric" step="1"':'inputmode="decimal" step="any"'));
    });
    return '<fieldset><legend>'+title+'</legend><div>'+pair[0]+'<span>至</span>'+pair[1]+'</div></fieldset>';
  }
  modal('筛选模组','<form id="filterForm" class="stack"><div class="two">'+
    choice('author','作者',[['*','收藏的作者'],['!','未填作者'],...authors],byAuthor)+
    choice('ho','HO 数',[...hoList,['11','11 HO 及以上'],['unknown','未填写']])+
    choice('tag','标签',asPairs(availableTags()),byTag)+
    choice('system','规则',asPairs(unique(scope().map(x=>x.system))))+
    '</div>'+range('price','价格（日元）')+range('rating','评分')+range('time','游玩时间（小时）')+
    '<p class="sub">未填 HO 数时按标注或人数推算。时长优先用实际记录，没填就用预计时长。范围有重合即可匹配。</p>'+
    '<div class="formEnd"><button type="button" id="clearFilters">清空条件</button>'+
    '<button id="applyFilters" class="primary" type="submit"></button></div></form>');
  const form=id('filterForm'),apply=id('applyFilters'),control=k=>id('filter_'+k);
  function readFilters(){
    const f={};
    for(const key of ['ho','system'])if(control(key).value)f[key]=control(key).value;
    for(const key of ['price','rating','time']){
      const lo=key+'Low',hi=key+'High';
      for(const k of [lo,hi])if(control(k).value!=='')f[k]=Number(control(k).value);
      control(hi).setCustomValidity(f[lo]>f[hi]?'上限应不小于下限。':'');
    }
    return f;
  }
  function count(){
    const f=readFilters(),author=control('author').value,tag=control('tag').value;
    const n=source.filter(x=>matchesLibrary(x,terms,author,tag,f)).length;
    apply.textContent='查看 '+n+' 个模组';
  }
  let pending;
  form.oninput=()=>{
    readFilters();
    clearTimeout(pending);
    pending=setTimeout(count,120);
  };
  popupCleanup=()=>clearTimeout(pending);
  id('clearFilters').onclick=()=>{
    for(const el of form.querySelectorAll('input,select'))el.value='';
    count();
  };
  form.onsubmit=e=>{
    e.preventDefault();
    const next=readFilters();
    if(!form.reportValidity())return;
    byAuthor=control('author').value;
    byTag=control('tag').value;
    facets=next;
    closeModal();
    render();
  };
  count();
}
function matchesAuthor(x,author=byAuthor){
  if(!author)return true;
  if(author==='*')return authorStars.includes(x.creator);
  if(author==='!')return !x.creator;
  return x.creator===author.slice(1);
}
// Normalize once per record, including long descriptions. Editing replaces the
// record object, and folder edits replace the folder tree.
const searchIndex=new WeakMap();
function searchText(value){
  return value.normalize('NFKC').toLowerCase();
}
function searchTerms(value){
  const query=searchText(value).trim();
  return query?query.split(/\s+/).map(text=>({text,no:parseNo(text)})):[];
}
function matchesTerms(terms,hay,booth){
  return terms.every(({text,no})=>hay.includes(text)||(no&&booth===no));
}
function recordText(x){
  let entry=searchIndex.get(x);
  const name=displayCreator(x.creator);
  if(!entry||entry.tree!==folders||entry.name!==name){
    const text=searchText([x.title,x.original,x.creator,name,x.shop,x.author,x.story,x.sourceStory,x.review,x.buyNote,
      x.tags,x.players,x.system,x.date,x.price,x.booth&&'BOOTH #'+x.booth,x.spll&&'SPLL:'+x.spll,
      ...x.groups.map(groupName)].join(' '));
    entry={tree:folders,name,text};
    searchIndex.set(x,entry);
  }
  return entry.text;
}
function matchesLibrary(x,terms,author,tag,f){
  return matchesAuthor(x,author)&&(!tag||tagsOf(x.tags).includes(tag))&&matchesFacets(x,f)&&
    (!terms.length||matchesTerms(terms,recordText(x),x.booth));
}
function shown(items=scope()){
  const terms=searchTerms(id('search').value);
  return sorted(visibleSource(items).filter(x=>matchesLibrary(x,terms,byAuthor,byTag,facets)));
}
// Wait for the IME to commit. Enter and clearing the field apply immediately.
function bindSearch(input,apply,delay=130){
  let timer,composing=false;
  function run(){
    clearTimeout(timer);
    if(input.isConnected)apply();
  }
  function queue(e){
    clearTimeout(timer);
    if(composing||e.isComposing)return;
    if(!input.value)run();
    else timer=setTimeout(run,delay);
  }
  input.oncompositionstart=()=>{composing=true;clearTimeout(timer)};
  input.oncompositionend=e=>{composing=false;queue(e)};
  input.oninput=queue;
  input.onkeydown=e=>{
    if(e.key==='Enter'&&!composing&&!e.isComposing&&e.keyCode!==229){
      e.preventDefault();
      run();
      input.blur();
    }
  };
  return ()=>clearTimeout(timer);
}
// Bound the initial DOM work without paging the underlying selection or export.
function renderPages(container,rows,makeRow,size,root=null,restore=0){
  let offset=0,observer;
  const more=document.createElement('button');
  more.type='button';
  more.className='loadRows link';
  more.textContent='显示更多';
  function append(){
    observer?.disconnect();
    const fragment=document.createDocumentFragment();
    const until=Math.min(rows.length,Math.max(offset+size,restore));
    for(;offset<until;offset++)fragment.append(makeRow(rows[offset],offset));
    more.remove();
    container.append(fragment);
    if(offset<rows.length){
      container.append(more);
      observer?.observe(more);
    }
  }
  if(typeof IntersectionObserver!=='undefined'&&rows.length>size){
    observer=new IntersectionObserver(entries=>{
      if(more.isConnected&&entries.some(e=>e.isIntersecting))append();
    },{root,rootMargin:'500px 0px'});
  }
  container.replaceChildren();
  more.onclick=append;
  append();
  return ()=>observer?.disconnect();
}
function changeView(key='all') {
  filter=folder(key)||['fav','none'].includes(key)?key:'all';
  byAuthor=byTag=id('search').value='';
  facets={};
  setDrawer(false);
  render();
}
function reset(dest){
  selected.clear(); selecting=false;
  changeView(dest);
}
function setDrawer(value) {
  document.body.classList.toggle('drawerOpen',value);
  id('shade').hidden=!value;
}
function initLibrary() {
  id('libraryFilter').onclick=libraryFilterDialog;
  id('drawer').onclick=()=>setDrawer(true);
  id('shade').onclick=()=>setDrawer(false);
  id('newFolder').onclick=()=>folderDialog();
  id('folderEdit').onclick=()=>folderDialog(currentFolder());
  id('newTag').onclick=()=>tagDialog();
  id('manage').onclick=()=>{selecting=!selecting;selected.clear();render()};
  id('pool').onclick=()=>poolDialog(selected.size?pickedRows():shown());
  document.addEventListener('keydown',e=>{
    if(box.open||e.target.matches('input,textarea,select'))return;
    if(e.key==='/'){e.preventDefault();id('search').focus()}
    if(e.key==='Escape'){setDrawer(false);if(selecting) resetSelection()}
  });
}
function renderRail(rows,all=scope()) {
  const free=all.filter(x=>!x.groups.length).length;
  const path=(key,title,n,glyph)=>`<button class="railItem ${filter===key?'active':''}" data-view="${key}">${icon(glyph)}${title}<small>${n}</small></button>`;
  id('shortcuts').innerHTML=path('all','全部模组',all.length,'library')+
    path('fav','我的收藏',all.filter(x=>x.fav).length,'heart')+
    (free||filter==='none'?path('none','未分组',free,'inbox'):'');
  const counts=new Map(), tagCounts=new Map();
  for(const x of all) {
    const keys=new Set();
    for(let k of x.groups) while(k&&!keys.has(k)){keys.add(k);k=folder(k)?.parent}
    for(const k of keys) counts.set(k,(counts.get(k)||0)+1);
    for(const t of tagsOf(x.tags)) tagCounts.set(t,(tagCounts.get(t)||0)+1);
  }
  id('folders').innerHTML=tree('',0,true).map(f=>{
    const kids=folders.some(child=>child.parent===f.id);
    return `<div class="branch ${filter===f.id?'active':''}" style="--indent:${Math.min(f.depth,5)*13}px;--tint:${f.color}">
      ${kids?`<button data-fold="${f.id}" aria-label="展开或收起" aria-expanded="${!collapsed.has(f.id)}">${icon('chevron')}</button>`:''}
      <button class="railItem" data-view="${f.id}" title="${esc(f.name)}">${icon('folder',true)}<span>${esc(f.name)}</span><small>${counts.get(f.id)||0}</small></button>
      <button class="editBranch" data-edit="${f.id}" aria-label="编辑文件夹 ${esc(f.name)}">${icon('more')}</button>
    </div>`;
  }).join('');
  for(const b of $$('[data-view]')) b.onclick=()=>changeView(b.dataset.view);
  for(const b of $$('[data-edit]')) b.onclick=()=>folderDialog(b.dataset.edit);
  for(const b of $$('[data-fold]')) b.onclick=()=>{
    const k=b.dataset.fold;
    if(collapsed.has(k))collapsed.delete(k);else collapsed.add(k);
    renderRail(rows);
  };
  const tags=availableTags();
  id('tags').innerHTML=tags.map((t,i)=>`<button class="railItem ${byTag===t?'active':''}" data-tag="${i}"><i style="background:${tagColor(t)}"></i><span>${esc(t)}</span><small>${tagCounts.get(t)||0}</small></button>`).join('')||'<span class="sub">还没有标签</span>';
  for(const b of $$('[data-tag]')) b.onclick=()=>chooseTag(tags[+b.dataset.tag]);
  id('heading').textContent=groupName();
  id('num').textContent=rows.length;
  id('folderEdit').hidden=!currentFolder();
  const count=filterTotal();
  id('filterCount').hidden=!count;
  id('filterCount').textContent=count||'';
  id('libraryFilter').classList.toggle('active',!!count);
  const ctx=id('context');
  ctx.innerHTML=(byAuthor?`<button id="clearAuthor">${esc(byAuthor==='*'?'收藏的作者':byAuthor==='!'?'未填作者':displayCreator(byAuthor.slice(1)))}${icon('x')}</button>`:'')+
    (byTag?`<button id="clearTag"># ${esc(byTag)}${icon('x')}</button>`:'');
  ctx.hidden=!ctx.childElementCount;
  if(byTag)id('clearTag').onclick=()=>chooseTag(byTag);
  if(byAuthor)id('clearAuthor').onclick=()=>{byAuthor='';render()};
}
function chooseTag(t){byTag=byTag===t?'':t;setDrawer(false);render()}
function mergeLocal(changed){
  const ids=new Set(changed.map(x=>x.id));
  return [...changed,...local.filter(x=>!ids.has(x.id))];
}
async function persistOrg(nextFolders, nextLabels, changed=[]) {
  const safe=checkTree(nextFolders);
  const next=mergeLocal(changed);
  await write({folders:safe,labels:nextLabels,local:next});
  folders=safe; labels=nextLabels; local=next;
  if(!folder(filter)&&!['all','fav','none'].includes(filter))filter='all';
  if(!availableTags().includes(byTag))byTag='';
  render();
}
function folderDialog(key='',parent=''){
  const f=folder(key);
  const blocked=new Set(f?[key,...tree(key).map(child=>child.id)]:[]);
  modal(f?'编辑文件夹':'新建文件夹',`<form class="stack" id="folderForm">
    ${field('名称',input('folderName',f?.name,'例如 近期想跑','required maxlength="50"'))}
    ${field('所在位置','<select id="parent">'+opts(folderOptions('顶层').filter(([k])=>!blocked.has(k)),f?.parent??parent)+'</select>')}
    <div class="row palette">${swatches.map(v=>`<button type="button" data-color="${v}" style="--c:${v}" aria-label="颜色 ${v}"></button>`).join('')}<input type="color" id="tint" aria-label="自选颜色" value="${f?.color||swatches[folders.length%swatches.length]}"></div>
    <div class="formEnd">${f?'<button type="button" id="removeFolder" class="link red">删除文件夹</button><button type="button" id="subFolder">新建子文件夹</button>':''}<button class="primary">保存</button></div></form>`);
  const pick=v=>{id('tint').value=v;$$('[data-color]').forEach(b=>b.classList.toggle('active',b.dataset.color===v))};
  for(const b of $$('[data-color]'))b.onclick=()=>pick(b.dataset.color);
  id('tint').oninput=e=>pick(e.target.value);
  pick(id('tint').value);
  id('folderName').focus();
  if(f){
    id('subFolder').onclick=()=>folderDialog('',key);
    id('removeFolder').onclick=async()=>{
      if(!confirm('删除文件夹「'+f.name+'」？模组不会删除，子文件夹会移到上一层。'))return;
      try{
        const next=folders.filter(a=>a!==f).map(a=>a.parent===key?{...a,parent:f.parent}:a);
        const changed=records().filter(x=>x.groups.includes(key)).map(x=>({...x,groups:x.groups.filter(k=>k!==key)}));
        await persistOrg(next,labels,changed);
        closeModal();toast('已删除文件夹，所有模组均保留');
      }catch(e){fail(e)}
    };
  }
  id('folderForm').onsubmit=async e=>{
    e.preventDefault();
    const data={id:f?.id||uid(),name:id('folderName').value.trim(),parent:id('parent').value,color:id('tint').value};
    if(!data.name)return toast('请输入文件夹名称');
    const same=folders.find(a=>a!==f&&a.name===data.name&&a.parent===data.parent);
    try{
      if(same){
        if(!f)return toast('这里已存在同名文件夹');
        if(blocked.has(same.id)||!confirm('同一位置已有「'+same.name+'」，合并这两个文件夹？模组和子文件夹都会保留。'))return;
        const next=folders.filter(a=>a!==f).map(a=>a.parent===key?{...a,parent:same.id}:a);
        const changed=records().filter(x=>x.groups.includes(key)).map(x=>({...x,groups:unique(x.groups.map(k=>k===key?same.id:k))}));
        await persistOrg(next,labels,changed);
        changeView(same.id);
      }else{
        collapsed.delete(data.parent);
        await persistOrg(f?folders.map(a=>a===f?data:a):[...folders,data],labels);
        if(!f)changeView(data.id);
      }
      closeModal();
    }catch(err){fail(err)}
  };
}
function tagDialog(){
  const all=availableTags();
  modal('管理标签',`<form class="stack" id="tagForm"><div class="row">${input('tagName','','添加标签，多个用逗号隔开','required')}<button class="primary">添加</button></div>
    <div class="tagManager">${all.map((v,i)=>`<div class="row"><span># ${esc(v)}</span><button class="link" type="button" data-rename="${i}">改名</button><button class="link red" type="button" data-remove="${i}">移除</button></div>`).join('')}</div></form>`);
  id('tagForm').onsubmit=async e=>{
    e.preventDefault();
    try{await persistOrg(folders,unique([...all,...tagsOf(id('tagName').value)]));tagDialog()}catch(err){fail(err)}
  };
  for(const b of $$('[data-remove],[data-rename]'))b.onclick=async()=>{
    const rename=b.hasAttribute('data-rename'), key=all[b.dataset.rename??b.dataset.remove];
    const value=rename?prompt('标签名称',key)?.trim():'';
    if(rename&&(!value||key===value))return;
    if(!rename&&!confirm('从所有模组移除标签「'+key+'」？'))return;
    const replace=list=>unique(list.flatMap(t=>t===key?tagsOf(value):[t]));
    const changed=records().filter(x=>tagsOf(x.tags).includes(key)).map(x=>({...x,tags:replace(tagsOf(x.tags)).join(' · ')}));
    try{await persistOrg(folders,replace(all),changed);tagDialog()}catch(err){fail(err)}
  };
  id('tagName').focus();
}

function groupChips(keys) {
  return tree().map(f=>`<label class="chip" style="--tint:${f.color}"><input type="checkbox" value="${f.id}" ${keys.includes(f.id)?'checked':''}>${icon('folder',true)}${esc(f.name)}</label>`).join('')||'<span class="sub">可从侧栏新建文件夹</span>';
}
function tagSuggestions() {
  return availableTags().map(v=>`<button type="button" class="chip suggestion" data-suggest="${esc(v)}">${esc(v)}</button>`).join('');
}
function bindSuggestions(el) {
  function reflect(){
    const chosen=tagsOf(el.value);
    for(const b of $$('[data-suggest]')) b.classList.toggle('active',chosen.includes(b.dataset.suggest));
  }
  for(const b of $$('[data-suggest]')) b.onclick=()=>{
    const key=b.dataset.suggest, t=tagsOf(el.value);
    el.value=(t.includes(key)?t.filter(s=>s!==key):[...t,key]).join(' · '); reflect();
  };
  el.oninput=reflect;
  reflect();
}
function pickedRows(){return sorted(scope().filter(x=>selected.has(x.id)))}
function resetSelection(){selected.clear();selecting=false;render()}
function togglePick(x){selecting=true;if(selected.has(x.id))selected.delete(x.id);else selected.add(x.id);refreshSelection(shown())}
function refreshSelection(rows){
  const bar=id('batchBar'), n=selected.size;
  bar.hidden=!selecting;
  id('cards').classList.toggle('selecting',selecting);
  id('manage').textContent=selecting?'取消多选':'多选';
  id('manage').insertAdjacentHTML('afterbegin',icon(selecting?'x':'check'));
  for(const el of $$('.card')){
    const on=selected.has(el.dataset.key);
    el.classList.toggle('chosenCard',on);
    el.querySelector('.pick').setAttribute('aria-pressed',String(on));
  }
  id('poster').disabled=id('pool').disabled=selecting&&!n;
  if(!selecting)return;
  const every=rows.length&&rows.every(x=>selected.has(x.id));
  const visible=rows.filter(x=>selected.has(x.id)).length;
  bar.innerHTML=`<b>已选 ${n} 项${n>visible?'（含其他页面 '+(n-visible)+' 项）':''}</b>
  <button id="allHere">${every?'取消本页':'全选本页'}</button>
  ${n?'<button id="uncheck">清空</button>':''}
  ${n?'<button id="filePicks">分组</button><button id="tagPicks">标签</button>':''}
  ${n?'<button id="picPicks">导出图片</button><button id="carPicks">导出清单</button>':''}
  ${n?'<button class="red" id="trashPicks">删除</button>':''}
  <button id="donePick" class="link">完成</button>`;
  id('donePick').onclick=resetSelection;
  id('allHere').onclick=()=>{rows.forEach(x=>every?selected.delete(x.id):selected.add(x.id));refreshSelection(rows)};
  if(!n)return;
  id('uncheck').onclick=()=>{selected.clear();refreshSelection(rows)};
  id('picPicks').onclick=()=>studio();
  id('carPicks').onclick=()=>poolDialog(pickedRows());
  if(id('filePicks')){
    id('filePicks').onclick=()=>batchEdit(false);
    id('tagPicks').onclick=()=>batchEdit(true);
    id('trashPicks').onclick=()=>deleteRecords(pickedRows()).catch(fail);
  }
}
function batchEdit(tags) {
  const chosen=pickedRows();
  modal((tags?'批量标签':'整理文件夹')+' · '+chosen.length+' 个模组',`<form class="stack" id="bulk">
    ${field('操作','<select id="method">'+opts([['add',tags?'添加标签':'添加到文件夹（保留原分组）'],['remove',tags?'移除指定标签':'移出指定文件夹'],['replace',tags?'替换所有标签':'移动到（替换所有分组）']],'add')+'</select>')}
    ${tags?input('bulkTags','','输入标签，多个用逗号隔开') :''}
    <div class="chips">${tags?tagSuggestions():groupChips([])}</div><button class="primary">应用到所选模组</button></form>`);
  if(tags)bindSuggestions(id('bulkTags'));
  id('bulk').onsubmit=async e=>{
    e.preventDefault();
    const values=tags?tagsOf(id('bulkTags').value):$$('#bulk input:checked').map(b=>b.value);
    const method=id('method').value;
    if(!values.length&&(method!=='replace'||!confirm('清空所选模组的全部'+(tags?'标签':'分组')+'？')))return toast('请先选择内容');
    const apply=old=>method==='replace'?values:method==='add'?unique([...old,...values]):old.filter(v=>!values.includes(v));
    const changed=chosen.map(x=>({...x,updated:Date.now(),...(tags?{tags:apply(tagsOf(x.tags)).join(' · ')}:{groups:apply(x.groups)})}));
    try{await save(mergeLocal(changed));closeModal();resetSelection();toast('已整理 '+chosen.length+' 个模组')}catch(err){fail(err)}
  };
}
function safeLayouts(list) {
  return Array.isArray(list)?list.filter(x=>typeof x?.name==='string'&&x.name.trim()).map(x=>({
    name:x.name.trim().slice(0,50), settings:cleanPoster(x.settings), heading:String(x.heading||'').slice(0,80)
  })):[];
}
