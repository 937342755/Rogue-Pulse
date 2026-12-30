import { campaign, difficulties } from '../core/balance.js';

// 旧战局中的难度对象可能没有新增字段，按原难度名称补齐倍率。
export function coreDifficultyRate(state) {
  return state.difficulty.coreRate
    ?? Object.values(difficulties).find(d => d.name === state.difficulty.name)?.coreRate
    ?? 1;
}

export function expectedCores(state, kind) {
  const base = campaign.cores[kind][state.floor - 1];
  const dangerBonus = 1 + Math.max(0, state.danger) * campaign.cores.dangerStep;
  return base * dangerBonus * coreDifficultyRate(state);
}

export function rollCoreReward(state, kind) {
  if (kind === 'elite' && Math.random() >= campaign.cores.eliteChance) return 0;
  const value = expectedCores(state, kind);
  const count = Math.floor(value);
  const fraction = value - count;
  return count + (fraction > 1e-9 && Math.random() < fraction ? 1 : 0);
}

export function coreRefreshCost(state, completedRefreshes = 0) {
  return Math.max(1, state.floor) + Math.floor(completedRefreshes / campaign.cores.refreshEvery);
}
