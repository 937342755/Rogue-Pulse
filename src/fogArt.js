import { eliteArt, drawEliteSignals } from './eliteArt.js';
import { populations, mobImage } from './data/mobs.js';

// 雾林基础素材与跨层精英共用缓存和离线包。
export const fogKinds = ['grunt', 'ranged', 'elite', 'boss'];
export const enemyImages = [...fogKinds, ...Object.values(eliteArt),
  ...populations.flatMap((group, i) => Object.keys(group).map(role => mobImage(i+1, role)))];
const embedded = typeof __FOG_PNG__ === 'undefined' ? null : __FOG_PNG__;
const cache = new Map();

export function enemySource(kind) {
  return embedded?.[kind] ?? './assets/enemies/' + kind + '.png';
}

function sprite(kind) {
  if (!cache.has(kind)) {
    const image = new Image();
    image.onerror = () => console.warn('敌人精灵加载失败', kind);
    image.src = enemySource(kind);
    cache.set(kind, image);
  }
  return cache.get(kind);
}

export function drawEnemySprite(ctx, state, enemy) {
  if (typeof Image === 'undefined') return false;
  const { kind, r, x, y } = enemy;
  const boss = kind === 'boss';
  const elite = kind === 'elite';
  const id = elite && Object.hasOwn(eliteArt, enemy.role) ? eliteArt[enemy.role]
    : mobImage(state.floor, kind, enemy.reinforced);
  let image = id && sprite(id);
  const ready = image?.complete && image.naturalWidth > 0;
  if (!ready) {
    if (state.floor !== 1 || !fogKinds.includes(kind)) return false;
    image = sprite(kind);
    if (!image.complete || !image.naturalWidth) return false;
  }
  const charging = enemy.windup || enemy.action?.time > 0 || enemy.hazards?.length;
  const pulse = Math.sin(state.elapsed * (charging ? 14 : 4) + x * 0.01);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.imageSmoothingEnabled = false;
  // 断开的弧光标记蓄力与首领阶段，不用实心光球模拟子弹。
  if (boss || charging) {
    const count = boss ? 2 + enemy.phase : 3;
    const radius = r + (boss ? 7 : 5) + pulse * 2;
    ctx.lineWidth = charging ? 3 : 2;
    ctx.strokeStyle = charging ? '#fff197' : ['','#ff8798','#ffbc54','#ff3970'][enemy.phase];
    for (let i = 0; i < count; i++) {
      const a = state.elapsed * (charging ? 3 : 0.9) + i * Math.PI * 2 / count;
      ctx.beginPath();
      ctx.arc(0, 0, radius, a, a + Math.PI / count);
      ctx.stroke();
    }
  }
  const size = ready && !elite ? (enemy.reinforced ? 48 : 42) : enemy.enhanced ? 92 : 80;
  const hover = kind === 'ranged' || boss ? Math.round(pulse * 1.5) : 0;
  ctx.drawImage(image, -size / 2, -size / 2 + hover, size, size);
  if (ready && elite) drawEliteSignals(ctx, enemy, state.elapsed, size / 80);
  if (elite || boss) {
    ctx.fillStyle = '#180e27';
    ctx.fillRect(-r-1, -r-12, r*2+2, 5);
    ctx.fillStyle = boss ? '#ff547d' : enemy.enhanced ? '#ffc251' : '#ca85ff';
    ctx.fillRect(-r, -r-11, 2*r*enemy.hp/ enemy.maxHp, 3);
  }
  const mark = enemy.hitIn ? '#fff' : enemy.critical ? '#ffe24a' : enemy.frozen || enemy.slowIn
    ? '#91eaff' : enemy.burning ? '#ff8228' : enemy.reinforced ? '#ffbc72' : null;
  if (mark) {
    ctx.fillStyle = mark;
    for (const side of [-1, 1]) {
      ctx.fillRect(side*r-1, -4, 2, 8);
      ctx.fillRect(side*r-3, -1, 6, 2);
    }
  }
  ctx.restore();
  return true;
}
