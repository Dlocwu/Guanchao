const views=new Set(['discover','library','archive','observe','notebook']);
const notesKey='guanchao-demo-notes';
const bookmarkKey='guanchao-archive-001';
const $app=s=>document.querySelector(s);
const escapeApp=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function showView(name){
  if(!views.has(name))name='discover';
  document.querySelectorAll('.app-view').forEach(el=>el.classList.toggle('active',el.id==='view-'+name));
  document.querySelectorAll('.site-nav button').forEach(el=>el.classList.toggle('active',el.dataset.view===name||(name==='archive'&&el.dataset.view==='library')));
  history.replaceState(null,'','#'+name);
  if(name==='notebook')renderNotebook();
  if(name==='archive')renderBookmark();
  window.scrollTo({top:0,behavior:'smooth'});
}

function renderVersion(version){
  document.querySelectorAll('[data-version]').forEach(el=>el.classList.toggle('selected',el.dataset.version===String(version)));
  $app('#version-detail').innerHTML=version===1
    ?'<b>资料收集</b>收集四条搜索摘要，标出试点、岗位、保障和制度形式；尚未建立论证关系。'
    :'<b>论证整理</b>补充问题边界、三条主要论证链，以及共识、分歧和待核实项。';
}

function renderBookmark(){
  const saved=localStorage.getItem(bookmarkKey)==='yes';
  $app('#bookmark-archive').textContent=saved?'★ 已收藏档案':'☆ 收藏档案';
  $app('#bookmark-count').textContent=saved?'1 份':'0 份';
  $app('#saved-archives').innerHTML=saved?'<div class="saved-archive"><b>四天工作制，值得扩大试点吗？</b><button data-view="archive">重新阅读 →</button></div>':'<p class="notebook-empty">收藏一份档案，稍后继续阅读。</p>';
}

function renderNotebook(){
  let notes=[];
  try{const parsed=JSON.parse(localStorage.getItem(notesKey)||'[]');if(Array.isArray(parsed))notes=parsed}catch{}
  $app('#note-count').textContent=notes.length+' 条';
  $app('#saved-notes').innerHTML=notes.length?notes.map(note=>'<div class="saved-note"><small>'+escapeApp(note.date||'')+' · '+escapeApp(note.mode==='custom'?'观战实验室':note.mode==='personas'?'AI 圆桌':'辩论场')+'</small><p>'+escapeApp(note.text||'')+'</p></div>').join(''):'<p class="notebook-empty">写下你改变的前提、仍然怀疑的证据，或想继续追问的问题。</p>';
  renderBookmark();
}

async function loadHot(){
  const target=$app('#hot-items');
  target.innerHTML='<p class="list-placeholder">正在读取知乎热榜…</p>';
  try{
    let response=await fetch('/api/hot');
    let data;
    if(response.ok)data=await response.json();
    else{
      response=await fetch('/hot-cache.json');
      if(!response.ok)throw new Error('读取失败');
      data=await response.json();
      data.stale=true;
    }
    target.innerHTML=data.items.map((item,index)=>'<a class="hot-item" href="'+escapeApp(item.url)+'" target="_blank" rel="noopener noreferrer"><span class="hot-rank">'+String(index+1).padStart(2,'0')+'</span><span class="hot-title">'+escapeApp(item.title)+'</span><span class="hot-arrow">↗</span></a>').join('');
    $app('#hot-updated').textContent=data.stale?'知乎热榜 · 最近缓存':'知乎热榜 · 当前数据';
  }catch(error){
    target.innerHTML='<p class="list-placeholder">'+escapeApp(error.message)+'。可先阅读右侧示例档案。</p>';
    $app('#hot-updated').textContent='知乎热榜 · 暂不可用';
  }
}

document.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button)return;
  if(button.dataset.view){showView(button.dataset.view);return}
  if(button.dataset.version){renderVersion(Number(button.dataset.version));return}
  if(button.id==='bookmark-archive'){
    if(localStorage.getItem(bookmarkKey)==='yes')localStorage.removeItem(bookmarkKey);
    else localStorage.setItem(bookmarkKey,'yes');
    renderBookmark();
    return;
  }
  if(button.id==='refresh-hot')loadHot();
});

$app('#archive-search').addEventListener('input',event=>{
  const query=event.target.value.trim().toLocaleLowerCase();
  const match='四天工作制 值得扩大试点 制度设计 岗位差异 工作量 员工福祉 劳动保障 试点'.toLocaleLowerCase().includes(query);
  $app('#library-results').hidden=!match;
  $app('#no-library-result').hidden=match;
  $app('#archive-count').textContent=match?'1 份档案':'0 份档案';
});

renderVersion(2);
renderBookmark();
showView(location.hash.slice(1)||'discover');
loadHot();
