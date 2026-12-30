import { abyssBonus } from '../items/specialItems.js';
import { manualSkillRange, manualTarget } from '../ui/aim.js';
import { distance, extraTriggers } from '../core/math.js';
import { hit } from './effects.js';
import { combatBalance } from '../core/balance.js';
import { hatRadius, useShooterSkill } from '../characters/scout/shooter.js';
import { grantShield, resistanceMultiplier, restoreHealth, skillHaste } from './stats.js';

export function droneCount(state) {
  return (state.effects.drones ?? 0) + state.summons.reduce((count, squad) => count + squad.count, 0);
}

export function shorten(state, key, seconds) {
  state.cooldowns[key] = Math.max(0, state.cooldowns[key] - seconds);
}

function nearest(state) {
  let closest;
  let range = 720;
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    const gap = distance(enemy, state.player);
    if (gap < range) {
      range = gap;
      closest = enemy;
    }
  }
  return closest;
}

function reach(skill, fx) {
  return skill.radius * (1 + (fx.skillArea ?? 0) + (fx.area ?? 0));
}

export function cooldown(state, key) {
  return state.kit[key].cd * resistanceMultiplier(skillHaste(state, key))
    * (1 + abyssBonus(state, 'hungryEngine', 'cooldown'));
}

// 预览和释放共用同一落点。左键只接管指向型攻击，自身技能仍以玩家为中心。
export function skillPlan(state, key) {
  const skill = state.kit[key];
  const player = state.player;
  if (state.shooter) return { x: player.x, y: player.y, radius: key === 'e' ? hatRadius(state) : 0, valid: true };
  const radius = reach(skill, state.effects);
  const offset = state.touchPreview ? state.touchSkillAim : state.aim;
  const manual = manualTarget(state, offset);
  const target = manual ?? nearest(state);
  const gap = target ? distance(player, target) : 0;
  const angle = target ? Math.atan2(target.y - player.y, target.x - player.x) : 0;
  const valid = !(skill.target || skill.line) || !!target && (!skill.line || !!manual || gap <= radius);
  let origin = player;
  if (skill.target && manual) {
    const scale = Math.min(1, manualSkillRange / gap);
    origin = { x: player.x + offset.x * scale, y: player.y + offset.y * scale };
  } else if (skill.target && target) origin = target;
  return { x: origin.x, y: origin.y, angle, radius, valid, manual: !!manual,
    width: (skill.line ?? 0) * (1 + (state.effects.wide ?? 0)) };
}

export function cast(state, key) {
  const skill = state.kit?.[key];
  if (!skill || state.cooldowns[key] > 0 || !['boss', 'explore', 'cleared'].includes(state.phase)) return false;
  if (state.shooter) {
    state.cooldowns[key] = cooldown(state, key);
    useShooterSkill(state, key);
    return true;
  }
  const plan = skillPlan(state, key);
  if (!plan.valid) {
    state.notice = '附近没有目标';
    state.noticeTime = 1;
    return false;
  }
  const fx = state.effects;
  const repeats = key === 'e' ? (fx.doubleE ?? 0) + extraTriggers(fx.echoE) : 0;
  const remaining = (skill.waves ?? 1) * (1 + repeats);
  const wave = { ...plan, skill, key, remaining, timer: 0 };
  state.cooldowns[key] = fx.refund && Math.random() < fx.refund ? 0 : cooldown(state, key);
  if (skill.summon) {
    // 同一个技能重复施放刷新编队，E 与 R 的编队可以同时存在。
    state.summons = state.summons.filter(squad => squad.key !== key);
    state.summons.push({ ...skill.summon, key });
    state.droneIn = 0;
  }
  if (key === 'e') shorten(state, 'r', fx.linkR ?? 0);
  if (fx.afterCast) state.overdrive = 4;
  if (skill.invulnerable) state.player.invulnerable = Math.max(state.player.invulnerable, skill.invulnerable);
  if (skill.shield) grantShield(state, skill.shield);
  strike(state, wave);
  if (wave.remaining) state.waves.push(wave);
  return true;
}

// 地面轰炸锁定坐标，追踪与自身范围技能在每次脉冲时重新定位。
function strike(state, wave) {
  const { skill, angle, radius, width } = wave;
  // 记录实际命中的波次，兼容追加施放和多段大招。
  if (state.meiyan) {
    state.meiyan.castAt = state.meiyan.time;
    state.meiyan.skill = wave.key;
  }
  const fx = state.effects;
  const origin = skill.track && !wave.manual ? nearest(state) ?? wave : skill.target ? wave : state.player;
  const bonus = skill.roll ? fx.loaded ? skill.roll : Math.floor(Math.random() * (skill.roll + 1)) : 0;
  const training = 1 + (state.skillLevels[wave.key] - 1) * 0.3;
  const damage = (skill.damage + bonus) * training
    * (1 + (fx.skillPower ?? 0) + (fx.attack ?? 0) * (skill.attackScaling ?? 1))
    * (state.surge > 0 ? combatBalance.surge.damage : 1);
  let hits = 0;
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0 || distance(origin, enemy) > radius + enemy.r) continue;
    if (skill.line) {
      const dx = enemy.x - origin.x;
      const dy = enemy.y - origin.y;
      if (dx * Math.cos(angle) + dy * Math.sin(angle) < 0 ||
          Math.abs(dx * Math.sin(angle) - dy * Math.cos(angle)) > width / 2 + enemy.r) continue;
    }
    const bonusDamage = enemy.frozen > 0 || enemy.slowIn > 0 ? fx.frozenPower ?? 0 : 0;
    hit(state, enemy, damage * (1 + bonusDamage));
    if (skill.freeze) enemy.frozen = Math.max(enemy.frozen ?? 0, skill.freeze + (fx.longFreeze ?? 0));
    if (skill.ignite) enemy.burning = Math.max(enemy.burning ?? 0, 3);
    hits++;
  }
  if (skill.clear) state.hostile = state.hostile.filter(shot => distance(origin, shot) > radius);
  if (skill.heal) restoreHealth(state, Math.min(hits, skill.heal));
  state.rings.push({ x: origin.x, y: origin.y, radius, age: 0, angle, width,
    color: skill === state.kit.r ? '255, 202, 89' : '102, 227, 255' });
  wave.remaining--;
  wave.timer += skill.delay ?? 0.22;
}

export function updateSkills(state, delta) {
  shorten(state, 'e', delta);
  shorten(state, 'r', delta);
  state.summons = state.summons.filter(squad => (squad.seconds -= delta) > 0);
  state.overdrive = Math.max(0, state.overdrive - delta);
  state.waves = state.waves.filter(wave => {
    wave.timer -= delta;
    while (wave.remaining && wave.timer <= 0) strike(state, wave);
    return wave.remaining > 0;
  });
}
