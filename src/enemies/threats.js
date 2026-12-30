import { eliteRole } from './rules.js';
import { encounterAction } from './encounters.js';
import { blocked, resolveCover } from '../world/terrain.js';
import { campaign, earlyMob, earlySkirmish, enemies } from '../core/balance.js';
import { distance } from '../core/math.js';
import { bossActions } from './bosses/boss.js';
import { enemyArmor, dangerHealth } from '../world/danger.js';
import { applyPlayerSlow } from '../combat/stats.js';

export function makeEnemy(state, position, kind, reinforced = false) {
  const elite = kind === 'elite';
  const enhanced = elite && state.danger >= 3;
  const scale = 1 + (state.floor - 1) * 0.35;
  const baseHealth = enhanced ? 32 : elite ? 20 : ['ranged', 'charger', 'bomber'].includes(kind) || reinforced ? 2 : 1;
  const life = baseHealth * scale;
  const bonus = enemies.extraSpeedLimit * state.cycleTime / (state.cycleTime + enemies.speedRampSeconds);
  const hp = Math.max(1, Math.round(life * state.difficulty.health)) * dangerHealth(state.danger);
  const enemy = {
    ...position, kind, role: elite ? eliteRole(state.floor) : ['charger','bomber'].includes(kind) ? kind : null, hp, enhanced, reinforced, maxHp: hp, attack: 1, armor: enemyArmor(kind, state.floor, state.danger, enhanced),
    r: enhanced ? 21 : elite ? 17 : 10,
    speed: (enemies.baseSpeed + Math.random() * enemies.speedVariation + bonus) * state.difficulty.speed * (enhanced ? 1.2 : 1),
    fireIn: 1, hitIn: 0, slowIn: 0
  };
  resolveCover(state.terrain, enemy);
  return enemy;
}

// 用离开驻留区域的距离判定，轻微抖动不会重置。预警开始后落点固定。
export function updateLightning(state, delta) {
  if (state.phase !== 'explore') return;
  const rules = campaign.lightning;
  const { player, stationary, lightning } = state;
  if (lightning) {
    lightning.time -= delta;
    if (lightning.time > 0) return;
    if (distance(lightning, player) <= lightning.radius + player.r) {
      state.incoming = Math.max(state.incoming, rules.damage);
    }
    state.rings.push({ ...lightning, color: '255, 178, 70', age: 0 });
    state.lightning = null;
    state.stationary = { x: player.x, y: player.y, time: 0 };
    return;
  }
  if (distance(stationary, player) > rules.roamRadius) {
    state.stationary = { x: player.x, y: player.y, time: 0 };
    return;
  }
  stationary.time += delta;
  if (stationary.time >= rules.dwell) {
    state.lightning = { x: player.x, y: player.y, radius: rules.radius, time: rules.warning };
  }
}

export function updateTrap(state, delta) {
  if (state.phase !== 'explore') return;
  state.ringIn -= delta;
  if (state.ringIn <= 0) {
    const { x, y } = state.player;
    state.trap = { x, y, radius: 205, time: campaign.ringWarning, gap: Math.random() * Math.PI * 2 };
    state.ringIn = campaign.ringEvery;
  }
  const trap = state.trap;
  if (!trap) return;
  trap.time -= delta;
  if (trap.time > 0) return;
  // 留出一个可走出的缺口，预警线与实际出生点共用角度。
  for (let i = 1; i < 24; i++) {
    const angle = trap.gap + i * Math.PI / 12;
    const point = { x: trap.x + trap.radius * Math.cos(angle), y: trap.y + trap.radius * Math.sin(angle) };
    state.enemies.push(makeEnemy(state, point, 'ring'));
  }
  state.trap = null;
}

function fire(state, source, angle, baseSpeed, damage) {
  const speed = baseSpeed * enemies.projectileSpeedRate;
  state.hostile.push({
    x: source.x, y: source.y, vx: speed * Math.cos(angle), vy: speed * Math.sin(angle),
    damage: damage * (source.attack ?? 1), life: 4
  });
}

export function enemyActions(state, enemy, delta, target = state.player) {
  const boss = enemy.kind === 'boss';
  const elite = enemy.kind === 'elite';
  if (encounterAction(state, enemy, delta, target)) return;
  if (!boss && !elite && enemy.kind !== 'ranged') return;
  if (boss) return bossActions(state, enemy, delta);
  const angle = Math.atan2(target.y - enemy.y, target.x - enemy.x);
  enemy.fireIn -= delta;
  if (enemy.frozen > 0) {
    enemy.windup = null;
    return;
  }
  let shotAngle = angle;
  if (enemy.windup) {
    enemy.windup.time -= delta;
    if (enemy.windup.time > 0) return;
    shotAngle = enemy.windup.angle;
    enemy.windup = null;
  } else {
    if (enemy.fireIn > 0 || distance(target, enemy) > 345) return;
    if (enemy.kind === 'ranged' && earlyMob(state, enemy)) {
      enemy.windup = { angle, time: earlySkirmish.rangedWarning };
      return;
    }
  }
  const volley = enemies.eliteVolley;
  enemy.fireIn = elite ? volley.interval : 2.8;
  const count = elite ? (enemy.enhanced ? volley.enhancedCount : volley.count) : (state.danger >= 2 ? 3 : 1);
  const angleStep = elite ? volley.angleStep : 0.24;
  for (let i = 0; i < count; i++) {
    const offset = (i - (count - 1) / 2) * angleStep;
    fire(state, enemy, shotAngle + offset, 155, elite ? 14 : 9);
  }
}

export function updateHostile(state, delta) {
  state.hostile = state.hostile.filter(shot => {
    if (blocked(state.terrain, shot, shot.vx * delta, shot.vy * delta)) return false;
    shot.x += shot.vx * delta;
    shot.y += shot.vy * delta;
    shot.life -= delta;
    if (distance(state.player, shot) > state.player.r + 5) return shot.life > 0;
    if (shot.boss) state.bossIncoming = Math.max(state.bossIncoming ?? 0, shot.damage);
    else state.incoming = Math.max(state.incoming, shot.damage);
    if (shot.slow) applyPlayerSlow(state, shot.slow.amount, shot.slow.duration);
    return false;
  });
}
