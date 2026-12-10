/* 第一页（发现）与第二页（热点专题）的前端交互，无后端调用 */
(function () {
  const page = document.body.dataset.page;
  const $ = selector => document.querySelector(selector);
  let toastTimer = null;

  function toast(message) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  /* 演示专题入口 */
  const ready = {
    retire: { title: '延迟退休，对年轻人公平吗？', url: '../topic-v2/?id=retire' },
    green: { title: '城市扩容，该优先保障绿地吗？', url: '../topic-v2/?id=green' },
    traffic: { title: '流量营销，毁掉优质内容了吗？', url: '../topic-v2/?id=traffic' },
    shortvideo: { title: '短视频，正在降低专注力吗？', url: '../topic-v2/?id=shortvideo' },
    care: { title: '社区养老，能缓解养老压力吗？', url: '../topic-v2/?id=care' },
    remote: { title: '远程办公，会替代线下办公吗？', url: '../topic-v2/?id=remote' },
    social: { title: '线上社交，会蚕食现实关系吗？', url: '../topic-v2/?id=social' },
    paid: { title: '付费知识，真的值得买单吗？', url: '../topic-v2/?id=paid' },
  };
  const keywords = {
    retire: ['延迟退休', '退休', '年轻人'],
    green: ['城市扩容', '绿地', '城市规划'],
    traffic: ['流量营销', '优质内容', '流量'],
    shortvideo: ['短视频', '专注', '注意力', '刷视频', '碎片'],
    care: ['社区养老', '养老', '照护'],
    remote: ['远程办公', '线下办公', '居家办公'],
    social: ['线上社交', '现实关系', '社交'],
    paid: ['付费知识', '知识付费', '买课'],
  };

  function matchTopic(text) {
    const value = text.trim();
    if (!value) return null;
    for (const [id, words] of Object.entries(keywords)) {
      if (words.some(word => value.includes(word))) return id;
    }
    return null;
  }

  function openTopic(id, label) {
    const target = ready[id];
    if (target) {
      location.href = target.url;
      return true;
    }
    toast('「' + label + '」的论证档案还在整理中');
    return false;
  }

  /* ---------- 第一页 ---------- */
  function initDiscover() {
    const shell = $('#search-shell');
    const input = $('#keyword');
    const feedback = $('#search-feedback');

    input.addEventListener('focus', () => shell.classList.add('is-focus'));
    input.addEventListener('blur', () => shell.classList.remove('is-focus'));

    input.addEventListener('input', () => {
      const id = matchTopic(input.value);
      if (!input.value.trim()) { feedback.textContent = ''; return; }
      feedback.textContent = id
        ? '已找到档案：' + ready[id].title + '，回车即可打开。'
        : '暂时没有匹配的演示专题。';
      for (const button of document.querySelectorAll('#suggests button')) {
        button.setAttribute('aria-current', button.dataset.topic === id ? 'true' : 'false');
      }
    });

    shell.addEventListener('submit', event => {
      event.preventDefault();
      const value = input.value.trim();
      if (!value) {
        feedback.textContent = '先输入一个热点关键词，或从下面的推荐里选一个。';
        input.focus();
        return;
      }
      const id = matchTopic(value);
      if (!id) {
        // 任意关键词 → 实时生成专题
        const btn = $('#search-go');
        const originalText = btn ? btn.textContent : '';
        if (btn) { btn.disabled = true; btn.textContent = '正在检索…'; }
        feedback.textContent = '正在检索并整理专题，可能需要 1–2 分钟…';
        fetch('/api/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: value }),
        })
          .then(async response => {
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || '生成失败');
            feedback.textContent = '已生成专题，正在打开…';
            location.href = data.url;
          })
          .catch(error => {
            feedback.textContent = error.message;
            toast(error.message);
          })
          .finally(() => {
            if (btn) { btn.disabled = false; btn.textContent = originalText; }
          });
        return;
      }
      openTopic(id, ready[id].title);
    });

    document.addEventListener('click', event => {
      const button = event.target.closest('button[data-topic]');
      if (button) {
        const named = button.querySelector('h2, span:not(.no):not(.pill):not(.more)');
        const label = (named ? named.textContent : button.innerText).trim();
        openTopic(button.dataset.topic, label);
        return;
      }
      const soon = event.target.closest('[data-soon]');
      if (soon) {
        event.preventDefault();
        toast('「' + soon.dataset.soon + '」还没有做');
      }
    });
  }

  /* ---------- 第二页 ---------- */
  async function initTopic() {
    const grid = $('#thread-grid');
    const counter = $('#thread-count');
    const dots = $('#thread-dots');
    const prev = $('#thread-prev');
    const next = $('#thread-next');
    const id = new URLSearchParams(location.search).get('id') || 'care';
    $('.topic .hero .t-main').textContent = '专题加载中';
    $('.topic .hero h1 em').textContent = '';
    $('.topic .hero > p').textContent = '';
    $('.what-card .body').textContent = '';
    $('.core-q span').textContent = '';
    grid.replaceChildren();
    try {
      const response = await fetch('/data/topics.json');
      if (!response.ok) throw new Error('专题数据读取失败');
      const data = await response.json();
      const topic = data.topics.find(item => item.id === id);
      if (!topic) throw new Error('没有找到这个专题');
      $('#topic-debate-link').href = '../personas-v1/?id=' + id;
      $('#nav-debate-link').href = '../personas-v1/?id=' + id;
      const page = topic.page;
      const parts = page.topic_title.split(/，(.+)/);
      const main = parts[0];
      const question = parts[1] || '';
      $('.topic .hero .t-main').textContent = question ? main + '，' : main;
      const emphasis = document.createElement('span');
      emphasis.className = 'underlined';
      emphasis.textContent = question ? question.replace(/吗？$/, '') : '';
      $('.topic .hero h1 em').replaceChildren(emphasis, document.createTextNode(question && question.endsWith('吗？') ? '吗？' : ''));
      $('.topic .hero > p').textContent = page.lead;
      $('.what-card .body').textContent = page.background;
      $('.core-q span').textContent = page.core_question;
      $('#topic-closing').textContent = page.closing;
      document.title = '观潮｜热点专题 · ' + page.topic_title;
      document.querySelector('meta[name="description"]').content = page.lead;
      const sourceById = new Map(topic.sources.map(source => [source.id, source]));
      const backgroundLinks = $('#background-sources');
      backgroundLinks.replaceChildren(...page.background_source_ids.map((sourceId, index) => {
        const source = sourceById.get(sourceId);
        const link = document.createElement('a');
        link.href = source.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = source.content_type === 'Official' ? '查看官方依据 ↗' : '背景依据 ' + (index + 1) + ' ↗';
        link.title = source.title;
        return link;
      }));
      const tones = ['#ff8e9e', '#58cc02', '#a18cd1', '#f2a65a', '#5b8def'];
      grid.replaceChildren(...page.view_cards.map((view, index) => {
        const card = document.createElement('article');
        card.className = 'thread-card t' + (index + 1);
        card.style.setProperty('--tone', tones[index % tones.length]);
        card.setAttribute('role', 'button');
        card.tabIndex = 0;
        card.setAttribute('aria-expanded', 'false');
        card.dataset.card = view.tag;
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = view.tag;
        const title = document.createElement('h3');
        title.textContent = view.title;
        const summary = document.createElement('p');
        summary.className = 'sub';
        summary.textContent = view.one_liner;
        const peek = document.createElement('p');
        peek.className = 'peek';
        const peekLabel = document.createElement('span');
        peekLabel.className = 'peek-label';
        peekLabel.textContent = '展开观点';
        const arrow = document.createElement('i');
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '∨';
        peek.append(peekLabel, arrow);
        const detail = document.createElement('div');
        detail.className = 'detail';
        const inner = document.createElement('div');
        inner.className = 'detail-inner';
        for (const reason of view.reasons) {
          const paragraph = document.createElement('p');
          paragraph.textContent = reason.text;
          inner.append(paragraph);
          for (const sourceId of reason.source_ids) {
            const source = sourceById.get(sourceId);
            if (!source) continue;
            const link = document.createElement('a');
            link.className = 'source-link';
            link.href = source.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = '查看依据 ↗';
            link.title = source.title;
            inner.append(link);
          }
        }
        detail.append(inner);
        card.append(tag, title, summary, peek, detail);
        return card;
      }));
    } catch (error) {
      grid.replaceChildren();
      $('.topic .hero > p').textContent = error.message;
      $('#topic-closing').textContent = '';
      $('#background-sources').replaceChildren();
      return;
    }
    const cards = Array.from(grid.querySelectorAll('.thread-card'));
    const perView = () => (window.innerWidth <= 620 ? 1 : window.innerWidth <= 860 ? 2 : 3);
    let start = 0;

    const maxStart = () => Math.max(0, cards.length - perView());

    function layout() {
      const size = perView();
      start = Math.min(start, maxStart());
      const first = cards[0];
      const step = first ? first.getBoundingClientRect().width + 14 : 0;
      grid.style.transform = 'translate3d(' + (-start * step) + 'px,0,0)';
      cards.forEach((card, i) => {
        const visible = i >= start && i < start + size;
        card.dataset.off = visible ? '0' : '1';
        card.setAttribute('aria-hidden', visible ? 'false' : 'true');
        card.tabIndex = visible ? 0 : -1;
      });
      prev.disabled = start <= 0;
      next.disabled = start >= maxStart();
      const groups = maxStart() + 1;
      if (dots.children.length !== groups) {
        dots.innerHTML = '';
        for (let g = 0; g < groups; g++) {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.setAttribute('role', 'tab');
          dot.setAttribute('aria-label', '第 ' + (g + 1) + ' 组观点');
          dot.addEventListener('click', () => { start = g; layout(); });
          dots.appendChild(dot);
        }
      }
      Array.from(dots.children).forEach((dot, g) => dot.setAttribute('aria-selected', g === start ? 'true' : 'false'));
      const open = cards.filter(card => card.classList.contains('is-open')).length;
      const range = '第 ' + (start + 1) + '–' + Math.min(start + size, cards.length) + ' 条';
      counter.textContent = open ? range + ' · 已展开 ' + open : range;
    }
    function move(step) {
      start = Math.max(0, Math.min(start + step, maxStart()));
      layout();
    }
    function setOpen(card, open) {
      card.classList.toggle('is-open', open);
      card.setAttribute('aria-expanded', open ? 'true' : 'false');
      const label = card.querySelector('.peek-label');
      if (label) label.textContent = open ? '收起观点' : '展开观点';
      layout();
    }

    prev.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    window.addEventListener('resize', layout);

    cards.forEach(card => {
      card.addEventListener('click', event => {
        if (event.target.closest('a')) return;
        if (card.dataset.off === '1') { start = cards.indexOf(card); layout(); return; }
        setOpen(card, !card.classList.contains('is-open'));
      });
      card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
          event.preventDefault();
          setOpen(card, !card.classList.contains('is-open'));
          return;
        }
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          const step = event.key === 'ArrowRight' ? 1 : -1;
          const target = cards[cards.indexOf(card) + step];
          if (!target) return;
          const size = perView();
          const index = cards.indexOf(target);
          if (index < start) start = index;
          if (index >= start + size) start = index - size + 1;
          layout();
          target.focus();
        }
      });
    });

    document.addEventListener('click', event => {
      const soon = event.target.closest('[data-soon]');
      if (soon) {
        event.preventDefault();
        toast('「' + soon.dataset.soon + '」还没有做');
      }
    });

    layout();
    grid.gridState = () => ({
      total: cards.length, perView: perView(), start, maxStart: maxStart(),
      visible: cards.filter(c => c.dataset.off === '0').map(c => c.dataset.card),
      open: cards.filter(c => c.classList.contains('is-open')).map(c => c.dataset.card),
      counter: counter.textContent, prev: prev.disabled, next: next.disabled,
      dots: Array.from(dots.children).map(d => d.getAttribute('aria-selected')),
    });
  }

  if (page === 'discover') initDiscover();
  if (page === 'topic') initTopic();
})();
