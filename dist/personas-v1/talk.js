const $ = selector => document.querySelector(selector);
const state = { topic: null, selected: [], started: false, target: null, transcript: [], busy: false, waiting: false, extraSources: [] };
const tones = ['#ff8e9e', '#58cc02', '#a18cd1', '#f2a65a', '#5b8def'];
let toastTimer;
let revealTimer;
let pendingTurns = [];
let playing = false;

function toast(text) {
  const box = $('#toast');
  box.textContent = text;
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('show'), 3000);
}

function avatar(tone) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="25" fill="' + tone + '"/><circle cx="48" cy="37" r="17" fill="white" opacity=".92"/><path d="M17 90c0-17 14-27 31-27s31 10 31 27z" fill="white" opacity=".65"/></svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function roleFor(id) { return state.topic.roles.find(role => role.id === id); }
function toneFor(id) { return tones[state.topic.roles.findIndex(role => role.id === id) % tones.length]; }

function sourceButton(ids) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'source-link';
  button.textContent = '查看更多';
  button.addEventListener('click', () => openSources(ids));
  return button;
}

function openSources(ids) {
  const pool = [...state.topic.sources, ...state.extraSources];
  const found = [...new Set(ids)].map(id => pool.find(source => source.id === id)).filter(Boolean);
  if (!found.length) return;
  $('#source-title').textContent = found.length === 1 ? found[0].title : '观点依据';
  const body = $('#source-body');
  body.replaceChildren();
  for (const source of found) {
    const link = document.createElement('a');
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = source.title + ' ↗';
    const paragraph = document.createElement('p');
    paragraph.append(link);
    body.append(paragraph);
  }
  $('#source-back').classList.add('open');
  $('#source-close').focus();
}
function closeSources() { $('#source-back').classList.remove('open'); }

function renderCards() {
  const box = $('#persona-grid');
  box.style.setProperty('--role-columns', state.topic.roles.length);
  box.replaceChildren(...state.topic.roles.map((role, index) => {
    const card = document.createElement('article');
    card.className = 'panel persona';
    card.style.setProperty('--tone', tones[index % tones.length]);
    const img = document.createElement('img');
    img.className = 'avatar';
    img.alt = '';
    img.src = avatar(tones[index % tones.length]);
    const title = document.createElement('h2');
    title.textContent = role.name;
    const stance = document.createElement('p');
    stance.textContent = '“' + role.stance + '”';
    const focus = document.createElement('small');
    focus.textContent = '关注：' + role.focus.join('、');
    const source = document.createElement('button');
    source.className = 'source-link';
    source.type = 'button';
    source.textContent = '观点来源';
    source.addEventListener('click', () => openSources(role.source_ids));
    card.append(img, title, stance, focus, source);
    return card;
  }));
}

function renderSeats() {
  const box = $('#table-seats');
  box.replaceChildren(...state.topic.roles.filter(role => !state.started || state.selected.includes(role.id)).map(role => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'seat';
    button.style.setProperty('--tone', toneFor(role.id));
    button.setAttribute('aria-pressed', state.started ? String(state.target === role.id) : String(state.selected.includes(role.id)));
    const img = document.createElement('img');
    img.src = avatar(toneFor(role.id));
    img.alt = '';
    const label = document.createElement('span');
    label.textContent = role.name;
    button.append(img, label);
    button.addEventListener('click', () => {
      if (state.started) {
        state.target = state.target === role.id ? null : role.id;
      } else if (state.selected.includes(role.id)) {
        state.selected = state.selected.filter(id => id !== role.id);
      } else if (state.selected.length < 3) {
        state.selected.push(role.id);
      } else {
        toast('最多选择 3 位角色');
      }
      renderSeats();
      renderControls();
    });
    return button;
  }));
  const hint = document.createElement('span');
  hint.className = 'seat-hint';
  hint.textContent = state.started
    ? state.target ? '下一轮指定「' + roleFor(state.target).name + '」回应；再点一次取消。' : '点选角色，可指定下一轮由谁回应。'
    : '已选 ' + state.selected.length + ' 位 · 请选择 1–3 位';
  box.append(hint);
}

function renderTranscript() {
  const box = $('#transcript');
  if (!state.transcript.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = '选择 1–3 位角色后开始讨论。';
    box.replaceChildren(empty);
    return;
  }
  const shown = box.querySelectorAll(':scope > .message').length;
  if (box.querySelector('.empty') || shown > state.transcript.length) box.replaceChildren();
  for (const turn of state.transcript.slice(box.querySelectorAll(':scope > .message').length)) {
    const role = roleFor(turn.speaker);
    const row = document.createElement('div');
    row.className = 'message' + (turn.speaker === 'user' ? ' user' : '');
    const tone = role ? toneFor(role.id) : turn.speaker === 'user' ? '#59636f' : '#84bbe2';
    row.style.setProperty('--tone', tone);
    const who = document.createElement('div');
    who.className = 'who';
    const badge = document.createElement('img');
    badge.src = avatar(tone);
    badge.alt = '';
    const label = document.createElement('span');
    label.textContent = role ? role.name : turn.speaker === 'user' ? '你' : '主持人';
    who.append(badge, label);
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    const text = document.createElement('span');
    text.textContent = turn.text;
    bubble.append(text);
    if (turn.source_ids?.length) bubble.append(sourceButton(turn.source_ids));
    row.append(who, bubble);
    box.append(row);
  }
}

function renderControls() {
  $('#start').hidden = state.started;
  $('#start').disabled = !state.selected.length || state.busy;
  $('#pause').hidden = !state.started;
  $('#pause').disabled = !pendingTurns.length;
  $('#pause').textContent = pendingTurns.length ? playing ? '暂停播放' : '继续播放' : '播放完毕';
  $('#next').hidden = !state.started;
  $('#next').disabled = !pendingTurns.length;
  $('#end').hidden = !state.started;
  $('#end').disabled = state.busy && !pendingTurns.length;
  $('#restart').disabled = !state.selected.length || (state.busy && !pendingTurns.length);
  $('#ask').disabled = !state.started || state.busy;
  $('#ask').textContent = state.waiting ? '正在回应…' : '发送到会谈室';
  $('#room-question').textContent = state.started ? state.topic.core_question : '先选 1–3 位角色';
}

function revealTurns(turns) {
  pendingTurns = turns.slice();
  playing = true;
  state.busy = true;
  revealTimer = setTimeout(showNext, 2400);
  renderControls();
}

function showNext() {
  clearTimeout(revealTimer);
  revealTimer = null;
  state.transcript.push(pendingTurns.shift());
  renderTranscript();
  if (pendingTurns.length && playing) revealTimer = setTimeout(showNext, 2400);
  if (!pendingTurns.length) { playing = false; state.busy = false; }
  renderControls();
}

function togglePlayback() {
  playing = !playing;
  clearTimeout(revealTimer);
  revealTimer = playing ? setTimeout(showNext, 2400) : null;
  renderControls();
}

function start() {
  if (!state.selected.length) return;
  const selected = state.selected.map(roleFor);
  state.started = true;
  state.busy = true;
  state.transcript = [{ speaker: 'host', text: '围绕“' + state.topic.title + '”，先请' + selected.map(role => role.name).join('、') + (selected.length === 1 ? '谈谈看法。' : '各说一轮。') }];
  revealTurns(selected.map(role => ({ speaker: role.id, text: role.opening, source_ids: role.source_ids })));
  renderSeats();
  renderTranscript();
  renderControls();
}

function restart() {
  clearTimeout(revealTimer);
  revealTimer = null;
  pendingTurns = [];
  playing = false;
  state.busy = false;
  state.selected = [];
  state.started = false;
  state.target = null;
  state.transcript = [];
  $('#question').value = '';
  renderSeats();
  renderTranscript();
  renderControls();
}

function endTopic() {
  restart();
}

async function ask() {
  const text = $('#question').value.trim();
  if (!text || state.busy) return;
  state.busy = true;
  state.waiting = true;
  state.transcript.push({ speaker: 'user', text });
  renderTranscript();
  renderControls();
  try {
    const response = await fetch('/api/talk', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic_id: state.topic.id, version: state.topic.version, selected_role_ids: state.selected,
        target_role_id: state.target, question: text,
        history: state.transcript.slice(-11, -1).map(({ speaker, text }) => ({ speaker, text })),
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '回应生成失败');
    if (Array.isArray(data.extra_sources)) {
      for (const source of data.extra_sources) {
        if (source?.id && source?.url && !state.extraSources.some(item => item.id === source.id)) state.extraSources.push(source);
      }
    }
    if (data.searched > 0) toast('已自动检索 ' + (data.extra_sources?.length || 0) + ' 条新材料');
    state.target = null;
    $('#question').value = '';
    renderSeats();
    if (data.turns?.length) revealTurns(data.turns);
  } catch (error) {
    state.transcript.pop();
    renderTranscript();
    toast(error.message);
  } finally {
    state.waiting = false;
    if (!revealTimer) state.busy = false;
    renderControls();
  }
}

async function init() {
  try {
    const response = await fetch('/data/debate-topics.json');
    if (!response.ok) throw new Error('话题数据读取失败');
    const data = await response.json();
    const requested = new URLSearchParams(location.search).get('id') || 'care';
    state.topic = data.topics.find(topic => topic.id === requested);
    if (!state.topic) throw new Error('没有找到这个话题');
    $('#topic-title').textContent = state.topic.title;
    $('#topic-link').href = '../topic-v2/?id=' + state.topic.id;
    document.title = '观潮｜AI 会谈室 · ' + state.topic.title;
    $('#question').placeholder = '写下你的看法或问题…';
    const picker = $('#topic-select');
    for (const topic of data.topics) {
      const option = document.createElement('option');
      option.value = topic.id;
      option.textContent = topic.title;
      option.selected = topic.id === state.topic.id;
      picker.append(option);
    }
    picker.addEventListener('change', () => { location.href = '?id=' + picker.value; });
    const choices = $('#choices');
    for (const question of state.topic.suggestions) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'choice';
      button.textContent = question;
      button.addEventListener('click', () => { $('#question').value = question; $('#question').focus(); });
      choices.append(button);
    }
    renderCards();
    renderSeats();
    renderControls();
  } catch (error) {
    $('#topic-title').textContent = error.message;
    toast(error.message);
  }
}

$('#start').addEventListener('click', start);
$('#pause').addEventListener('click', togglePlayback);
$('#next').addEventListener('click', showNext);
$('#end').addEventListener('click', endTopic);
$('#restart').addEventListener('click', restart);
$('#ask').addEventListener('click', ask);
$('#save-note').addEventListener('click', () => {
  const note = $('#note').value.trim();
  if (!note) { toast('先写下你的想法'); return; }
  let notes = [];
  try { notes = JSON.parse(localStorage.getItem('guanchao-demo-notes') || '[]'); } catch {}
  notes.unshift({ mode: 'personas', topic_id: state.topic.id, date: new Date().toLocaleDateString('zh-CN'), text: note });
  localStorage.setItem('guanchao-demo-notes', JSON.stringify(notes));
  $('#note').value = '';
  $('#note-status').textContent = '已保存到此浏览器的思辨本。';
  toast('记录已保存');
});
$('#source-close').addEventListener('click', closeSources);
$('#source-back').addEventListener('click', event => { if (event.target.id === 'source-back') closeSources(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeSources(); });
document.addEventListener('click', event => {
  const soon = event.target.closest('[data-soon]');
  if (soon) { event.preventDefault(); toast('「' + soon.dataset.soon + '」还没有做'); }
});
init();

