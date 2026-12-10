import { readFile, writeFile, mkdir, readdir, cp, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { transform } from 'lightningcss';

// One small production step: copy runtime assets and minify CSS in its original cascade order.
const output = new URL('../dist/', import.meta.url);
await rm(output, { recursive: true, force: true });
await mkdir(new URL('css/', output), { recursive: true });
for (const directory of ['js', 'data', 'assets']) await cp(new URL(`../${directory}/`, import.meta.url), new URL(`${directory}/`, output), { recursive: true });
const themeInit = (await readFile(new URL('../js/theme-init.js', import.meta.url), 'utf8')).trim();
const fonts = (await readFile(new URL('../css/fonts.css', import.meta.url), 'utf8')).replaceAll('../assets/', 'assets/');
const inlineFonts = transform({ filename: 'fonts.css', code: Buffer.from(fonts), minify: true }).code.toString();
for (const name of await readdir(new URL('../', import.meta.url))) {
  if (!name.endsWith('.html')) continue;
  let html = await readFile(new URL(`../${name}`, import.meta.url), 'utf8');
  html = html.replace(/<script data-theme-init>[\s\S]*?<\/script>/, `<script data-theme-init>${themeInit}</script>`);
  html = html.replace(/<style data-local-fonts>[\s\S]*?<\/style>/, `<style data-local-fonts>${inlineFonts}</style>`);
  const noscriptBlocks = [];
  html = html.replace(/<noscript>[\s\S]*?<\/noscript>/g, block => { noscriptBlocks.push(block); return `<!--noscript-${noscriptBlocks.length - 1}-->`; });
  const links = [...html.matchAll(/<link\b[^>]*>/g)].filter(([tag]) => /rel="stylesheet"/.test(tag) && /href="css\/[^"]+"/.test(tag));
  // Deferred sheets are cascade boundaries: never move theme CSS ahead of cart CSS.
  const groups = [[]];
  for (const [tag] of links) {
    if (/media="print"/.test(tag)) { groups.push([]); continue; }
    groups.at(-1).push(tag);
  }
  for (const group of groups.filter(group => group.length)) {
    const chunks = await Promise.all(group.map(tag => readFile(new URL('../' + tag.match(/href="([^"]+)"/)[1], import.meta.url), 'utf8')));
    const { code } = transform({ filename: name + '.css', code: Buffer.from(chunks.join('\n')), minify: true });
    const hash = createHash('sha256').update(code).digest('hex').slice(0, 12);
    const filename = `site.${hash}.css`;
    await writeFile(new URL(`css/${filename}`, output), code);
    html = html.replace(group[0], `<link rel="stylesheet" href="css/${filename}">`);
    for (const tag of group.slice(1)) html = html.replace(tag, '');
    console.log(`${name}: ${Buffer.byteLength(chunks.join('\n'))} -> ${code.length} CSS bytes, ${group.length} -> 1 request`);
  }
  html = html.replace(/<!--noscript-(\d+)-->/g, (_, index) => noscriptBlocks[Number(index)]);
  // Tiny theme bootstrap stays synchronous, but no longer adds a blocking network request.
  html = html.replace('<script src="js/theme-init.js"></script>', `<script>${themeInit}</script>`);
  if (html.includes('data-cart-styles')) {
    const { code } = transform({ filename: 'cart.css', code: await readFile(new URL('../css/cart.css', import.meta.url)), minify: true });
    const hash = createHash('sha256').update(code).digest('hex').slice(0, 12);
    const path = `css/cart.${hash}.css`;
    await writeFile(new URL(path, output), code);
    html = html.replaceAll('css/cart.css', path);
  }
  // Strip source indentation, preserving whitespace inside scripts, styles and text controls.
  html = html.split(/(<(?:script|style|pre|textarea)\b[\s\S]*?<\/(?:script|style|pre|textarea)>)/gi)
    .map((part, index) => index % 2 ? part : part.replace(/<!--[\s\S]*?-->/g, '').replace(/^[ \t]+/gm, '').replace(/[ \t]+$/gm, '').replace(/\n{2,}/g, '\n'))
    .join('');
  await writeFile(new URL(name, output), html);
}
await cp(new URL('../_headers', import.meta.url), new URL('_headers', output));

for (const file of await readdir(new URL('data/', output))) {
  if (!file.endsWith('.json')) continue;
  const path = new URL(`data/${file}`, output);
  await writeFile(path, JSON.stringify(JSON.parse(await readFile(path, 'utf8'))));
}
