import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
const root = new URL('../../', import.meta.url);
test('local fonts retain required weights, Cyrillic, WOFF2 files and licenses', async () => {
 const css = await readFile(new URL('css/fonts.css', root), 'utf8');
 assert(css.includes('font-weight: 400 700')); assert(css.includes('font-weight: 500 600'));
 assert.match(css, /U\+0400-045F/); assert.match(css, /U\+0490-0491/);
 for (const [,path] of css.matchAll(/url\(\.\.\/([^)]*)\)/g)) assert.equal((await readFile(new URL(path, root))).subarray(0,4).toString(), 'wOF2');
 for (const family of ['inter','fraunces']) assert.match(await readFile(new URL(`assets/fonts/${family}-OFL.txt`,root),'utf8'), /SIL OPEN FONT LICENSE Version 1.1/);
});
test('HTML has an early inline theme bootstrap and no external Google Fonts dependency', async () => {
 for (const page of (await readdir(root)).filter(name => name.endsWith('.html'))) {
  const html = await readFile(new URL(page,root),'utf8');
  assert(!html.includes('src="js/theme-init.js"'), page);
  assert(!html.includes('fonts.googleapis.com'), page);
  assert(!html.includes('fonts.gstatic.com'), page);
  assert(html.indexOf('<script data-theme-init>') < html.indexOf('<body'), page);
 }
});
test('landing defers noncritical stylesheets without changing CSS order and preloads the LCP image', async () => {
 const html=await readFile(new URL('index.html',root),'utf8');
 const cart=html.indexOf('<link data-cart-styles');
 assert(cart > html.indexOf('href="css/style.css"'));
 assert(cart < html.indexOf('href="css/theme.css"'));
 assert.match(html, /<link data-cart-styles[^>]*media="print"/);
 assert(html.includes('<noscript><link rel="stylesheet" href="css/cart.css"></noscript>'));
 const media=html.indexOf('href="css/media-components.css"');
 assert.match(html, /<link rel="stylesheet" href="css\/media-components\.css" media="print" onload="this\.media='all'">/);
 assert(html.includes('<noscript><link rel="stylesheet" href="css/media-components.css"></noscript>'));
 assert(media < html.indexOf('href="css/style.css"'));
 assert.match(html, /<link rel="preload" as="image"[^>]*imagesrcset="assets\/images\/hero-pour-over-480\.webp 480w, assets\/images\/hero-pour-over-800\.webp 800w, assets\/images\/hero-pour-over\.webp 1152w"[^>]*fetchpriority="high">/);
 const hero=html.match(/<img[^>]*fetchpriority="high"[^>]*>/)[0];
 assert(!hero.includes('loading="lazy"')); assert(hero.includes('srcset='));
});
