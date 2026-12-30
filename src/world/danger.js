import { campaign } from '../core/balance.js';

export const dangerNames = ['平稳', '精英增援', '远程散射', '强化精英', '双精英', '狂潮'];

export function dangerInterval(level, bossDefeated = false) {
  const rules = campaign.danger;
  if (bossDefeated) return rules.baseInterval;
  return rules.intervals.find(([threshold]) => level >= threshold)?.[1] ?? rules.baseInterval;
}

export function bossHealthRate(level) { return 1.02 ** level; }
export function dangerArmor(level) { return Math.min(60, level); }

// 出生、危险升级和存档恢复共用同一公式，避免场上旧怪和新怪数值分叉。
export function enemyArmor(kind, floor, danger, enhanced = false) {
  const base = kind === 'boss' ? campaign.bossArmor[floor - 1]
    : kind === 'elite' && enhanced ? 20 : 0;
  return base + dangerArmor(danger);
}

export function syncEnemyArmor(state) {
  for (const enemy of new Set([...(state.enemies ?? []), state.boss].filter(Boolean))) {
    enemy.armor = enemyArmor(enemy.kind, state.floor, state.danger, enemy.enhanced ?? (enemy.kind === 'elite' && state.danger >= 3));
  }
}

export function dangerHealth(level) {
  return (1 + campaign.danger.healthPerLevel) ** level;
}

export function dangerDamage(level) {
  return (1 + campaign.danger.damagePerLevel) ** level;
}

export function dangerSpeed(level) {
  const rules = campaign.danger;
  return 1 + Math.min(rules.maxSpeedBonus, level * rules.speedPerLevel);
}

// 每层独立计时。跨档时按比例增加场上敌人的生命，保留玩家已经打掉的血量比例。
export function advanceDanger(state, delta) {
  state.dangerTime += delta;
  const previous = state.danger;
  let interval = dangerInterval(state.localDanger, state.bossDefeated);
  while (state.dangerTime + 1e-8 >= interval) {
    state.dangerTime = Math.max(0, state.dangerTime - interval);
    state.danger++;
    state.localDanger++;
    if ([1, 3, 4].includes(state.danger)) state.eliteIn = 0;
    interval = dangerInterval(state.localDanger, state.bossDefeated);
  }
  if (previous === state.danger) return;

  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    const boss = enemy.kind === 'boss';
    const rate = boss ? bossHealthRate : dangerHealth;
    const growth = rate(state.danger) / rate(previous);
    enemy.armor = enemyArmor(enemy.kind, state.floor, state.danger, enemy.enhanced);
    enemy.hp *= growth;
    enemy.maxHp *= growth;
  }
}

// 进图时锁价，不让玩家走到宝箱跟前时突然涨价。
export function stagePrice(state, base) {
  return Math.round(base * (1 + campaign.priceGrowth * (state.floor - 1)));
}
