import { viewport, world } from './data/balance.js';
import { weaponTypes } from './data/weapons.js';
import { attackCount, orbitalPosition } from './weapons.js';

function dot(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function draw(ctx, state) {
  const { width, height } = world;
  const player = state.player;
  // 所有实体使用地图坐标。只在绘制时平移画布，让镜头始终对准角色。
  ctx.fillStyle = '#080d0c';
  ctx.fillRect(0, 0, viewport.width, viewport.height);
  ctx.save();
  ctx.translate(viewport.width / 2 - player.x, viewport.height / 2 - player.y);
  ctx.fillStyle = '#101a17';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#20302a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 20; x < width; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
  for (let y = 20; y < height; y += 40) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
  ctx.stroke();
  ctx.strokeStyle = '#c8ad72';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, width - 4, height - 4);

  ctx.fillStyle = '#a8e581';
  for (const gem of state.gems) {
    ctx.beginPath();
    ctx.moveTo(gem.x, gem.y - 5);
    ctx.lineTo(gem.x + 4, gem.y);
    ctx.lineTo(gem.x, gem.y + 5);
    ctx.lineTo(gem.x - 4, gem.y);
    ctx.fill();
  }
  for (const enemy of state.enemies) {
    ctx.fillStyle = enemy.hitIn ? '#fff2ca' : enemy.slowIn ? '#90b9f0' : '#ef7767';
    ctx.fillRect(enemy.x - 8, enemy.y - 8, 16, 16);
  }
  for (const bullet of state.bullets) {
    if (bullet.type.visual === 'saw') {
      ctx.beginPath();
      for (let point = 0; point < 20; point++) {
        const angle = point * Math.PI / 10 + state.elapsed * 16;
        const radius = point % 2 ? 7 : 11;
        ctx.lineTo(bullet.x + Math.cos(angle) * radius, bullet.y + Math.sin(angle) * radius);
      }
      ctx.closePath();
      ctx.fillStyle = '#d6dddf';
      ctx.fill();
      dot(ctx, bullet.x, bullet.y, 3, '#455b57');
    } else if (bullet.type.visual === 'fireball') {
      dot(ctx, bullet.x, bullet.y, 9, '#f6753d');
      dot(ctx, bullet.x, bullet.y, 5, '#ffc16f');
    } else {
      dot(ctx, bullet.x, bullet.y, 4, '#ffe69e');
    }
  }
  for (const [key, weapon] of Object.entries(state.weapons)) {
    const type = weaponTypes[key];
    if (type.behavior !== 'orbit') continue;
    const count = attackCount(weapon);
    for (let i = 0; i < count; i++) {
      const orb = orbitalPosition(state, i, count, type);
      dot(ctx, orb.x, orb.y, 8, '#ef9661');
      dot(ctx, orb.x, orb.y, 4, '#ffdfa4');
    }
  }
  for (const bomb of state.bombs) {
    const fraction = bomb.age / bomb.type.fuse;
    const color = bomb.type.marker;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(bomb.tx, bomb.ty, 13, 0, Math.PI * 2);
    ctx.stroke();
    dot(ctx, bomb.x + (bomb.tx - bomb.x) * fraction,
      bomb.y + (bomb.ty - bomb.y) * fraction - Math.sin(fraction * Math.PI) * 24, 6, color);
  }
  for (const ring of state.rings) {
    const progress = ring.age / 0.34;
    ctx.strokeStyle = `rgba(${ring.color}, ${1 - progress})`;
    ctx.lineWidth = 5 - 3 * progress;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius * (0.55 + 0.45 * progress), 0, Math.PI * 2);
    ctx.stroke();
  }
  dot(ctx, player.x, player.y, player.r + 4, state.character.outline);
  dot(ctx, player.x, player.y, player.r, player.invulnerable && Math.floor(player.invulnerable * 20) % 2 ? '#ffffff' : state.character.color);
  ctx.restore();
}
