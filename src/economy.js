import { stagePrice } from './danger.js';
import { campaign } from './data/balance.js';
import { relics } from './data/progression.js';
import { shooterRelicKeys } from './data/shooter.js';

const relicKeys = Object.keys(relics);

export function relicPool(characterId, held) {
  return relicKeys.filter(key => {
    const { tier, requires } = relics[key];
    if (tier === 'common') return true;
    if (characterId === 'scout') return shooterRelicKeys.includes(key);
    if (key === 'quickMagazine') return false;
    return !held || !requires || held.has(requires);
  });
}

export function availableRelics(state) {
  return relicPool(state.characterId, state.relics);
}

export function changeRelic(state, key, amount = 1, source = '获得遗物') {
  const count = (state.relics.get(key) ?? 0) + amount;
  if (count < 0) return;
  if (count) state.relics.set(key, count);
  else state.relics.delete(key);
  state.relicCount += amount;
  if (key === 'grenade' && !count) state.grenadeHits = 0;
  for (const [stat, value] of Object.entries(relics[key].effects ?? {})) {
    if (stat === 'maxHealth') {
      const player = state.player;
      const change = Math.max(1, player.maxHp + value * amount) - player.maxHp;
      player.maxHp += change;
      if (player.hp > 0) player.hp = Math.max(1, Math.min(player.maxHp, player.hp + change));
      continue;
    }
    state.effects[stat] = Math.round(((state.effects[stat] ?? 0) + value * amount) * 1e6) / 1e6;
  }
  if (amount > 0) {
    state.relicHistory.unshift({ key, amount, source });
    state.relicHistory.length = Math.min(state.relicHistory.length, 6);
    state.relicSequence++;
    state.relicToastUntil = state.elapsed + 5;
  }
}

// 所有遗物来源共用品质曲线，商店抽走商品后跳过已售空的品质。
export function drawRelic(state, pool = availableRelics(state), { enemyDrop = false } = {}) {
  const weights = campaign.relicWeights[state.floor - 1];
  const tiers = Object.entries(weights).filter(([tier]) => pool.some(key => relics[key].tier === tier));
  const weighted = tiers.map(([tier, weight]) => {
    const lucky = tier === 'epic' || tier === 'legendary';
    return [tier, weight * (lucky ? 1 + (state.effects.luck ?? 0) : 1)];
  });
  let roll = Math.random() * weighted.reduce((sum, [, weight]) => sum + weight, 0);
  const [tier] = weighted.find(([, weight]) => (roll -= weight) < 0) ?? weighted.at(-1);
  const options = pool.filter(key => relics[key].tier === tier);
  const key = options[Math.floor(Math.random() * options.length)];
  const padding = relics.padding;
  if (enemyDrop && key === 'padding' && options.length > 1 &&
      (state.relics.get(key) ?? 0) >= padding.fullStrengthCopies && Math.random() >= padding.extraDropRate) {
    const alternatives = options.filter(option => option !== key);
    return alternatives[Math.floor(Math.random() * alternatives.length)];
  }
  return key;
}

// 同组共用标识，地图购买一件后仅清空这一组。
export function stockShop(state, x, y) {
  const pool = availableRelics(state);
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
  const pool = availableRelics(state).filter(key => !excluded.includes(key));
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
  changeRelic(state, item.key, 1, '星核商店');
  return true;
}

// 只在整局结束时兑换，跨层、跨周目均保留余额。
export function settleCores(state, progress) {
  const reward = state.cores;
  state.cores = 0;
  progress.points += reward;
  return reward;
}

export function mapPrice(state, kind, count = state.purchases[kind]) {
  const base = stagePrice(state, kind === 'chest' ? campaign.chestPrice : campaign.shopPrice);
  return base + Math.min(count * campaign.market.priceStep[kind], Math.floor(base * campaign.market.priceCap));
}

export function raiseMapPrices(state, kind) {
  state.purchases[kind]++;
  const price = mapPrice(state, kind);
  for (const item of state.objects) {
    if (item.kind === kind) item.price = price;
  }
}

// 按实际成交阶梯估算补给线，各类购买点都取至少八成。商店以整组三选一计数。
export function supplyBudget(state) {
  const { columns, rows, chests } = campaign.sectors;
  const shops = columns * rows;
  let budget = 0;
  for (const [kind, count] of [['chest', shops * chests], ['shop', shops]]) {
    const target = Math.ceil(count * campaign.market.coverage);
    for (let i = 0; i < target; i++) budget += mapPrice(state, kind, i);
  }
  return budget;
}

// 保留不足一金币或经验的零头，让低收益阶段的击杀逐步入账。
export function creditReward(state, currency, hundredths) {
  const total = state.rewardRemainder[currency] + hundredths;
  const earned = Math.floor(total / 100);
  state.rewardRemainder[currency] = total % 100;
  state[currency] += earned;
  if (currency === 'gold') state.floorGold += earned;
}
