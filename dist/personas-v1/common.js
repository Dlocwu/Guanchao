const mode=document.body.dataset.mode;
const sources={
  study:{title:'“四天工作制”让员工更幸福，且不影响工作效率',author:'Nature Portfolio',kind:'知乎文章 · 搜索结果摘要',summary:'文章介绍一项多国试点研究，讨论缩短工时与员工幸福感、倦怠和工作表现之间的关系。本原型仅转述搜索摘要，未独立复核研究数据。',url:'https://zhuanlan.zhihu.com/p/1961073356058128925?utm_medium=openapi_platform&utm_source=b38f6831b176'},
  job:{title:'四川一企业宣布每周工作 4 天，为什么工时减少反而可能提升效益？',author:'HR蔷薇',kind:'知乎回答 · 搜索结果摘要',summary:'答主区分一线岗位与办公室岗位，认为产出和在岗时间的关系会影响四天工作制的效果，并讨论流程优化的可能性。',url:'https://www.zhihu.com/question/2000235307233211376/answer/2000251162604106443?utm_medium=openapi_platform&utm_source=b38f6831b176'},
  risk:{title:'工作减负真能帮助减重吗？',author:'职业导师小全',kind:'知乎回答 · 搜索结果摘要',summary:'答主担忧四天工作制在落地时可能变为四天完成五天的任务，或伴随收入下降。这是风险判断，不是对所有企业的事实认定。',url:'https://www.zhihu.com/question/2037206448216741253/answer/2037234102236131951?utm_medium=openapi_platform&utm_source=b38f6831b176'},
  forms:{title:'一周只上 4 天班，全球规模试验结果出炉',author:'知识分子',kind:'知乎文章 · 搜索结果摘要',summary:'文章梳理几种四天工作制的差别，包括缩短工时、压缩工时与按比例减少薪资。文中的试验数据属于来源陈述，本原型未独立验证。',url:'https://zhuanlan.zhihu.com/p/1992671007044039531?utm_medium=openapi_platform&utm_source=b38f6831b176'}
};
const baseScripts={
  debate:[
    {speaker:'正方',text:'我支持扩大试点，前提是工资不变、工作时间实质减少。来源中的试点解读显示，这个方向值得继续验证。',source:'study'},
    {speaker:'反方',text:'值得验证，不等于现在就扩大。不同岗位的产出与在岗时间关系不同，不能把办公室经验直接套到所有行业。',source:'job'},
    {speaker:'正方',text:'扩大试点可以按行业和岗位分批进行，并把收入与工作量保障写进条件；它不是立即统一推广。',source:'forms'},
    {speaker:'反方',text:'如果实际任务仍要在四天内完成，员工可能承受更高压力。我们需要先知道试点是否真正减少了工作量。',source:'risk'},
    {speaker:'论证观察员',text:'双方争的是扩大试点的范围与前置保障。现有材料提供收益的研究解读，也提出岗位差异与落地风险；不足以给所有岗位下统一结论。'}
  ],
  custom:[
    {speaker:'自定义角色',text:'我希望先说清自己的判断和最在意的条件。',source:'forms'},
    {speaker:'档案质询者',text:'如果企业只改变上班天数，不改变任务安排，你的判断会变化吗？',source:'risk'},
    {speaker:'自定义角色',text:'我会根据工作量、收入和岗位差异，再决定自己支持到什么程度。',source:'job'},
    {speaker:'旁白',text:'自定义角色代表你的设定；涉及事实的发言仍应回到档案来源核对。'}
  ]
};
const roles=Array.isArray(window.GUANCHAO_ROLES)?window.GUANCHAO_ROLES:[];
const roleByName=Object.fromEntries(roles.map(r=>[r.name,r]));
const state={step:0,extras:[],playing:false,custom:null,aiTurns:[],busy:false,error:'',remaining:null,seat:null};let timer=null,toastTimer=null;
const $=s=>document.querySelector(s);
const setText=(selector,text)=>{const el=$(selector);if(el)el.textContent=text};
const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3000)}
function pause(){state.playing=false;clearInterval(timer);timer=null}
function script(){if(mode==='personas')return state.aiTurns;const rows=baseScripts[mode].map(row=>({...row}));if(mode==='custom'&&state.custom){const c=state.custom;rows[0].text=c.stance==='倾向暂缓推广'?'我倾向暂缓扩大试点。最在意的是'+c.concern+'。现有材料提醒我，不同岗位和实施方式可能产生不同结果。':c.stance==='暂时没有结论'?'我暂时没有结论。最想弄清的是'+c.concern+'，然后再判断是否值得扩大试点。':'我有条件地支持扩大试点，但要先确认'+c.concern+'。';rows[2].text=c.rule||'如果工作量、收入或岗位适用性无法说清，我会重新考虑自己的判断。'}return rows}
function message(row){const name=mode==='custom'&&state.custom&&row.speaker==='自定义角色'?state.custom.name:row.speaker;const role=roleByName[name];const refs=Array.isArray(row.citations)?row.citations.map((citation,index)=>'<button class="source-link" data-source="'+safe(citation.source)+'">依据 '+(index+1)+' · '+safe(sources[citation.source]?.author||'知乎观点')+'</button>').join('　'):'';const face=role?'<img src="'+role.avatar+'" alt="">':'<span class="who-badge" aria-hidden="true">'+safe(name.slice(0,1))+'</span>';const who=mode==='personas'?'<div class="who">'+face+'<span>'+safe(name)+'</span></div>':'<div class="who">'+safe(name)+'</div>';const tone=role?' style="--tone:'+role.tone+'"':'';return '<div class="message'+(row.speaker==='你'?' user':'')+'"'+tone+'>'+who+'<div class="bubble">'+safe(row.text)+(refs?'<div class="tiny">'+refs+'</div>':row.quote?'<div class="tiny">知乎检索片段原句：'+safe(row.quote)+'</div>':'')+(row.source?'<br><button class="source-link" data-source="'+row.source+'">查看相关来源</button>':mode==='personas'&&row.source===null?'<br><span class="tiny">本次检索暂无直接依据</span>':'')+'</div></div>'}
function paintAvatars(){for(const role of roles){const img=document.querySelector('img.avatar[data-role="'+role.id+'"]');if(img&&!img.getAttribute('src')){img.src=role.avatar;img.alt=role.name+' 头像（合成角色）'}}}
function renderSeats(){const box=$('#table-seats');if(!box)return;if(!box.dataset.ready){box.innerHTML=roles.map(role=>'<button type="button" class="seat" data-seat="'+role.name+'" style="--tone:'+role.tone+'" aria-pressed="false"><img src="'+role.avatar+'" alt=""><span>'+role.name+'</span></button>').join('')+'<span class="seat-hint" id="seat-hint"></span>';box.dataset.ready='1'}
for(const button of box.querySelectorAll('.seat'))button.setAttribute('aria-pressed',button.dataset.seat===state.seat?'true':'false');
const hint=$('#seat-hint');if(hint)hint.textContent=state.seat?'下一次发问由「'+state.seat+'」回答，再点一次可取消。':'请选择 1-3 位角色回答。'}

/* 悬停智能暂停：鼠标移入会谈区时暂停自动播放，移开后续播 */
const hoverState={paused:false,resumeTimer:null,leaveTimer:null};
function setupHoverPause(){
  const stage=$('.table-stage');if(!stage)return;
  const note=$('#hover-note');
  const clearTimers=()=>{clearTimeout(hoverState.resumeTimer);clearTimeout(hoverState.leaveTimer)};
  stage.addEventListener('mouseenter',()=>{
    clearTimers();
    if(!state.playing)return;
    hoverState.leaveTimer=setTimeout(()=>{
      if(!state.playing)return;
      pause();
      hoverState.paused=true;
      stage.classList.add('is-hovering','is-paused-by-hover');
      if(note)note.setAttribute('aria-hidden','false');
    },160);
  });
  stage.addEventListener('mouseleave',()=>{
    clearTimers();
    stage.classList.remove('is-hovering','is-paused-by-hover');
    if(note)note.setAttribute('aria-hidden','true');
    if(!hoverState.paused)return;
    hoverState.paused=false;
    hoverState.resumeTimer=setTimeout(()=>{
      if(state.playing)return;
      if(state.step>=script().length)return;
      state.playing=true;
      timer=setInterval(next,1750);
      render();
    },420);
  });
  /* 手动操作时清掉悬停暂停状态，避免与用户意图打架 */
  for(const id of ['auto','next','restart']){
    const el=$('#'+id);
    if(el)el.addEventListener('click',()=>{
      clearTimers();hoverState.paused=false;
      stage.classList.remove('is-hovering','is-paused-by-hover');
      if(note)note.setAttribute('aria-hidden','true');
    },true);
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&state.playing){pause();render()}
  });
}

/* 滚动吸附：页面即将滑过会谈区时短暂拦一下，避免一口气滚到页面底部 */
function setupScrollCatch(){
  const stage=$('.table-stage');if(!stage)return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const note=$('#scroll-catch');
  let caught=false,cooldown=0,releaseTimer=null,noteTimer=null,done=false;
  const showNote=()=>{
    if(!note)return;
    note.classList.add('show');
    clearTimeout(noteTimer);
    noteTimer=setTimeout(()=>note.classList.remove('show'),1500);
  };
  const release=()=>{
    caught=false;
    stage.classList.remove('is-catching');
    cooldown=Date.now()+800;
  };
  window.addEventListener('wheel',event=>{
    if(event.ctrlKey||event.deltaY<=0)return;
    const now=Date.now();
    if(caught){
      /* 已吸附：再推一下即可放行，不会把人卡住 */
      if(Math.abs(event.deltaY)>=40){
        clearTimeout(releaseTimer);
        release();
        done=true;
      }else{
        event.preventDefault();
        showNote();
      }
      return;
    }
    if(done||now<cooldown)return;
    const rect=stage.getBoundingClientRect();
    const viewport=window.innerHeight;
    /* 预判这一次滚动之后的位置：若会从"还没到"越过"已进入视口上部"，就先停一下 */
    const nextTop=rect.top-event.deltaY;
    const target=viewport*0.16;
    if(rect.top>target&&nextTop<=target){
      event.preventDefault();
      window.scrollTo({top:window.scrollY+(rect.top-target),behavior:'smooth'});
      caught=true;
      stage.classList.add('is-catching');
      showNote();
      clearTimeout(releaseTimer);
      releaseTimer=setTimeout(release,700);
    }
  },{passive:false});
}
function render(){const rows=script();let html='';for(let i=0;i<=state.step;i++){if(i>0)html+=message(rows[i-1]);html+=state.extras.filter(row=>row.at===i).map(message).join('')}const empty=mode==='personas'?(state.error||(rows.length?'已加载 AI 会谈室，点击“下一段”或“自动播放”查看。':'点击“开始 AI 会谈室”，由观潮 Agent 检索档案摘要并调用 DeepSeek 生成讨论。')):'点击“下一段”或“自动播放”，开始体验。';$('#transcript').innerHTML=html||'<div class="empty">'+safe(state.busy?'AI 正在生成讨论…':empty)+'</div>';setText('#progress',mode==='personas'&&!rows.length?'等待生成':state.step+' / '+rows.length+' 段');$('#next').disabled=state.busy||state.step>=rows.length;$('#auto').disabled=state.busy||(mode==='personas'&&!rows.length&&state.remaining===0);$('#ask').disabled=state.busy||(mode==='personas'&&state.remaining===0);if($('#regenerate'))$('#regenerate').disabled=state.busy||state.remaining===0;$('#auto').textContent=state.busy?'正在生成…':mode==='personas'&&!rows.length?'开始 AI 会谈室':state.playing?'暂停播放':'自动播放';if(mode==='personas')renderSeats();if(mode==='custom'&&state.custom){$('#custom-name-display').textContent=state.custom.name;$('#custom-stance-display').textContent=state.custom.stance+' · '+state.custom.concern+' · '+state.custom.style;$('#stage').classList.remove('locked')}}
function next(){state.step=Math.min(state.step+1,script().length);render();if(state.step>=script().length)pause()}
function auto(){if(mode==='personas'&&!state.aiTurns.length){generateDebate();return}if(state.playing){pause();render();return}state.playing=true;timer=setInterval(next,1750);render()}
async function loadSample(){try{const response=await fetch('/personas-v1/ai-sample.json');if(!response.ok)return;const data=await response.json();if(!Array.isArray(data.turns)||!data.turns.length)return;state.aiTurns=data.turns;setText('#sample-status','已加载 '+data.generatedAt+' 由'+(data.provider||'知乎直答（旧演示）')+'生成的会谈，可直接回放。');render()}catch{}}
async function loadQuota(){try{const response=await fetch('/api/personas/quota');if(!response.ok)throw new Error('本机服务不可用');const data=await response.json();state.remaining=data.available?1:0;setText('#quota-status',data.available?'知乎资料 + DeepSeek 已就绪；优先实时搜索。':'尚未配置 DeepSeek API 密钥；可回放历史演示。')}catch{state.remaining=0;setText('#quota-status','在线预览可回放历史演示；实时 AI 需运行已配置密钥的本机服务。')}render()}
async function callAi(input){const response=await fetch('/api/personas',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});const data=await response.json();if(!response.ok)throw new Error(data.error||'AI 请求失败');return data}
async function generateDebate(){if(state.remaining===0)return;state.busy=true;state.error='';render();try{const data=await callAi({action:'debate'});state.aiTurns=data.turns;state.step=1;state.extras=[];if(Number.isInteger(state.remaining))state.remaining--;setText('#sample-status','已由 DeepSeek API 生成新的会谈。');render();toast('会谈已生成，可以继续播放或插话')}catch(error){state.error=error.message;render();toast(error.message)}finally{state.busy=false;loadQuota();render()}}
function visibleHistory(){const rows=script(),history=[];for(let i=0;i<=state.step;i++){if(i)history.push(rows[i-1]);history.push(...state.extras.filter(row=>row.at===i))}return history.slice(-8).map(({speaker,text})=>({speaker,text}))}
async function askAi(question){if(state.remaining===0)return;const history=visibleHistory();const seat=state.seat;state.extras.push({at:state.step,speaker:'你',text:question});state.busy=true;render();setText('#quota-status','正在读取知乎资料并生成回应…');try{const data=await callAi({action:'interject',question,history,role:seat||undefined});for(const source of data.sources||[])sources[source.id]=source;state.extras.push({at:state.step,...data.turn});$('#question').value='';toast('AI 角色已回应')}catch(error){state.extras.pop();toast(error.message)}finally{state.busy=false;loadQuota();render()}}
function response(text){let speaker=mode==='debate'?'反方':mode==='personas'?'劳动保障派':'档案质询者';if(/工资|收入|薪/.test(text))return {speaker,text:'来源中的担忧是：如果收入下降或工作量不变，“多休一天”未必意味着员工受益。现有样本无法判断这种情况有多普遍。',source:'risk'};if(/效率|产出|效果/.test(text))return {speaker:mode==='debate'?'正方':mode==='personas'?'试点探索者':'档案质询者',text:'有文章介绍试点中的积极结果，但不同试点的制度与岗位并不相同。更稳妥的判断是分条件继续验证。',source:'study'};if(/成本|交付|客户|经营|反对/.test(text))return {speaker:mode==='personas'?'企业经营派':'档案质询者',text:'从经营角度看，关键是交付节奏能否跟上。若工时减少而交付不变，就需要补人或重排流程，这部分成本要先算清。现有材料只谈到岗位差异与流程优化，没有给出成本数据。',source:'job'};if(/形式|制度|压缩|减薪|哪种/.test(text))return {speaker:mode==='personas'?'制度形式派':'档案质询者',text:'先要分清是缩短工时、压缩工时，还是按比例减薪。材料把这几种形式区分开来，不同形式的结果不能混着比较。',source:'forms'};if(/岗位|行业|企业/.test(text))return {speaker:mode==='debate'?'反方':mode==='personas'?'岗位现实派':'档案质询者',text:'岗位差异是关键。有答主区分了依赖在岗时间的一线岗位与可能通过流程优化受益的办公室岗位。',source:'job'};return {speaker:'原型提示',text:'这版网页只为示例问题准备了规则化回应。正式产品需先检索档案依据，再生成回答；材料不足时应明确说明。'}}
function openSource(id){const s=sources[id];if(!s)return;$('#source-title').textContent=s.title;$('#source-body').innerHTML='<div class="meta">'+safe(s.kind)+'<br>作者：'+safe(s.author)+'</div>'+(s.quote?'<p><b>本轮引用：</b>'+safe(s.quote)+'</p>':'')+'<p>'+safe(s.summary)+'</p><a href="'+safe(s.url)+'" target="_blank" rel="noopener noreferrer">打开知乎原文</a><p class="tiny">原型只读取了搜索片段或问题回答摘要，请以原文理解完整观点。</p>';$('#source-back').classList.add('open');$('#source-close').focus()}
function closeSource(){$('#source-back').classList.remove('open')}
document.addEventListener('click',e=>{const soon=e.target.closest('[data-soon]');if(soon){e.preventDefault();toast('「'+soon.dataset.soon+'」还没有做');return}const b=e.target.closest('button');if(!b)return;if(b.dataset.seat){state.seat=state.seat===b.dataset.seat?null:b.dataset.seat;renderSeats();toast(state.seat?'已指定「'+state.seat+'」回答下一个问题':'已取消指定，由系统选择回答角色');return}if(b.dataset.source){openSource(b.dataset.source);return}if(b.dataset.choice){$('#question').value=b.dataset.choice;$('#question').focus();return}if(b.id==='next'){pause();next();return}if(b.id==='auto'){auto();return}if(b.id==='regenerate'){pause();generateDebate();return}if(b.id==='restart'){pause();state.step=0;state.extras=[];render();return}if(b.id==='ask'){if(mode==='custom'&&!state.custom){toast('先创建你的角色');return}const text=$('#question').value.trim();if(!text){toast('先写下你的问题或观点');return}pause();if(mode==='personas'){askAi(text);return}state.extras.push({at:state.step,speaker:'你',text},{at:state.step,...response(text)});$('#question').value='';render();toast('已插入当前讨论');return}if(b.id==='source-close'){closeSource();return}if(b.id==='save-note'){const text=$('#note').value.trim();if(!text){toast('先写下你的想法');return}let notes=[];try{notes=JSON.parse(localStorage.getItem('guanchao-demo-notes')||'[]')}catch{}notes.unshift({mode,date:new Date().toLocaleDateString('zh-CN'),text});localStorage.setItem('guanchao-demo-notes',JSON.stringify(notes));$('#note').value='';setText('#note-status','已保存到此浏览器的思辨本。');toast('记录已保存');return}});
document.addEventListener('submit',e=>{if(e.target.id!=='builder')return;e.preventDefault();state.custom={name:$('#name').value.trim()||'我的角色',stance:$('#stance').value,concern:$('#concern').value,style:$('#style').value,rule:$('#rule').value.trim()};pause();state.step=0;state.extras=[];render();$('#stage').scrollIntoView({behavior:'smooth',block:'start'});toast('角色已入场')});
$('#source-back').addEventListener('click',e=>{if(e.target.id==='source-back')closeSource()});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSource()});if(mode==='personas'){paintAvatars();setupHoverPause();setupScrollCatch()}render();if(mode==='personas'){loadSample();loadQuota()}

