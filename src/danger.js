import { campaign } from './data/balance.js';

export const dangerNames = ['平稳', '精英增援', '远程散射', '强化精英', '双精英', '狂潮'];

// 每周目以同一战斗时钟推进。越过前五个节点后，数值成长仍会继续。
export function dangerLevel(seconds) {
  return Math.floor((seconds + 1e-8) / campaign.dangerStep);
}

export function advanceDanger(state) {
  const level = dangerLevel(state.cycleTime);
  if (level > state.danger && [1, 3, 4].includes(level)) state.eliteIn = 0;
  state.danger = level;
}

// 进图时锁价，不让玩家走到宝箱跟前时突然涨价。
export function stagePrice(state, base) {
  return Math.round(base * (1 + campaign.priceGrowth * state.entryDanger));
}
