const siteViews = new Set(['discover', 'library', 'archive', 'roundtable']);

function showSiteView(name, updateUrl = true) {
  if (!siteViews.has(name)) name = 'discover';
  document.querySelectorAll('.site-view').forEach(view => view.classList.toggle('active', view.id === 'view-' + name));
  document.querySelectorAll('.site-nav button').forEach(button => {
    const active = button.dataset.siteView === name || (name === 'archive' && button.dataset.siteView === 'library');
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (updateUrl) history.pushState(null, '', '#' + name);
  window.scrollTo(0, 0);
}

function showVersion(version) {
  document.querySelectorAll('[data-version]').forEach(button => button.classList.toggle('active', button.dataset.version === String(version)));
  document.querySelector('#version-detail').textContent = version === 1
    ? '资料收集：整理四条搜索摘要，标出制度形式、试点收益、岗位差异与劳动保障。'
    : '论证整理：补充问题边界、三条主要论证链，以及交集、分歧和未解问题。';
}

async function loadHotList() {
  const list = document.querySelector('#hot-items');
  try {
    const response = await fetch('/api/hot');
    if (!response.ok) throw new Error('热榜暂不可用');
    const data = await response.json();
    if (!Array.isArray(data.items) || !data.items.length) throw new Error('热榜暂无内容');
    list.replaceChildren();
    data.items.forEach((item, index) => {
      if (typeof item.title !== 'string' || !/^https:\/\/www\.zhihu\.com\//.test(item.url)) return;
      const link = document.createElement('a');
      link.className = 'hot-item';
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const rank = document.createElement('span');
      rank.className = 'hot-rank';
      rank.textContent = String(index + 1).padStart(2, '0');
      const title = document.createElement('span');
      title.className = 'hot-title';
      title.textContent = item.title;
      const arrow = document.createElement('span');
      arrow.className = 'hot-arrow';
      arrow.textContent = '↗';
      link.append(rank, title, arrow);
      list.append(link);
    });
    document.querySelector('#hot-updated').textContent = data.stale ? '知乎热榜 · 最近缓存' : '知乎热榜 · 当前数据';
  } catch (error) {
    list.textContent = error.message + '。可以先体验本期演示档案。';
    document.querySelector('#hot-updated').textContent = '知乎热榜 · 暂不可用';
  }
}

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.siteView) showSiteView(button.dataset.siteView);
  if (button.dataset.version) showVersion(Number(button.dataset.version));
});

document.querySelector('#archive-search').addEventListener('input', event => {
  const query = event.target.value.trim().toLocaleLowerCase();
  const match = '四天工作制 值得扩大试点 制度设计 岗位差异 工作量 员工福祉 劳动保障 试点'.toLocaleLowerCase().includes(query);
  document.querySelector('#library-card').hidden = !match;
  document.querySelector('#library-empty').hidden = match;
  document.querySelector('#archive-count').textContent = match ? '1 份演示档案' : '0 份档案';
});

window.addEventListener('popstate', () => showSiteView(location.hash.slice(1), false));
window.addEventListener('hashchange', () => showSiteView(location.hash.slice(1), false));
showVersion(2);
showSiteView(location.hash.slice(1), false);
loadHotList();
