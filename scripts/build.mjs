import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const repo = 'yangwenxingg/yangwenxingg.github.io';
const profile = 'yangwenxingg';
const origin = 'https://yangwenxingg.github.io';

const archive = JSON.parse(await readFile('site/content/archive.json', 'utf8'));
const archivedIds = new Set(archive.map(({ id }) => id));
const published = [];

if (process.env.GITHUB_TOKEN) {
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: 'Bearer ' + process.env.GITHUB_TOKEN,
    'X-GitHub-Api-Version': '2022-11-28',
  };
  let next = 'https://api.github.com/repos/' + repo + '/issues?state=open&per_page=100';
  while (next) {
    const response = await fetch(next, { headers, signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error('GitHub Issues returned ' + response.status);
    for (const issue of await response.json()) {
      if (issue.pull_request || issue.user?.login !== profile || archivedIds.has(issue.number)) continue;
      const title = issue.title.match(/^\[(博客|随想)\]\s*(.+)$/u);
      if (!title || !issue.body?.trim()) continue;
      published.push({
        id: issue.number,
        title: title[2].trim(),
        date: issue.created_at.slice(0, 10),
        type: title[1] === '随想' ? 'note' : 'blog',
        body: issue.body.trim(),
        url: issue.html_url,
      });
    }
    next = response.headers.get('link')?.match(/<([^>]+)>; rel="next"/)?.[1];
  }
}

const posts = [...archive, ...published]
  .map((post) => ({ ...post, href: '/posts/' + post.id + '/' }))
  .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

const projects = [
  { title: 'chatgpt-demo', description: '基于 OpenAI API 的聊天示例。', href: 'https://github.com/yangwenxingg/chatgpt-demo' },
  { title: 'wechat-chatgpt', description: '通过 Wechaty 在微信上使用 ChatGPT。', href: 'https://github.com/yangwenxingg/wechat-chatgpt' },
  { title: 'puer-mock', description: '基于 Puer 和 Mock.js 的可配置 Mock 服务。', href: 'https://github.com/yangwenxingg/puer-mock' },
];

await rm('dist', { recursive: true, force: true });
await cp('site', 'dist', { recursive: true });
await rm('dist/content/archive.json');
await cp('node_modules/marked/lib/marked.esm.js', 'dist/assets/marked.js');
await cp('node_modules/dompurify/dist/purify.es.mjs', 'dist/assets/dompurify.js');
await mkdir('dist/assets/licenses', { recursive: true });
await cp('node_modules/marked/LICENSE', 'dist/assets/licenses/marked.md');
await cp('node_modules/dompurify/LICENSE', 'dist/assets/licenses/dompurify.txt');
await writeFile('dist/content/site.json', JSON.stringify({ posts, projects }));
await writeFile('dist/.nojekyll', '');

const index = await readFile('site/index.html', 'utf8');
const header = index.match(/  <a class="skip-link"[\s\S]+?<\/header>/)[0];
const footer = index.match(/  <footer[\s\S]+?<\/footer>/)[0];

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function page({ title, path, description, body, kind }) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#f9f8f4">
  <meta name="description" content="${escapeHtml(description)}">
  <title>${escapeHtml(title)} · 文新</title>
  <link rel="canonical" href="${origin}${path}">
  <link rel="icon" href="/assets/profile-avatar.webp" type="image/webp">
  <link rel="stylesheet" href="/assets/style.css?v=2">
  <script type="module" src="/assets/app.js?v=2"></script>
</head>
<body data-page="${kind}">
${header}
  <main id="main" class="shell inner-page">
    ${body}
  </main>
${footer}
</body>
</html>
`;
}

async function writePage(path, options) {
  const directory = 'dist' + path;
  await mkdir(directory, { recursive: true });
  await writeFile(directory + 'index.html', page({ ...options, path }));
}

await writePage('/archive/', {
  title: '博客与随想',
  kind: 'archive',
  description: '浏览文新的技术博客和随想。',
  body: `<a class="small-link back-link" href="/">← 返回主页</a>
    <h1 class="page-title">博客与随想</h1>
    <div class="tabs archive-tabs" aria-label="文章分类">
      <button class="chip" type="button" data-filter="all" aria-pressed="true">全部</button>
      <button class="chip" type="button" data-filter="blog" aria-pressed="false">博客</button>
      <button class="chip" type="button" data-filter="note" aria-pressed="false">随想</button>
    </div>
    <div id="archive-list" class="editorial-list"><p class="status">正在加载文章…</p></div>`,
});

await writePage('/write/', {
  title: '写作台',
  kind: 'write',
  description: '撰写 Markdown 博客和随想。',
  body: `<a class="small-link back-link" href="/">← 返回主页</a>
    <h1 class="page-title">写作台</h1>
    <p class="page-intro">随时写点什么。草稿保存在当前浏览器，提交 GitHub Issue 后自动发布到主页。</p>
    <div class="editor">
      <form id="write-form" class="editor-panel">
        <div class="editor-fields">
          <label>栏目<select id="draft-kind"><option value="blog">博客</option><option value="note">随想</option></select></label>
          <label>标题<input id="draft-title" required maxlength="200" autocomplete="off" placeholder="给这篇文章起个名字"></label>
        </div>
        <label class="draft-body-label">正文 <span>Markdown</span><textarea id="draft-body" required placeholder="从一句话开始…"></textarea></label>
        <div class="editor-actions">
          <p id="draft-status" role="status">草稿会自动保存</p>
          <button class="button ghost" id="copy-draft" type="button">复制 Markdown</button>
          <button class="button primary" type="submit">去 GitHub 发布 <span aria-hidden="true">↗</span></button>
        </div>
      </form>
      <section class="editor-panel preview-panel" aria-labelledby="preview-title">
        <h2 id="preview-title">预览</h2>
        <div id="draft-preview" class="prose"></div>
      </section>
    </div>`,
});

for (const post of posts) {
  const name = post.type === 'note' ? '随想' : '博客';
  await writePage(post.href, {
    title: post.title,
    kind: 'post',
    description: '文新的' + name + '《' + post.title + '》。',
    body: `<article class="article" data-post-id="${post.id}">
      <a class="small-link back-link" href="/archive/${post.type === 'note' ? '#notes' : ''}">← 返回${name}归档</a>
      <header class="article-header">
        <p class="eyebrow">${name} <span aria-hidden="true">·</span> <time datetime="${escapeHtml(post.date)}">${escapeHtml(post.date)}</time></p>
        <h1 class="page-title">${escapeHtml(post.title)}</h1>
      </header>
      <div id="post-body" class="prose"><p>正在加载正文…</p></div>
      <a class="button ghost discuss-link" href="${escapeHtml(post.url)}" target="_blank" rel="noopener noreferrer">在 GitHub 查看原文与讨论 ↗</a>
    </article>`,
  });
}

await writeFile('dist/robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n');
await writeFile('dist/sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  ['/', '/archive/', ...posts.map((post) => post.href)].map((path) => '<url><loc>' + origin + path + '</loc></url>').join('') +
  '</urlset>\n');
console.log('Built ' + posts.length + ' posts and ' + projects.length + ' projects.');
