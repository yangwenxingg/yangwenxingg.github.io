import { marked } from './marked.js';
import DOMPurify from './dompurify.js';

const $ = (selector, scope = document) => scope.querySelector(selector);
const data = fetch('/content/site.json').then(readJson).catch(() => null);

function readJson(response) {
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

function element(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function status(text) {
  return element('p', 'status', text);
}

function excerpt(body) {
  return body.replace(/<!--[^]*?-->/g, ' ')
    .replace(/```[^]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[#>*`_|~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 96);
}

function markdown(content) {
  return DOMPurify.sanitize(marked.parse(content), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['form', 'input', 'style', 'iframe', 'object', 'embed', 'audio', 'video'],
    FORBID_ATTR: ['style', 'name'],
  });
}

function postRow(post, icon = post.type === 'note' ? '想' : '文') {
  const link = element('a', 'post-row');
  link.href = post.href;
  const symbol = element('span', 'post-icon', icon);
  symbol.setAttribute('aria-hidden', 'true');
  const copy = element('span');
  copy.append(element('span', 'item-title', post.title));
  const summary = post.description || excerpt(post.body || '');
  if (summary) copy.append(element('span', 'item-summary', summary));
  link.append(symbol, copy);
  if (post.date) {
    const time = element('time', 'item-date', post.date);
    time.dateTime = post.date;
    link.append(time);
  } else {
    link.append(element('span', 'item-date', '↗'));
  }
  return link;
}

function featuredPost(post) {
  const link = element('a', 'featured-post');
  link.href = post.href;
  const meta = element('span', 'featured-meta');
  const time = element('time', 'item-date', post.date);
  time.dateTime = post.date;
  meta.append(element('span', '', '最新文章'), time);
  link.append(meta, element('span', 'featured-title', post.title));
  const summary = excerpt(post.body);
  if (summary) link.append(element('span', 'featured-summary', summary));
  const arrow = element('span', 'featured-arrow', '↗');
  arrow.setAttribute('aria-hidden', 'true');
  link.append(arrow);
  return link;
}

function projectCard(project) {
  const link = element('a', 'project-card');
  link.href = project.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const title = element('span', 'item-title');
  title.append(element('span', '', project.title), element('span', '', '↗'));
  link.append(title, element('span', 'item-summary', project.description));
  return link;
}

function listInto(list, entries, render, empty) {
  list.replaceChildren(...(entries.length ? entries.map(render) : [status(empty)]));
}

function renderHome(site) {
  const blog = $('#blog-list');
  if (!blog) return;
  const map = $('#content-map');
  if (map) {
    import('./content-map.js').then(({ renderContentMap }) => renderContentMap(map, site))
      .catch((error) => console.warn('Content map could not load', error));
  }
  if (!site) {
    $('#notes-list').replaceChildren(status('随想暂时无法加载。'));
    const link = element('a', 'status small-link', '在 GitHub 浏览文章 ↗');
    link.href = 'https://github.com/yangwenxingg/yangwenxingg.github.io/issues';
    blog.replaceChildren(link);
    return;
  }
  const [featured, ...recent] = site.posts.filter((post) => post.type === 'blog').slice(0, 4);
  if (featured) {
    $('#featured-blog').replaceChildren(featuredPost(featured));
    blog.replaceChildren(...recent.map((post) => postRow(post)));
  } else {
    blog.replaceChildren(status('还没有博客。'));
  }
  listInto($('#notes-list'), site.posts.filter((post) => post.type === 'note').slice(0, 3), (post) => postRow(post), '还没有随想。');
  listInto($('#project-list'), site.projects, projectCard, '还没有展示的项目。');
}

function renderArchive(site) {
  const list = $('#archive-list');
  if (!list) return;
  const buttons = [...document.querySelectorAll('[data-filter]')];

  function select(kind) {
    const filter = ['blog', 'note'].includes(kind) ? kind : 'all';
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
    if (!site) {
      list.replaceChildren(status('文章暂时无法加载，请刷新页面。'));
      return;
    }
    listInto(list, site.posts.filter((post) => filter === 'all' || post.type === filter), (post) => postRow(post), '这个栏目还没有内容。');
  }

  function syncHash() {
    select({ '#notes': 'note', '#blog': 'blog' }[location.hash]);
  }
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const hash = { note: '#notes', blog: '#blog' }[button.dataset.filter] || '';
      history.replaceState(null, '', location.pathname + hash);
      select(button.dataset.filter);
    });
  }
  window.addEventListener('hashchange', syncHash);
  syncHash();
}

function renderPost(site) {
  const article = $('[data-post-id]');
  if (!article) return;
  const post = site?.posts.find(({ id }) => String(id) === article.dataset.postId);
  const body = $('#post-body');
  if (post) {
    body.innerHTML = markdown(post.body);
    for (const image of body.querySelectorAll('img')) image.loading = 'lazy';
  } else {
    body.replaceChildren(status('正文暂时无法加载，下方链接可以打开原文。'));
  }
}

function startLegacyLinks(site) {
  if (location.pathname !== '/') return;
  function redirect() {
    const match = location.hash.match(/^#\/?post\/(\d+)\/?$/);
    if (!match) return;
    const post = site?.posts.find(({ legacyId }) => legacyId === Number(match[1]));
    if (post) location.replace(post.href);
  }
  redirect();
  window.addEventListener('hashchange', redirect);
}

async function renderNews() {
  const list = $('#news-list');
  if (!list) return;
  let sources = {};
  try {
    ({ sources } = await fetch('/content/news.json').then(readJson));
  } catch {
    list.replaceChildren(status('资讯暂时无法加载。'));
    return;
  }

  const names = Object.keys(sources);
  const filters = $('#news-sources');
  const stamp = $('#news-status');
  const buttons = new Map();
  const dateStyle = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' });
  const refreshStyle = new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  });

  function select(name) {
    for (const [key, button] of buttons) button.setAttribute('aria-pressed', String(key === name));
    const active = name === '全部' ? Object.values(sources) : [sources[name]];
    const seen = new Set();
    const items = active.flatMap((source) => name === '全部' ? source.items.slice(0, 3) : source.items)
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
      .filter((item) => {
        if (seen.has(item.url)) return false;
        seen.add(item.url);
        return true;
      }).slice(0, name === '全部' ? 7 : 9);
    listInto(list, items, (item) => {
      const link = element('a', 'news-item');
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.append(element('span', 'item-title', item.title));
      const meta = element('span', 'item-meta', item.source);
      meta.append(element('span', '', dateStyle.format(new Date(item.date)) + ' ↗'));
      link.append(meta);
      return link;
    }, '暂无资讯。');
    const dates = active.map(({ updated }) => Date.parse(updated)).filter(Number.isFinite);
    stamp.textContent = dates.length ? '最近同步 ' + refreshStyle.format(Math.min(...dates)) : '资讯来源暂不可用';
  }

  for (const name of ['全部', ...names]) {
    const button = element('button', 'chip', name);
    button.type = 'button';
    button.addEventListener('click', () => select(name));
    buttons.set(name, button);
    filters.append(button);
  }
  select('全部');
}

function startSearch() {
  const dialog = element('dialog', 'search-dialog');
  dialog.setAttribute('aria-label', '站内与网页搜索');
  dialog.innerHTML = `<div class="search-field">
    <span class="search-icon" aria-hidden="true"></span>
    <input type="search" id="site-search" aria-label="搜索文章和项目" autocomplete="off" placeholder="输入标题、正文关键词或项目名">
    <button type="button" aria-label="关闭搜索"><kbd>ESC</kbd></button>
  </div>
  <div class="search-results" aria-live="polite"></div>
  <div class="search-web">
    <div class="search-web-form">
      <label for="site-search">在网页上搜索</label>
      <button type="button" class="button ghost" data-engine="bing">必应 ↗</button>
      <button type="button" class="button ghost" data-engine="baidu">百度 ↗</button>
      <button type="button" class="button ghost" data-engine="github">GitHub ↗</button>
    </div>
  </div>`;
  document.body.append(dialog);

  const input = $('#site-search', dialog);
  const results = $('.search-results', dialog);
  const engines = [...dialog.querySelectorAll('[data-engine]')];
  const endpoints = {
    bing: 'https://www.bing.com/search?q=',
    baidu: 'https://www.baidu.com/s?wd=',
    github: 'https://github.com/search?q=',
  };
  const normalize = (value) => value.normalize('NFKC').toLocaleLowerCase();
  let entries = [];
  let loaded = false;

  function update() {
    const tokens = normalize(input.value).trim().split(/\s+/u).filter(Boolean);
    for (const engine of engines) engine.disabled = !tokens.length;
    if (!loaded) {
      results.replaceChildren(status('正在准备搜索…'));
      return;
    }
    const matches = tokens.length
      ? entries.filter((entry) => tokens.every((token) => entry.search.includes(token)))
        .sort((a, b) => Number(tokens.some((token) => b.heading.includes(token))) - Number(tokens.some((token) => a.heading.includes(token))))
      : entries.slice(0, 4);
    listInto(results, matches.slice(0, 8), (row) => postRow(row, row.type === 'project' ? '↗' : row.type === 'note' ? '想' : '文'),
      tokens.length ? '站内没有找到，试试网页搜索。' : '站内搜索暂不可用。');
  }

  data.then((site) => {
    if (site) entries = [...site.posts, ...site.projects.map((project) => ({ ...project, type: 'project' }))]
      .map((entry) => ({
        ...entry, heading: normalize(entry.title),
        search: normalize([entry.title, entry.body, entry.description].filter(Boolean).join(' ')),
      }));
    loaded = true;
    update();
  });

  for (const control of document.querySelectorAll('[data-search]')) {
    control.addEventListener('click', open);
  }
  function open() {
    if (dialog.open) return;
    dialog.showModal();
    input.focus();
    update();
  }

  document.addEventListener('keydown', (event) => {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
    event.preventDefault();
    if (dialog.open) dialog.close();
    else open();
  });
  $('.search-field button', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  input.addEventListener('input', update);
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing || !input.value.trim()) return;
    const match = $('a', results);
    if (match) match.click();
    else window.open(endpoints.bing + encodeURIComponent(input.value.trim()), '_blank', 'noopener,noreferrer');
  });
  for (const engine of engines) {
    engine.addEventListener('click', () => {
      window.open(endpoints[engine.dataset.engine] + encodeURIComponent(input.value.trim()), '_blank', 'noopener,noreferrer');
    });
  }
}

function startEditor() {
  const form = $('#write-form');
  if (!form) return;
  const kind = $('#draft-kind');
  const title = $('#draft-title');
  const body = $('#draft-body');
  const preview = $('#draft-preview');
  const notice = $('#draft-status');
  const key = 'wenxin-home:draft:v1';
  let previewTimer;

  try {
    const draft = JSON.parse(localStorage.getItem(key) || '{}');
    kind.value = draft.kind === 'note' ? 'note' : 'blog';
    title.value = typeof draft.title === 'string' ? draft.title : '';
    body.value = typeof draft.body === 'string' ? draft.body : '';
  } catch {
    notice.textContent = '草稿读取失败。';
  }

  function render() {
    preview.innerHTML = body.value.trim() ? markdown(body.value) : '<p>输入 Markdown 后，预览会出现在这里。</p>';
  }
  render();

  form.addEventListener('input', () => {
    try {
      localStorage.setItem(key, JSON.stringify({ kind: kind.value, title: title.value, body: body.value }));
      notice.textContent = '草稿已保存在当前浏览器';
    } catch {
      notice.textContent = '浏览器无法保存草稿。';
    }
    clearTimeout(previewTimer);
    previewTimer = setTimeout(render, 80);
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(body.value);
      notice.textContent = '已复制 Markdown 正文';
    } catch {
      body.focus();
      body.select();
      notice.textContent = '已选中正文，可以手动复制。';
    }
  }

  $('#copy-draft').addEventListener('click', copy);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!title.value.trim() || !body.value.trim()) {
      notice.textContent = '请填写标题和正文。';
      (!title.value.trim() ? title : body).focus();
      return;
    }
    const isNote = kind.value === 'note';
    const url = new URL('https://github.com/yangwenxingg/yangwenxingg.github.io/issues/new');
    url.searchParams.set('title', '[' + (isNote ? '随想' : '博客') + '] ' + title.value.trim());
    url.searchParams.set('body', body.value);
    if (url.href.length > 6500) {
      url.searchParams.delete('body');
      copy().then(() => { notice.textContent = '正文较长，请把复制的 Markdown 粘贴到 GitHub 正文框。'; });
    } else {
      notice.textContent = '点击 GitHub 上的 Create 提交后，主页会自动发布。';
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  });
}

startSearch();
startEditor();
renderNews();
data.then((site) => {
  startLegacyLinks(site);
  renderHome(site);
  renderArchive(site);
  renderPost(site);
});
