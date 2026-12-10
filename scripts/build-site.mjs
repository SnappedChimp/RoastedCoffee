import { readFile, writeFile, mkdir, readdir, cp, rm } from 'node:fs/promises';

// Preserve stylesheet files and their HTML cascade order in production.
const output = new URL('../dist/', import.meta.url);
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const directory of ['js', 'data', 'assets', 'css']) await cp(new URL(`../${directory}/`, import.meta.url), new URL(`${directory}/`, output), { recursive: true });
const themeInit = (await readFile(new URL('../js/theme-init.js', import.meta.url), 'utf8')).trim();
for (const name of await readdir(new URL('../', import.meta.url))) {
  if (!name.endsWith('.html')) continue;
  let html = await readFile(new URL(`../${name}`, import.meta.url), 'utf8');
  html = html.replace(/<script data-theme-init>[\s\S]*?<\/script>/, `<script data-theme-init>${themeInit}</script>`);
  const noscriptBlocks = [];
  html = html.replace(/<noscript>[\s\S]*?<\/noscript>/g, block => { noscriptBlocks.push(block); return `<!--noscript-${noscriptBlocks.length - 1}-->`; });
  html = html.replace(/<!--noscript-(\d+)-->/g, (_, index) => noscriptBlocks[Number(index)]);
  // Tiny theme bootstrap stays synchronous, but no longer adds a blocking network request.
  html = html.replace('<script src="js/theme-init.js"></script>', `<script>${themeInit}</script>`);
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
