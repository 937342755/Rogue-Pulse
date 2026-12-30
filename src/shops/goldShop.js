import { campaign, world } from '../core/balance.js';
import { rarities, relics } from '../items/definitions.js';
import { availableRelics, changeRelic, drawRelic } from './economy.js';
import { stagePrice } from '../world/danger.js';
import { coreRefreshCost } from './starEconomy.js';

function product(state, previousKey) {
  const pool = availableRelics(state).filter(key => key !== previousKey);
  const key = drawRelic(state, pool, { source: 'goldShop', useLuck: false });
  return { key, price: stagePrice(state, campaign.shopPrice), sold: false };
}

export function createGoldShop(state) {
  const stock = Array.from({ length: campaign.goldShop.slots }, () => product(state));
  for (const item of stock) assignQuota(item);
  return {
    stock,
    refreshes: 0
  };
}

function assignQuota(item) {
  const { minPurchases, maxPurchases } = campaign.goldShop;
  item.limit = minPurchases + Math.floor(Math.random() * (maxPurchases - minPurchases + 1));
  item.remaining = item.limit - (item.sold ? 1 : 0);
}

// 旧休息区存档补上入口和库存。已有商店保持原货和剩余次数。
export function ensureGoldShop(state) {
  if (state.phase !== 'rest') return false;
  let changed = false;
  if (!state.goldShop) {
    state.goldShop = createGoldShop(state);
    changed = true;
  }
  // 旧版只保存总次数，按各槽已售状态扣除已知的一次购买，迁移后立即持久化。
  for (const item of state.goldShop.stock) {
    if (!Number.isInteger(item.remaining)) {
      assignQuota(item);
      changed = true;
    }
    if (item.sold !== (item.remaining === 0)) {
      item.sold = item.remaining === 0;
      changed = true;
    }
  }
  if ('purchasesLeft' in state.goldShop) {
    delete state.goldShop.purchasesLeft;
    changed = true;
  }
  if (!state.objects.some(item => item.kind === 'goldShop')) {
    state.objects.push({ kind: 'goldShop', x: world.width / 2 - 225, y: world.height / 2 - 95 });
    changed = true;
  }
  return changed;
}

export function buyGoldProduct(state, item) {
  const shop = state.goldShop;
  if (state.phase !== 'rest' || !shop?.stock.includes(item) || item.remaining <= 0 || state.gold < item.price) return false;
  state.gold -= item.price;
  item.remaining--;
  item.sold = item.remaining === 0;
  changeRelic(state, item.key, 1, '休息区金币商店');
  return true;
}

export function refreshGoldShop(state) {
  const shop = state.goldShop;
  const cost = coreRefreshCost(state,shop?.refreshes ?? 0);
  if (state.phase !== 'rest' || !shop || !shop.stock.some(item => item.remaining > 0)
      || state.cores < cost) return false;
  // 商品对象可更换，槽位次数始终保留。耗尽槽位保留原商品和禁用状态。
  const next = shop.stock.map(item => item.remaining <= 0 ? item
    : { ...product(state, item.key), limit: item.limit, remaining: item.remaining });
  state.cores -= cost;
  shop.stock = next;
  shop.refreshes++;
  return true;
}

export function showGoldShop(state, panel, resume, selected) {
  ensureGoldShop(state);
  const shop = state.goldShop;
  const cost = coreRefreshCost(state,shop.refreshes);
  const options = shop.stock.map(item => ({
    preferred: item === selected, icon: item.key, label: relics[item.key].name, tier: rarities[relics[item.key].tier],
    detail: relics[item.key].detail,
    quota: '可购 ' + item.remaining + ' / ' + item.limit,
    price: item.remaining <= 0 ? '次数耗尽' : item.price + ' 金币' + (state.gold < item.price ? ' · 不足' : ''),
    disabled: item.remaining <= 0 || state.gold < item.price,
    select: () => { if (buyGoldProduct(state, item)) showGoldShop(state, panel, resume, item); }
  }));
  options.push(
    { label: '刷新商品', detail: cost + ' 星核 · 每两次涨价',
      disabled: state.cores < cost || !shop.stock.some(item => item.remaining > 0),
      select: () => { if (refreshGoldShop(state)) showGoldShop(state, panel, resume); } },
    { label: '离开', select: resume }
  );
  panel('goldShop', '金币商店',
    '同款可连购 · 刷新换货保留次数', options);
}
