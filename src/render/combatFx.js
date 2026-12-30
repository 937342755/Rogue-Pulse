// 只记录战斗内短暂的视觉反馈，不写入存档，不消耗战斗随机数。
export const fxIds = ['hit0','hit1','hit2','hit3','crit0','crit1','crit2','crit3',
  'trap1','trap2','trap3','trap4','trap5','trap6','calm','rage'];
const embedded = typeof __FX_PNG__ === 'undefined' ? null : __FX_PNG__;
const textures = new Map();
const impacts = new WeakMap();

// 预载所有帧，避免第一发暴击只显示最后几帧。
if (typeof Image !== 'undefined') {
  for (const id of fxIds) {
    const image = new Image();
    image.onerror = () => console.warn('特效加载失败', id);
    image.src = embedded?.[id] ?? './assets/fx/' + id + '.png';
    textures.set(id, image);
  }
}

export function drawFx(ctx, id, x, y, size, alpha = 1) {
  const image = textures.get(id);
  if (!image) return;
  if (!image.complete || !image.naturalWidth) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, x-size/2, y-size/2, size, size);
  ctx.restore();
}

// 对敌伤害和敌人生命共用显示单位，存档及战斗内部保留原精度。
export function combatPoints(value) {
  return value > 0 ? Math.max(1, Math.round(value * 100)) : 0;
}

export function recordHit(state, enemy, amount, critical) {
  if (!(amount > 0)) return;
  let pool = impacts.get(state);
  if (!pool || pool.floor !== state.floor || pool.phase !== state.phase) {
    pool = {floor:state.floor, phase:state.phase, hits:[], index:0};
    impacts.set(state, pool);
  }
  if (pool.hits.length >= 96) pool.hits.shift();
  const lane = (pool.index++ % 5) - 2;
  pool.hits.push({x:enemy.x, y:enemy.y, r:enemy.r, lane, critical, start:state.elapsed,
    label: String(combatPoints(amount)) + (critical ? '!' : '')});
}

export function drawHits(ctx, state) {
  const pool = impacts.get(state);
  if (!pool || pool.floor !== state.floor || pool.phase !== state.phase) return;
  const hits = pool.hits;
  while (hits.length && state.elapsed - hits[0].start >= 0.72) hits.shift();
  if (!hits.length) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#100b23';
  for (const h of hits) {
    const age = state.elapsed - h.start;
    const t = age / (h.critical ? 0.72 : 0.52);
    if (t >= 1) continue;
    ctx.globalAlpha = Math.min(1, (1-t)*3);
    if (age < 0.2) drawFx(ctx, (h.critical ? 'crit' : 'hit') + Math.floor(age*20),
      h.x, h.y, h.critical ? 46 : 30, 0.9);
    const x = h.x + h.lane * (6 + t*9);
    const y = h.y - h.r - 5 - 37*t - Math.abs(h.lane)*3;
    ctx.font = h.critical ? (age < 0.1 ? '900 27px monospace' : '900 22px monospace') : 'bold 14px monospace';
    ctx.fillStyle = h.critical ? '#ffda50' : '#bffaff';
    ctx.strokeText(h.label,x,y);
    ctx.fillText(h.label,x,y);
  }
  ctx.restore();
}
