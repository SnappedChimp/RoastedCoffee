const root = document.querySelector('#article-content');
const el = (tag, text, className) => { const node = document.createElement(tag); if (text) node.textContent = text; if (className) node.className = className; return node; };
const link = (label, href) => { const node = el('a', label); node.href = href; return node; };
try {
 const response = await fetch('data/articles.json');
 if (!response.ok) throw new Error('load');
 const articles = await response.json();
 const article = articles.find(item => item.id === new URLSearchParams(location.search).get('id'));
 root.replaceChildren();
 if (!article) {
  document.title = 'Статтю не знайдено — Смажена кава';
  root.append(el('h1', 'Статтю не знайдено'), el('p', 'Оберіть одну з наших нотаток про каву.'));
  const list = el('ul'); articles.forEach(item => { const row = el('li'); row.append(link(item.title, `article.html?id=${item.id}`)); list.append(row); }); root.append(list);
 } else {
  document.title = `${article.title} — Смажена кава`;
  const words = [article.intro, ...article.sections.map(section => section[1]), ...article.tips].join(' ').trim().split(/\s+/u).length;
  const minutes = Math.max(1, Math.ceil(words / 180));
  const body = el('article');
  body.append(el('p', `${article.category} · ${minutes} хв читання`, 'article-meta'), el('h1', article.title), el('p', article.intro, 'article-intro'));
  const image = el('img'); image.src = article.image; image.alt = article.alt; image.className = 'article-image'; image.width = 1200; image.height = 900; body.append(image);
  article.sections.forEach(([heading, text]) => { const section = el('section'); section.append(el('h2', heading), el('p', text)); body.append(section); });
  const tips = el('aside', '', 'article-tips'); tips.append(el('h2', 'Спробуйте наступного разу')); const list = el('ul'); article.tips.forEach(tip => list.append(el('li', tip))); tips.append(list); body.append(tips);
  const cta = el('section', '', 'article-cta'); cta.append(el('h2', 'Знайдіть каву для свого ритуалу'), link('Перейти до каталогу', 'catalog.html')); body.append(cta);
  const related = el('nav', '', 'article-related'); related.setAttribute('aria-label', 'Інші статті'); related.append(el('h2', 'Ще про каву')); articles.filter(item => item.id !== article.id).forEach(item => related.append(link(item.title, `article.html?id=${item.id}`))); body.append(related); root.append(body);
 }
} catch {
 root.replaceChildren(el('h1', 'Не вдалося завантажити статтю'), el('p', 'Перевірте з’єднання та спробуйте оновити сторінку.'), link('До блогу', 'blog.html'));
}
