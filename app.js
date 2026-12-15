const list = document.getElementById("articles");
const article = document.getElementById("article");
const siteTitle = document.title;

function render() {
    const match = location.hash.match(/^#\/?post\/(\d+)$/);
    if (!match) {
        article.replaceChildren();
        list.hidden = false;
        document.title = siteTitle;
        return;
    }
    list.hidden = true;
    const template = document.getElementById("post-" + match[1]);
    if (!template) {
        article.textContent = "找不到这篇文章。";
        return;
    }
    article.replaceChildren(template.content.cloneNode(true));
    document.title = article.querySelector("h1").textContent + " | " + siteTitle;
}

addEventListener("hashchange", render);
render();
