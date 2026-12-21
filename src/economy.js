import { campaign } from './data/balance.js';
import { relics } from './data/progression.js';

const relicKeys = Object.keys(relics);

export function changeRelic(state, key, amount = 1) {
  const count = (state.relics.get(key) ?? 0) + amount;
  if (count < 0) return;
  if (count) state.relics.set(key, count);
  else state.relics.delete(key);
  state.relicCount += amount;
  for (const [stat, value] of Object.entries(relics[key].effects ?? {})) {
    state.effects[stat] = Math.round(((state.effects[stat] ?? 0) + value * amount) * 1e6) / 1e6;
  }
}

export function recyclePrice(state) {
  return campaign.recycleBase + state.recycled * campaign.recycleStep;
}

export function recycle(state, key) {
  const price = recyclePrice(state);
  if (state.phase !== 'rest' || !state.relics.has(key) || state.gold < price) return;
  state.gold -= price;
  changeRelic(state, key, -1);
  state.shards[relics[key].tier] += campaign.shardYield;
  state.recycled++;
}

// 所有遗物来源共用品质曲线，商店抽走商品后跳过已售空的品质。
export function drawRelic(state, pool = relicKeys) {
  const weights = campaign.relicWeights[state.floor - 1];
  const tiers = Object.entries(weights).filter(([tier]) => pool.some(key => relics[key].tier === tier));
  const weighted = tiers.map(([tier, weight]) => {
    const lucky = tier === 'epic' || tier === 'legendary';
    return [tier, weight * (lucky ? 1 + (state.effects.luck ?? 0) : 1)];
  });
  let roll = Math.random() * weighted.reduce((sum, [, weight]) => sum + weight, 0);
  const [tier] = weighted.find(([, weight]) => (roll -= weight) < 0) ?? weighted.at(-1);
  const options = pool.filter(key => relics[key].tier === tier);
  return options[Math.floor(Math.random() * options.length)];
}

// 每个商品位独立记录购买次数，购入过的商品不会被刷新替换。
export function stockShop(state, x, y) {
  const pool = [...relicKeys];
  const group = {};
  for (const [dx, dy] of [[0, -55], [-112, 45], [112, 45]]) {
    const key = drawRelic(state, pool);
    pool.splice(pool.indexOf(key), 1);
    state.objects.push({
      kind: 'shop', key, group, x: x + dx, y: y + dy, bought: 0,
      price: state.phase === 'rest' ? 0 : campaign.shopPrice
    });
  }
}

export function remainingStock(item) {
  return campaign.purchaseLimits[relics[item.key].tier] - item.bought;
}

export function refreshShop(state) {
  if (state.phase !== 'rest' || state.gold < campaign.refreshPrice) return;
  const items = state.objects.filter(obj => obj.kind === 'shop');
  const slots = items.filter(item => !item.bought);
  if (!slots.length) return;
  // 排除整排旧商品，保证未锁定位置实际换货，且同一批不重复。
  const pool = relicKeys.filter(key => !items.some(item => item.key === key));
  if (pool.length < slots.length) return;
  state.gold -= campaign.refreshPrice;
  for (const slot of slots) {
    slot.key = drawRelic(state, pool);
    pool.splice(pool.indexOf(slot.key), 1);
  }
  state.notice = `已刷新 ${slots.length} 件商品`;
  state.noticeTime = 1.5;
}

export function purchase(state, item) {
  if (state.phase !== 'rest' || item.kind !== 'shop' || !state.objects.includes(item) || remainingStock(item) <= 0) return;
  const tier = relics[item.key].tier;
  const cost = campaign.shardCost[tier];
  if (state.shards[tier] < cost) return;
  state.shards[tier] -= cost;
  item.bought++;
  changeRelic(state, item.key);
}
