import { campaign, enemies } from '../../core/balance.js';
import { distance } from '../../core/math.js';
import { zeroRules } from '../../world/zeroRules.js';
import { keeperCue } from './keeperMotion.js';
import { furnaceImpact } from './bossMotion.js';

// 每层依次列出开场招式、二阶段追加招式。暴走时强化招式组合。
const patterns = [
  ['dash', 'slam', 'fan'],
  ['snipe', 'burst', 'cross'],
  ['wave', 'bomb', 'laser'],
  ['jump', 'lava', 'charge'],
  ['divide', 'wall', 'seal'],
  ['wave', 'dash', 'laser', 'bomb']
];

function volley(state, boss, angle, count, spacing, speed, power) {
  if (state.floor === 1) keeperCue(boss, 'fire');
  for (let i = 0; i < count; i++) {
    const a = angle + (i - (count - 1) / 2) * spacing;
    const v = speed * enemies.projectileSpeedRate;
    state.hostile.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      boss: true, damage: boss.attack * power, life: 5 });
  }
}

function castPattern(state, boss, skill, angle) {
  const { x, y } = state.player;
  const rage = boss.phase === 3;
  const origin = { x: boss.x, y: boss.y };
  const add = (shape, delay, power, extra = {}) => boss.hazards.push({
    shape, x, y, delay, time: -delay, duration: 0, power, ...extra
  });
  switch (skill) {
    case 'coreFan':
      add('fanShot', 0.85, 0.35, { ...origin, angle, radius: 150 });
      break;
    case 'fan':
      volley(state, boss, angle, rage ? 9 : 5, 0.22, 205, 0.35);
      break;
    case 'slam':
      add('disk', 0.95, 1.3, { radius: rage ? 115 : 88 });
      break;
    case 'dash':
    case 'charge':
      add('dash', skill === 'charge' ? 1.3 : 0.85, skill === 'charge' ? 1.6 : 1,
        { ...origin, angle, length: Math.min(520, distance(boss, state.player) + 65), radius: 30, duration: 0.32 });
      break;
    case 'snipe':
      add('line', 1.2, 1.6, { ...origin, angle, length: 850, radius: 12, duration: 0.12 });
      break;
    case 'burst':
      for (let i = 0; i < (rage ? 7 : 4); i++) add('shot', i * 0.19, 0.45, { angle });
      break;
    case 'cross':
      for (const offset of [-1, 1]) add('line', 1, 1, { angle: offset * Math.PI / 4, radius: 15, length: 620, centered: true, duration: 0.25 });
      break;
    case 'wave':
      if (state.floor === 6) add('wave', 1.65, 0.6, { ...origin, radius: 18, duration: 3.6 });
      add('wave', 0.85, 0.6, { ...origin, radius: 18, duration: state.floor === 6 ? 3.6 : 2.5 });
      break;
    case 'bomb':
    case 'seal':
      for (let i = -2; i <= 2; i++) add('disk', 1 + Math.abs(i) * 0.22, 1, {
        x: x + i * 94, y: y + (i % 2) * 48, radius: 64, duration: skill === 'seal' ? 3 : 0
      });
      break;
    case 'laser':
      add('line', 1.1, 0.6, { ...origin, angle, length: 520, centered: true,
        radius: 9, spin: rage ? 1.5 : 1, duration: 3 });
      break;
    case 'jump':
      add('disk', 0.95, 1.3, { radius: 92, jump: true, repeat: rage ? 2 : 1 });
      break;
    case 'lava':
      add('disk', 1, 0.45, { radius: 95, duration: 5 });
      break;
    case 'divide':
    case 'wall':
      if (rage) add('line', 1.25, 0.6, { angle: 0, radius: 14, centered: true, length: 350, duration: 2 });
      add('line', 1, 0.6, { angle: Math.PI / 2, radius: 14, centered: true, length: 350,
        x: skill === 'wall' ? x - 220 : x, velocity: skill === 'wall' ? 130 : 0, duration: 3.5 });
      break;
  }
}

function updateHazards(state, boss, dt) {
  const pending = [];
  const player = state.player;
  boss.busy = false;
  boss.hazards = boss.hazards.filter(h => {
    h.time += dt;
    if (h.shape === 'dash' || h.jump || h.spin) boss.busy = true;
    if (h.time < 0) return true;
    if (state.floor === 1 && h.shape === 'disk') keeperCue(boss, 'slam');
    const active = Math.min(dt, h.time);
    if (h.shape === 'fanShot') {
      volley(state, boss, h.angle, boss.phase === 3 ? 7 : 5, 0.24, 175, h.power);
      return false;
    }
    if (h.shape === 'shot') {
      volley(state, boss, h.angle, 1, 0, 280, h.power);
      return false;
    }
    if (h.jump) {
      if (state.floor === 4) furnaceImpact(boss);
      boss.x = h.x;
      boss.y = h.y;
      if (h.repeat) pending.push({ ...h, x: player.x, y: player.y, time: -h.delay, repeat: h.repeat - 1 });
    }
    let hit;
    if (h.shape === 'dash') {
      const travel = h.length * Math.min(1, h.time / h.duration);
      boss.x = h.x + travel * Math.cos(h.angle);
      boss.y = h.y + travel * Math.sin(h.angle);
      hit = distance(boss, player) <= h.radius + player.r;
    } else if (h.shape === 'line') {
      h.x += (h.velocity ?? 0) * active;
      h.angle += (h.spin ?? 0) * active;
      const dx = player.x - h.x, dy = player.y - h.y;
      const along = dx * Math.cos(h.angle) + dy * Math.sin(h.angle);
      hit = along >= (h.centered ? -h.length : 0) - player.r && along <= h.length + player.r &&
        Math.abs(dx * Math.sin(h.angle) - dy * Math.cos(h.angle)) <= h.radius + player.r;
    } else {
      if (h.shape === 'wave') h.radius = 18 + h.time * 245;
      const gap = distance(player, h);
      hit = h.shape === 'wave' ? Math.abs(gap - h.radius) <= player.r + 6 : gap <= player.r + h.radius;
    }
    if (hit) state.bossIncoming = Math.max(state.bossIncoming ?? 0, boss.attack * h.power);
    if (!h.duration) state.rings.push({ x: h.x, y: h.y, radius: h.radius, color: '255, 79, 83', age: 0 });
    return h.time < h.duration;
  });
  boss.hazards.push(...pending);
}

export function bossActions(state, boss, delta) {
  boss.age += delta;
  const ratio = boss.hp / boss.maxHp;
  const phase = ratio <= 0.25 ? 3 : ratio <= 0.6 ? 2 : 1;
  if (phase > boss.phase) {
    boss.sequence = 2;
    boss.skillIn = Math.min(0.8, boss.skillIn);
  }
  boss.phase = phase;
  boss.rage = boss.age >= 120 ? 3 : boss.age >= 90 ? 2 : boss.age >= 60 ? 1 : 0;
  const tempo = (1 + 0.15 * (phase - 1)) * [1, 1.1, 1.2, 1.35][boss.rage];
  const floor = state.floor - 1;
  boss.attack = campaign.bossAttack[floor] * 1.015 ** state.danger * (boss.rage === 3 ? 1.15 : 1);
  boss.speed = campaign.bossSpeed[floor] * state.difficulty.speed * (1 + Math.min(0.25, state.danger * 0.005))
    * [1, 1, 1.1, 1.2][boss.rage];
  updateHazards(state, boss, delta);
  if (boss.zeroCore) return zeroCoreActions(state, boss, delta);
  const angle = Math.atan2(state.player.y - boss.y, state.player.x - boss.x);
  boss.fireIn -= delta * tempo;
  if (boss.fireIn <= 0) {
    const count = 7 + phase * 2;
    if (!floor) volley(state, boss, angle, 3 + phase * 2, 0.24, 185, 0.35);
    else {
      volley(state, boss, angle, count, Math.PI * 2 / count, 175, 0.35);
      if (floor === 1) volley(state, boss, angle, 1, 0, 280, 0.45);
    }
    boss.fireIn = 2.8;
  }
  boss.skillIn -= delta * tempo;
  if (boss.skillIn > 0 || boss.busy) return;
  const pool = patterns[floor];
  const skill = pool[boss.sequence++ % (phase === 1 ? 2 : pool.length)];
  castPattern(state, boss, skill, angle);
  if (floor === 5 && phase === 3 && skill !== 'wave') castPattern(state, boss, 'wave', angle);
  if (floor === 5 && phase >= 2) castPattern(state, boss, phase === 3 ? 'cross' : 'fan', angle);
  boss.skillIn = 3.8;
}

// 每轮三次明确预警的攻击，全部消退后给出固定弱点窗口。
function zeroCoreActions(state, boss, delta) {
  boss.busy = true;
  if (boss.weakUntil > boss.age) return;
  if (boss.weakUntil) {
    boss.weakUntil = 0;
    boss.coreAttacks = 0;
    boss.skillIn = 1;
  }
  if ((boss.coreAttacks ?? 0) >= zeroRules.attacksPerCycle) {
    if (boss.hazards.length) return;
    boss.weakUntil = boss.age + zeroRules.weakSeconds;
    state.hostile = state.hostile.filter(shot => !shot.boss);
    state.notice = '核心外壳展开 · 4 秒弱点 · 承伤 +30%';
    state.noticeTime = 2;
    return;
  }
  boss.skillIn -= delta;
  if (boss.skillIn > 0 || boss.hazards.length) return;
  const pool = boss.phase === 1 ? ['coreFan', 'snipe', 'slam']
    : boss.phase === 2 ? ['coreFan', 'snipe', 'bomb'] : ['coreFan', 'cross', 'slam'];
  const skill = pool[(boss.coreAttacks ?? 0) % pool.length];
  const angle = Math.atan2(state.player.y - boss.y, state.player.x - boss.x);
  castPattern(state, boss, skill, angle);
  // 低血量增加组合，但保留所有预警，不缩短弱点时长。
  if (boss.phase === 3 && skill === 'cross') castPattern(state, boss, 'slam', angle);
  boss.coreAttacks = (boss.coreAttacks ?? 0) + 1;
  boss.skillIn = zeroRules.attackInterval;
}

export function drawBossHazards(ctx, boss) {
  if (!boss || boss.hp <= 0) return;
  for (const h of boss.hazards) {
    if (h.shape === 'shot') continue;
    ctx.save();
    ctx.translate(h.x, h.y);
    const warning = h.time < 0;
    ctx.strokeStyle = warning ? '#ffbf65' : '#ff506c';
    ctx.fillStyle = warning ? '#ff94401c' : '#ff385a50';
    ctx.lineWidth = 2;
    if (warning) ctx.setLineDash([9, 5]);
    ctx.beginPath();
    if (h.shape === 'fanShot') {
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, h.radius, h.angle - 0.8, h.angle + 0.8);
      ctx.closePath();
      ctx.fill();
    } else if (h.length) {
      ctx.rotate(h.angle);
      ctx.rect(h.centered ? -h.length : 0, -h.radius, h.length * (h.centered ? 2 : 1), h.radius * 2);
      ctx.fill();
    } else {
      ctx.arc(0, 0, h.radius, 0, 2 * Math.PI);
      if (h.shape === 'disk') ctx.fill();
      else ctx.lineWidth = warning ? 3 : 12;
    }
    ctx.stroke();
    ctx.restore();
  }
}
