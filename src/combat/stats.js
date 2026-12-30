import { zeroRules } from '../world/zeroRules.js';
import { guardianArmor } from '../enemies/encounters.js';
import { abyssBonus } from '../items/specialItems.js';
import { relics } from '../items/definitions.js';
import { combatBalance } from '../core/balance.js';
import { shooterRules } from '../characters/scout/rules.js';

// 背包与武器使用相同的普攻倍率，包括临时爆发和装填加速。
export function attackPower(state) {
  const fx = state.effects;
  const power = 1 + (fx.attack ?? 0) + (fx.power ?? 0) + state.relicCount * (fx.relicPower ?? 0);
  return power * (1 + abyssBonus(state, 'forbiddenClock', 'basic'))
    * (1 + abyssBonus(state, 'hungryEngine', 'basic')) * (state.surge > 0 ? combatBalance.surge.damage : 1);
}

export function attackSpeed(state) {
  const { effects: fx, player } = state;
  const haste = 1 + (state.elapsed < state.stimulantUntil ? fx.eliteHaste ?? 0 : 0) + (state.overdrive > 0 ? fx.afterCast ?? 0 : 0) + (fx.haste ?? 0) + state.relicCount * (fx.relicHaste ?? 0)
    + (fx.rage ?? 0) * (1 - player.hp / player.maxHp);
  return haste * (1 + abyssBonus(state, 'hungryEngine', 'haste')) * (state.surge > 0 ? combatBalance.surge.haste : 1);
}

export function rifleSpeed(shooter) {
  return shooter?.overdrive ? 1 + shooterRules.overdriveHaste : 1;
}

export function resistanceMultiplier(points) {
  return 100 / (100 + Math.max(0, points));
}

export function playerArmor(state) {
  const padding = relics.padding;
  const count = state.relics.get('padding') ?? 0;
  return (state.effects.armor ?? 0) + padding.armor * count + abyssBonus(state, 'leadStar', 'armor');
}

export function healingMultiplier(state) {
  return Math.max(0, 1 + (state.effects.healing ?? 0)) * (1 + abyssBonus(state, 'lastChalice', 'healing'));
}

export function restoreHealth(state, amount) {
  const { player } = state;
  if (player.hp > 0) player.hp = Math.min(player.maxHp, player.hp + amount * healingMultiplier(state));
}

export function grantShield(state, amount) {
  state.player.shield += amount * healingMultiplier(state);
}

export function canSurviveLethalHit(state) {
  const { player, elapsed } = state;
  return player.hp > player.maxHp * 0.9 && elapsed >= (player.protectedUntil ?? 0);
}

export function damagePlayer(state, damage) {
  const { player } = state;
  if (damage > 0) {
    if (state.effects.stressSpeed) state.stressUntil = state.elapsed + relics.stressBeacon.duration;
    if (state.effects.batteryShield) state.shieldReadyAt = state.elapsed + relics.guardBattery.delay;
  }
  damage *= 1 + abyssBonus(state, 'brokenIdol', 'incoming');
  const absorbed = Math.min(player.shield, damage);
  player.shield -= absorbed;
  player.batteryCharge = Math.max(0, (player.batteryCharge ?? 0) - absorbed);
  const hit = damage - absorbed;
  if (hit >= player.hp && canSurviveLethalHit(state)) {
    player.hp = 1;
    player.protectedUntil = state.elapsed + 60;
    state.notice = '致命保护触发 · 保留 1 点生命';
    state.noticeTime = 2;
  } else player.hp = Math.max(0, player.hp - hit);
}

// 位置减速只在围捕预警圈内生效，不覆盖其他带时长的减速。
export function insideTrap({player, trap, phase}) {
  return phase === 'explore' && !!trap && Math.hypot(player.x-trap.x,player.y-trap.y) <= trap.radius;
}

export function playerSpeed(state) {
  const slow = Math.max(insideTrap(state) ? 0.6 : 0, state.player.slowIn > 0 ? state.player.slowAmount : 0);
  const resistance = Math.min(1, Math.max(0, state.effects.slowResistance ?? 0));
  const stress = state.elapsed < state.stressUntil ? state.effects.stressSpeed ?? 0 : 0;
  return (state.bossDefeated ? 1.5 : 1) * state.character.speed * (1 + stress + state.effects.speed + (state.effects.bootSpeed ?? 0))
    * (1 + abyssBonus(state, 'leadStar', 'speed')) * (1 - slow * (1 - resistance));
}

export function applyPlayerSlow(state, amount, duration) {
  const { player } = state;
  if (player.invulnerable || (player.slowIn > 0 && player.slowAmount > amount)) return;
  player.slowAmount = Math.min(1, Math.max(0, amount));
  player.slowIn = duration;
}

export function skillHaste(state, key) {
  const training = key ? (state.skillLevels[key] - 1) * 15 : 0;
  return Math.max(0, (state.effects.skillHaste ?? 0) + (state.effects.cooling ?? 0) * 100 + training + abyssBonus(state, 'forbiddenClock', 'skillHaste'));
}

export function attackRange(state, base) {
  return base * Math.max(0, 1 + (state.effects.range ?? 0));
}

export function critChance(state) {
  const fx = state.effects;
  return Math.max(0, Math.min(1, (fx.crit ?? 0) + state.relicCount * (fx.relicCrit ?? 0)));
}

export function critMultiplier(state) {
  return Math.max(1, 1.5 + (state.effects.critDamage ?? 0));
}

export function enemyDamageMultiplier(state, enemy) {
  // 命中、范围、反应和持续伤害仅在最终扣血处套用一次全伤。
  const perStep = abyssBonus(state, 'lastChalice', 'damagePerStep');
  const missing = perStep ? Math.floor(10 * (state.player.maxHp - state.player.hp) / state.player.maxHp + 1e-9) : 0;
  const bonus = abyssBonus(state, 'brokenIdol', 'damage') + missing * perStep;
  const weak = enemy.zeroCore && enemy.weakUntil > enemy.age ? zeroRules.weakDamage : 1;
  return weak * (1 + bonus) * resistanceMultiplier((enemy.armor ?? 0) + guardianArmor(state, enemy) - Math.max(0, state.effects.armorPenetration ?? 0));
}
