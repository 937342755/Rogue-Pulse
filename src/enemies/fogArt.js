import { eliteArt, drawEliteSignals } from './eliteArt.js';
import { populations, mobImage } from './mobs.js';
import { keeperFrames, keeperPose } from './bosses/keeperMotion.js';
import { actionFrames, bossPose } from './bosses/bossMotion.js';

// 雾林基础素材与跨层精英共用缓存和离线包。
export const fogKinds = ['grunt', 'ranged', 'elite', 'boss'];
export const bossImages = ['boss', 'boss-scorpion', 'boss-medusa', 'boss-furnace', 'boss-warden', 'boss-core'];
const openCore = 'boss-open';
const mimicFrames = Array.from({length:6},(_,i)=>'mimic'+i);
function mimicPose(enemy, time) {
  if (enemy.action) return enemy.action.time > 0 ? 3 : 4;
  if (enemy.recovery > 0) return 5;
  return [0,1,0,2][Math.floor(time*7)%4];
}
export const enemyImages = [...mimicFrames, ...fogKinds, ...bossImages.slice(1), openCore, ...keeperFrames, ...Object.values(eliteArt),
  ...Object.values(actionFrames).flat(),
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
  if (enemy.role === 'mimic' && !cache.has('mimic0')) mimicFrames.forEach(sprite);
  const id = enemy.role === 'mimic' ? mimicFrames[mimicPose(enemy,state.elapsed)] : boss ? bossImages[state.floor - 1]
    : elite && Object.hasOwn(eliteArt, enemy.role) ? eliteArt[enemy.role]
    : mobImage(state.floor, kind, enemy.reinforced);
  let image = id && sprite(id);
  const ready = image?.complete && image.naturalWidth > 0;
  if (!ready) {
    if (state.floor !== 1 || !fogKinds.includes(kind)) return false;
    image = sprite(kind);
    if (!image.complete || !image.naturalWidth) return false;
  }
  // 在装甲闭合时预加载展开图。沿用伤害计算的弱点时钟，不另开计时器。
  const exposed = enemy.zeroCore && enemy.weakUntil > enemy.age;
  if (boss && enemy.zeroCore) {
    const open = sprite(openCore);
    if (exposed && open.complete && open.naturalWidth) image = open;
  }
  if (boss) {
    const frames = state.floor === 1 ? keeperFrames : actionFrames[state.floor];
    // 整组就绪后再取帧，避免首次播放时与静态图交替。
    if (!cache.has(frames[0])) frames.forEach(sprite);
    if (frames.every(key => cache.get(key).naturalWidth > 0)) {
      const pose = state.floor === 1 ? keeperPose(enemy) : bossPose(state.floor, enemy);
      if (pose != null) image = sprite(frames[pose]);
    }
  }
  const charging = enemy.windup || enemy.action?.time > 0 || enemy.hazards?.length;
  const pulse = Math.sin(state.elapsed * (charging ? 14 : 4) + x * 0.01);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.imageSmoothingEnabled = false;
  // 断开的弧光标记蓄力与首领阶段，不用实心光球模拟子弹。
  if ((boss || charging) && !enemy.zeroCore) {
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
  const size = boss ? image.naturalWidth : ready && !elite ? (enemy.reinforced ? 48 : 42) : enemy.enhanced ? 92 : 80;
  const floating = kind === 'ranged' || (boss && [3,5].includes(state.floor));
  const hover = floating ? Math.round(pulse * 1.5) : 0;
  ctx.drawImage(image, -size / 2, -size / 2 + hover, size, size);
  if (ready && elite) drawEliteSignals(ctx, enemy, state.elapsed, size / 80);
  if (elite) {
    ctx.fillStyle = '#180e27';
    const barY = enemy.role === 'mimic' ? -47 : -r-12;
    ctx.fillRect(-r-1, barY, r*2+2, 5);
    ctx.fillStyle = enemy.enhanced ? '#ffc251' : '#ca85ff';
    ctx.fillRect(-r, barY+1, 2*r*enemy.hp/ enemy.maxHp, 3);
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
