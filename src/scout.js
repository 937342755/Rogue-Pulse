import { parts, palette } from './data/scout.js';

// 预先合并横向同色像素，游戏循环只负责定位与着色。
const sprites = {};
for (const [name, rows] of Object.entries(parts)) {
  const runs = [];
  rows.forEach((row, y) => {
    for (const match of row.matchAll(/([a-z])\1*/g)) {
      runs.push([match.index, y, match[0].length, palette[match[1]]]);
    }
  });
  sprites[name] = runs;
}

function paint(ctx, part, x, y, flash = false) {
  for (const [u, v, width, color] of sprites[part]) {
    ctx.fillStyle = flash && color !== palette.k ? '#ffffff' : color;
    ctx.fillRect(x + u, y + v, width, 1);
  }
}

// 横向镜像和枪口方向分开求，倒退射击时脚步仍按移动方向播放。
export function scoutPose(sprite, aim) {
  const { time, stride, moving } = sprite;
  const shot = time - sprite.shot;
  const pierce = time - sprite.pierce;
  const storm = time - sprite.storm;
  const frame = Math.floor(stride / 9);
  const manual = aim && Math.hypot(aim.x, aim.y) >= 4;
  let angle = sprite.facing > 0 ? 0.24 : Math.PI - 0.24;
  if (shot < 0.45) angle = sprite.angle;
  if (manual) angle = Math.atan2(aim.y, aim.x);
  if (storm < 0.4) angle = Math.floor(storm * 40) * Math.PI / 8;
  if (pierce < 0.22) angle = sprite.pierceAngle;
  const facing = Math.abs(Math.cos(angle)) < 0.01 ? sprite.facing : Math.sign(Math.cos(angle));
  const step = moving ? [0, 1, 2, 1, 0, -1, -2, -1][frame] * sprite.facing * facing : 0;
  const bob = moving ? [0, -1, -1, 0][frame % 4] : Math.floor(time * 2) % 2;
  return { angle, facing, step, bob, shot, pierce, storm, frame };
}

function drawStorm(ctx, age) {
  // 每波从肩侧向外展开，末尾散成星点。
  for (let n = 0; n < 8; n++) {
    const theta = n * Math.PI / 4 + age * 2;
    const radius = 10 + Math.floor(age * 28);
    const x = Math.round(Math.cos(theta) * radius);
    const y = Math.round(Math.sin(theta) * radius) - 2;
    ctx.fillStyle = n % 2 ? palette.g : palette.l;
    ctx.fillRect(x - 1, y, 3, 1);
    ctx.fillRect(x, y - 1, 1, 3);
    ctx.fillStyle = palette.y;
    ctx.fillRect(x, y, 1, 1);
  }
  if (age < 0.27) paint(ctx, 'bunny', -3, -22 - Math.floor(age * 14));
}

export function drawScout(ctx, sprite, aim, flash) {
  const { angle, facing, step, bob, shot, pierce, storm, frame } = scoutPose(sprite, aim);
  ctx.save();
  ctx.scale(2, 2);
  ctx.fillStyle = '#06071299';
  ctx.fillRect(-7, 8, 14, 2);
  if (storm < 0.35) drawStorm(ctx, storm);
  ctx.scale(facing, 1);
  const kick = pierce < 0.1 ? 2 : shot < 0.05 ? 1 : 0;
  const sway = sprite.moving ? -1 - frame % 2 : -bob;
  paint(ctx, 'hair', -8 + sway, -5 + bob, flash);
  paint(ctx, 'pack', -9, -3 - bob, flash);
  paint(ctx, 'shoe', -4 - step, 5 - Math.max(0, step), flash);
  paint(ctx, 'shoe', step, 5 + Math.min(0, step), flash);
  paint(ctx, 'jacket', -4, -2 + bob, flash);
  const top = -17 + bob + (pierce < 0.1 ? 1 : 0);
  paint(ctx, 'head', -8 - kick, top, flash);
  if (!flash && sprite.time % 3.7 > 3.53) {
    for (const x of [-1, 4]) {
      ctx.fillStyle = palette.f;
      ctx.fillRect(x - kick, top + 11, 2, 3);
      ctx.fillStyle = palette.k;
      ctx.fillRect(x - kick, top + 12, 2, 1);
    }
  }
  // 枪口围绕手部转动。向上时向肩外偏移，避免遮住眼睛。
  ctx.translate(Math.sin(angle) < -0.55 ? 6 : 1, 2 + bob);
  ctx.rotate(Math.atan2(Math.sin(angle), Math.cos(angle) * facing));
  ctx.translate(-kick, 0);
  paint(ctx, 'rifle', -5, -4, flash);
  if (pierce < 0.18) {
    ctx.fillStyle = palette.c;
    ctx.fillRect(12, -2, 10, 4);
    ctx.fillStyle = palette.h;
    ctx.fillRect(14, -1, 15 - Math.floor(pierce * 60), 2);
    ctx.fillRect(16, -4, 1, 8);
  } else if (shot < 0.055 || storm < 0.15) paint(ctx, 'flare', 14, -2);
  ctx.restore();
}
