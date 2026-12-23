import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { Script } from 'node:vm';
import { itemIconIds } from '../src/itemIcons.js';

const icons = {};
for (const id of itemIconIds) {
  const png = await readFile('assets/items/' + id + '.png');
  icons[id] = 'data:image/png;base64,' + png.toString('base64');
}

// 单文件直接通过 file:// 运行，避免本地 ES 模块跨域限制。只打包游戏入口。
const { outputFiles } = await build({
  entryPoints: ['src/main.js'], bundle: true, write: false, format: 'iife',
  target: 'es2020', charset: 'utf8', minify: true,
  define: { __ITEM_PNG__: JSON.stringify(icons) }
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
