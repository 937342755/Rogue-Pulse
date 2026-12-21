import { drawScout } from './scout.js';

const actions = ['待机', '跑动', '三连射', 'E · 贯穿射击', 'R · 弹幕风暴'];
const durations = [3.7, 0.32, 0.81, 0.64, 0.4];
const size = 64;
const frames = 24;
document.title = '射手动作预览 · 失序脉冲';
const main = document.querySelector('main');
main.innerHTML = `
  <header><h1>射手动作预览</h1><a href="./">返回游戏</a></header>
  <div class="poses"></div>
  <footer><span>透明 PNG · 每格 64 × 64 · 每行 24 帧</span>
  <button>导出精灵图</button></footer>`;

// 复用游戏绘制函数，按动作周期采样。大招取连续六波中的一个周期。
function drawFrame(ctx, row, phase) {
  const time = durations[row] * phase;
  const sprite = {
    time, facing: 1, angle: 0, pierceAngle: 0, moving: row === 1,
    stride: row === 1 ? phase * 72 : 0,
    shot: row === 2 ? Math.min(2, Math.floor(time / 0.09)) * 0.09 : -Infinity,
    pierce: row === 3 ? 0 : -Infinity, storm: row === 4 ? 0 : -Infinity
  };
  ctx.save();
  ctx.translate(32, 35);
  ctx.scale(0.5, 0.5);
  drawScout(ctx, sprite, null, false);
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
  link.download = 'scout.png';
  link.href = sheet.toDataURL();
  link.click();
};
