import { campaign } from './data/balance.js';

export const dangerNames = ['平稳', '精英增援', '远程散射', '强化精英', '双精英', '狂潮'];

export function dangerInterval(level, bossDefeated = false) {
  const rules = campaign.danger;
  if (bossDefeated || level < rules.accelerateAt) return rules.baseInterval;
  return rules.acceleratedIntervals[level - rules.accelerateAt] ?? rules.acceleratedIntervals.at(-1);
}

export function dangerHealth(level) {
  return 1 + level * campaign.danger.healthPerLevel;
}

export function dangerDamage(level) {
  return 1 + level * campaign.danger.damagePerLevel;
}

export function dangerSpeed(level) {
  const rules = campaign.danger;
  return 1 + Math.min(rules.maxSpeedBonus, level * rules.speedPerLevel);
}

// 每层独立计时。跨档时按比例增加场上敌人的生命，保留玩家已经打掉的血量比例。
export function advanceDanger(state, delta) {
  state.dangerTime += delta;
  const previous = state.danger;
  let interval = dangerInterval(state.danger, state.bossDefeated);
  while (state.dangerTime + 1e-8 >= interval) {
    state.dangerTime = Math.max(0, state.dangerTime - interval);
    state.danger++;
    if ([1, 3, 4].includes(state.danger)) state.eliteIn = 0;
    interval = dangerInterval(state.danger, state.bossDefeated);
  }
  if (previous === state.danger) return;
  const growth = dangerHealth(state.danger) / dangerHealth(previous);
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    enemy.hp *= growth;
    enemy.maxHp *= growth;
  }
}

// 进图时锁价，不让玩家走到宝箱跟前时突然涨价。
export function stagePrice(state, base) {
  return Math.round(base * (1 + campaign.priceGrowth * (state.floor - 1)));
}
