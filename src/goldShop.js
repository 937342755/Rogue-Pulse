import { campaign, world } from './data/balance.js';
import { rarities, relics } from './data/progression.js';
import { availableRelics, changeRelic, drawRelic } from './economy.js';
import { stagePrice } from './danger.js';
import { coreRefreshCost } from './starEconomy.js';

function product(state) {
  const key = drawRelic(state, availableRelics(state), { source: 'goldShop', useLuck: false });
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

// 旧休息区存档补上入口和库存。已有商店保持原货、已售状态和剩余次数。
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
  if (state.phase !== 'rest' || !shop?.stock.includes(item) || item.sold || item.remaining <= 0 || state.gold < item.price) return false;
  state.gold -= item.price;
  item.remaining--;
  item.sold = true;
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
    : { ...product(state), limit: item.limit, remaining: item.remaining });
  state.cores -= cost;
  shop.stock = next;
  shop.refreshes++;
  return true;
}

export function showGoldShop(state, panel, resume) {
  ensureGoldShop(state);
  const shop = state.goldShop;
  const cost = coreRefreshCost(state,shop.refreshes);
  const options = shop.stock.map(item => ({
    icon: item.key, label: relics[item.key].name, tier: rarities[relics[item.key].tier],
    detail: relics[item.key].detail + '\n剩余购买 ' + item.remaining + ' / ' + item.limit + ' 次\n'
      + (item.remaining <= 0 ? '次数已耗尽' : item.sold ? '已购买 · 刷新后补货' : item.price + ' 金币'),
    disabled: item.sold || item.remaining <= 0 || state.gold < item.price,
    select: () => { if (buyGoldProduct(state, item)) showGoldShop(state, panel, resume); }
  }));
  options.push(
    { label: '刷新商品', detail: cost + ' 星核 · 每刷新2次加价1枚 · 耗尽槽位不刷新',
      disabled: state.cores < cost || !shop.stock.some(item => item.remaining > 0),
      select: () => { if (refreshGoldShop(state)) showGoldShop(state, panel, resume); } },
    { label: '离开', select: resume }
  );
  panel('goldShop', '金币商店',
    `金币 ${state.gold}　·　星核 ${state.cores}\n每槽独立计次 · 购买扣一次 · 刷新保留次数`, options);
}
