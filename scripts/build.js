import { fxIds } from '../src/combatFx.js';
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { Script } from 'node:vm';
import { itemIconIds } from '../src/itemIcons.js';
import { titleArt } from '../src/data/titleArt.js';
import { enemyImages } from '../src/fogArt.js';
import { mapImages } from '../src/mapArt.js';

const fx = {};
for (const id of fxIds) {
  const png = await readFile('assets/fx/' + id + '.png');
  fx[id] = 'data:image/png;base64,' + png.toString('base64');
}
const maps = {};
for (const id of mapImages) {
  const png = await readFile('assets/maps/' + id + '.png');
  maps[id] = 'data:image/png;base64,' + png.toString('base64');
}

const fog = {};
for (const kind of enemyImages) {
  const png = await readFile('assets/enemies/' + kind + '.png');
  fog[kind] = 'data:image/png;base64,' + png.toString('base64');
}

const icons = {};
for (const id of itemIconIds) {
  const png = await readFile('assets/items/' + id + '.png');
  icons[id] = 'data:image/png;base64,' + png.toString('base64');
}
const portrait = await readFile(titleArt.source);

// 单文件直接通过 file:// 运行，避免本地 ES 模块跨域限制。只打包游戏入口。
const { outputFiles } = await build({
  entryPoints: ['src/main.js'], bundle: true, write: false, format: 'iife',
  target: 'es2020', charset: 'utf8', minify: true,
  define: {
    __FX_PNG__: JSON.stringify(fx),
    __MAP_PNG__: JSON.stringify(maps),
    __FOG_PNG__: JSON.stringify(fog),
    __ITEM_PNG__: JSON.stringify(icons),
    __TITLE_PNG__: JSON.stringify('data:image/png;base64,' + portrait.toString('base64'))
  }
});
const code = outputFiles[0].text;
const template = await readFile('index.html', 'utf8');
const css = await readFile('style.css', 'utf8');
const html = template
  .replace('<link rel="stylesheet" href="./style.css">', () => '<style>' + css + '</style>')
  .replace(/<script type="module">[\s\S]*?<\/script>/, () => '<script>' + code + '</script>');
const inline = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
if (inline !== code || /<(link|script) [^>]*(href|src)=/i.test(html)) {
  throw new Error('单机版包含外部资源或入口未正确替换');
}
new Script(inline);
await mkdir('dist', { recursive: true });
await writeFile('dist/Rogue-Pulse.html', html);
console.log('dist/Rogue-Pulse.html');
