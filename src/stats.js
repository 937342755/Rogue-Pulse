import { relics } from './data/progression.js';

export function resistanceMultiplier(points) {
  return 100 / (100 + Math.max(0, points));
}

export function playerArmor(state) {
  const padding = relics.padding;
  const count = state.relics.get('padding') ?? 0;
  return (state.effects.armor ?? 0) + padding.armor * Math.min(count, padding.fullStrengthCopies)
    + padding.extraArmor * Math.max(0, count - padding.fullStrengthCopies);
}

export function healingMultiplier(state) {
  return Math.max(0, 1 + (state.effects.healing ?? 0));
}

export function restoreHealth(state, amount) {
  const { player } = state;
  if (player.hp > 0) player.hp = Math.min(player.maxHp, player.hp + amount * healingMultiplier(state));
}

export function grantShield(state, amount) {
  state.player.shield += amount * healingMultiplier(state);
}

export function damagePlayer(state, damage) {
  const { player } = state;
  const absorbed = Math.min(player.shield, damage);
  player.shield -= absorbed;
  const hit = damage - absorbed;
  if (hit >= player.hp && player.hp > player.maxHp * 0.9 && state.elapsed >= (player.protectedUntil ?? 0)) {
    player.hp = 1;
    player.protectedUntil = state.elapsed + 60;
    state.notice = '致命保护触发 · 保留 1 点生命';
    state.noticeTime = 2;
  } else player.hp = Math.max(0, player.hp - hit);
}

export function playerSpeed(state) {
  const slow = state.player.slowIn > 0 ? state.player.slowAmount : 0;
  const resistance = Math.min(1, Math.max(0, state.effects.slowResistance ?? 0));
  return state.character.speed * (1 + state.effects.speed + (state.effects.bootSpeed ?? 0))
    * (1 - slow * (1 - resistance));
}

export function applyPlayerSlow(state, amount, duration) {
  const { player } = state;
  if (player.invulnerable || (player.slowIn > 0 && player.slowAmount > amount)) return;
  player.slowAmount = Math.min(1, Math.max(0, amount));
  player.slowIn = duration;
}

export function skillHaste(state, key) {
  const training = key ? (state.skillLevels[key] - 1) * 15 : 0;
  return Math.max(0, (state.effects.skillHaste ?? 0) + (state.effects.cooling ?? 0) * 100 + training);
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
  return resistanceMultiplier((enemy.armor ?? 0) - Math.max(0, state.effects.armorPenetration ?? 0));
}
