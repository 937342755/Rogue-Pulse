import { palette, parts } from './parts.js';
import { pixelPainter } from '../../render/pixels.js';

const paint = pixelPainter(parts, palette);

export function drawCharm(ctx, x, y, jade, time) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(2, 2);
  const sway = Math.round(Math.sin(time * 5));
  paint(ctx, jade ? 'jade' : 'seal', -2, (jade ? -4 : -5) + sway);
  if (jade) {
    ctx.fillStyle = palette.l;
    ctx.fillRect(3, -3 - sway, 1, 1);
    ctx.fillRect(-4, 2 + sway, 1, 1);
  }
  ctx.restore();
}

export function meiyanPose(sprite, aim) {
  const { time, moving, stride, skill } = sprite;
  const shot = time - sprite.shot;
  const castAge = time - sprite.castAt;
  const duration = skill === 'e' ? 0.64 : 0.88;
  const casting = castAge < duration;
  const manual = aim && Math.hypot(aim.x, aim.y) >= 4;
  const angle = manual ? Math.atan2(aim.y, aim.x) : sprite.angle;
  const facing = (manual || shot < 0.38) && Math.abs(Math.cos(angle)) > 0.01
    ? Math.sign(Math.cos(angle)) : sprite.facing;
  const frame = Math.floor(stride / 9) % 8;
  const step = moving ? [0, 1, 2, 1, 0, -1, -2, -1][frame] * facing * sprite.facing : 0;
  const bob = moving ? [0, -1, -1, 0][frame % 4] : Math.floor(time * 2) % 2;
  return { facing, step, bob, angle, shot, casting, phase: castAge / duration };
}

export function drawMeiyan(ctx, sprite, aim, flash) {
  const { facing, step, bob, angle, shot, casting, phase } = meiyanPose(sprite, aim);
  const jade = sprite.skill === 'r';
  const lift = casting ? Math.round(Math.sin(phase * Math.PI) * (jade ? 6 : 4)) : 0;
  const sway = sprite.moving ? -2 - Math.abs(step) : -bob;
  ctx.save();
  ctx.scale(2, 2);
  ctx.fillStyle = '#06071299';
  ctx.fillRect(-7, 8, 14, 2);
  ctx.scale(facing, 1);
  paint(ctx, 'hair', -12 + sway, -16 + bob, flash);
  paint(ctx, 'tail', -15, 1 + bob, flash);
  paint(ctx, 'leg', -4 - step, 4 - Math.max(0, step), flash);
  paint(ctx, 'leg', step, 4 + Math.min(0, step), flash);
  paint(ctx, 'mantle', -8 + (sprite.moving ? -1 : 0), -3 + bob, flash);
  paint(ctx, 'head', -8, -18 + bob, flash);
  if (!flash && sprite.time % 3.7 > 3.53) {
    for (const x of [-3, 3]) {
      ctx.fillStyle = palette.f;
      ctx.fillRect(x, -8 + bob, 3, 3);
      ctx.fillStyle = palette.k;
      ctx.fillRect(x, -7 + bob, 3, 1);
    }
  }
  function drawArm(side, x, y) {
    const start = side * 4;
    const length = Math.max(Math.abs(x - start), Math.abs(y), 1);
    for (let i = 0; i < length; i++) {
      const u = Math.round(start + (x - start) * i / length);
      const v = bob + Math.round(y * i / length);
      ctx.fillStyle = palette.k;
      ctx.fillRect(u - 1, v, 3, 4);
      ctx.fillStyle = flash ? palette.h : palette.c;
      ctx.fillRect(u, v + 1, 2, 2);
    }
    paint(ctx, 'hand', x - 2, y + bob, flash);
  }
  drawArm(-1, -5 - lift, 1 - lift);
  if (casting) {
    drawArm(1, 6 + lift, -lift);
    const count = jade ? 4 : 2;
    const radius = 9 + 11 * Math.min(1, phase * 1.6);
    ctx.globalAlpha = Math.min(1, (1 - phase) * 4);
    for (let i = 0; i < count; i++) {
      const theta = i * Math.PI * 2 / count + phase * Math.PI * (jade ? 1.5 : 0.5);
      const x = Math.round(Math.cos(theta) * radius);
      const y = Math.round(Math.sin(theta) * radius * 0.8) - 4;
      paint(ctx, jade ? 'jade' : 'seal', x - 2, y - 4);
      ctx.fillStyle = jade ? palette.a : palette.y;
      ctx.fillRect(x - 4, y, 1, 1);
      ctx.fillRect(x + 4, y - 2, 1, 1);
    }
  } else {
    const reach = Math.max(0, 1 - shot / 0.28);
    const x = Math.round(Math.cos(angle) * facing * 5 * reach);
    const y = Math.round(Math.sin(angle) * 5 * reach);
    drawArm(1, 6 + x, y);
    if (shot < 0.16) {
      ctx.fillStyle = palette.a;
      ctx.fillRect(8 + x, y + bob, 3, 1);
      ctx.fillRect(9 + x, y + bob - 1, 1, 3);
    }
  }
  ctx.restore();
}
