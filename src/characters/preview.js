import { drawScout, drawScoutHat } from './scout/scout.js';
import { drawMeiyan, drawCharm } from './meiyan/meiyan.js';

const meiyan = location.search === '?meiyan';
const title = meiyan ? '梅偃动作预览' : '射手动作预览';
const actions = meiyan ? ['待机', '行走', '普攻 · 穿云符', 'E · 双符令', 'R · 四方玉阵'] : ['待机', '跑动', '三连射', 'E · 翻滚丢帽', 'R · 快速装填'];
const durations = meiyan ? [3.7, 0.36, 0.62, 0.64, 0.88] : [3.7, 0.32, 0.81, 0.64, 0.4];
const size = 64;
const frames = 24;
document.title = title + ' · 失序脉冲';
const main = document.querySelector('main');
main.innerHTML = `
  <header><h1>${title}</h1><a href="./">返回游戏</a></header>
  <div class="poses"></div>
  <footer><span>透明 PNG · 每格 64 × 64 · 每行 24 帧</span>
  <button>导出精灵图</button></footer>`;

// 复用游戏绘制函数，按动作周期采样。
function drawFrame(ctx, row, phase) {
  const time = durations[row] * phase;
  const sprite = {
    time, facing: 1, angle: 0, moving: row === 1,
    stride: row === 1 ? phase * 72 : 0,
    shot: row === 2 ? Math.min(2, Math.floor(time / 0.09)) * 0.09 : -Infinity,
    rollAt: row === 3 ? 0 : -Infinity, storm: row === 4 ? 0 : -Infinity
  };
  ctx.save();
  ctx.translate(32, 35);
  ctx.scale(0.5, 0.5);
  if (meiyan) {
    sprite.shot = row === 2 ? 0 : -Infinity;
    sprite.castAt = row >= 3 ? 0 : -Infinity;
    sprite.skill = row === 3 ? 'e' : 'r';
    drawMeiyan(ctx, sprite, null, false);
    if (row === 2 && time < 0.2) drawCharm(ctx, 24 + time * 160, 0, false, time);
  } else {
    if (row === 3) drawScoutHat(ctx, -27, 11);
    drawScout(ctx, sprite, null, false);
  }
  ctx.restore();
}

const sheet = document.createElement('canvas');
sheet.width = frames * size;
sheet.height = actions.length * size;
const atlas = sheet.getContext('2d');
const cards = actions.map((label, row) => {
  const card = document.createElement('figure');
  card.innerHTML = `<canvas width="64" height="64"></canvas><figcaption>${label}</figcaption>`;
  main.querySelector('.poses').append(card);
  for (let frame = 0; frame < frames; frame++) {
    atlas.setTransform(1, 0, 0, 1, frame * size, row * size);
    drawFrame(atlas, row, frame / frames);
  }
  return card.querySelector('canvas').getContext('2d');
});

function animate(ms) {
  cards.forEach((ctx, row) => {
    const frame = Math.floor(ms / 1000 / durations[row] * frames) % frames;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(sheet, frame * size, row * size, size, size, 0, 0, size, size);
  });
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
main.querySelector('button').onclick = () => {
  const link = document.createElement('a');
  link.download = meiyan ? 'meiyan.png' : 'scout.png';
  link.href = sheet.toDataURL();
  link.click();
};
