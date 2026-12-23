# 文新 · 个人主页

[打开主页](https://yangwenxingg.github.io/)

博客和随想以 GitHub Issues 为稿库。旧博客的 8 篇文章有本地归档，保留原来的日期、讨论入口和 `#post/…` 链接。

## 写作与发布

1. 打开主页右上角的 [写作台](https://yangwenxingg.github.io/write/)，选栏目，写 Markdown。草稿保存在当前浏览器。
2. 点「去 GitHub 发布」，使用 `yangwenxingg` 登录，在打开的 Issue 页面提交。正文较长时，按写作台提示把正文粘贴进去。
3. 发布工作流完成后，文章出现在所选栏目，并可在站内搜索到。编辑该 Issue 会更新文章，关闭 Issue 会从站点撤下。

也可以直接新建 Issue，标题以 `[博客] ` 或 `[随想] ` 开头。

## 本地预览

```sh
npm ci
npm run build
npm run preview
```

打开 `http://127.0.0.1:4173`。本地构建默认使用归档。GitHub Actions 发布时使用仓库令牌读取新增文章，抓取 RSS，并把站点部署到 GitHub Pages。

资讯来源包括少数派和 GitHub Blog，工作流每 6 小时刷新。主页土星照片来自 NASA/JPL-Caltech/Space Science Institute 的 [Cassini 任务](https://science.nasa.gov/photojournal/saturn-approaching-northern-summer/)。
