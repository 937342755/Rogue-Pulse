import { stagePrice } from './danger.js';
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

// 同组共用标识，地图购买一件后仅清空这一组。
export function stockShop(state, x, y) {
  const pool = [...relicKeys];
  const group = {};
  for (const [dx, dy] of [[0, -55], [-112, 45], [112, 45]]) {
    const key = drawRelic(state, pool);
    pool.splice(pool.indexOf(key), 1);
    state.objects.push({
      kind: 'shop', key, group, x: x + dx, y: y + dy,
      price: stagePrice(state, campaign.shopPrice)
    });
  }
}

export function remainingStock(item) {
  return campaign.purchaseLimits[relics[item.key].tier] - item.bought;
}

// 星核商店只刷新未购买的位置，避免同一批货重复出现。
function coreProducts(state, count, excluded = []) {
  const pool = relicKeys.filter(key => !excluded.includes(key));
  if (pool.length < count) return [];
  return Array.from({ length: count }, () => {
    const key = drawRelic(state, pool);
    pool.splice(pool.indexOf(key), 1);
    return { key, tier: relics[key].tier, cost: campaign.cores.price, sold: false };
  });
}

export function coreStock(state) {
  return coreProducts(state, campaign.cores.slots);
}

export function refreshShop(state) {
  if (state.phase !== 'rest' || state.cores < state.refreshCost) return false;
  const slots = state.coreStock.filter(item => !item.sold);
  if (!slots.length) return false;
  const fresh = coreProducts(state, slots.length, state.coreStock.map(item => item.key));
  if (!fresh.length) return false;
  state.cores -= state.refreshCost;
  state.refreshCost *= 2;
  state.coreStock = state.coreStock.map(item => item.sold ? item : fresh.shift());
  return true;
}

export function convertGold(state) {
  const xp = Math.floor(state.gold / campaign.goldPerXp);
  state.gold = 0;
  state.xp += xp;
  return xp;
}

export function buyWithCores(state, item) {
  if (state.phase !== 'rest' || !state.coreStock.includes(item) || item.sold || state.cores < item.cost) return false;
  state.cores -= item.cost;
  item.sold = true;
  changeRelic(state, item.key);
  return true;
}

// 只在整局结束时兑换，跨层、跨周目均保留余额。
export function settleCores(state, progress) {
  const reward = state.cores;
  state.cores = 0;
  progress.points += reward;
  return reward;
}
