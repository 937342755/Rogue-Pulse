import { drawSpecial } from './data/specialItems.js';
import { campaign, world } from './data/balance.js';
import { rarities, specialRarities, relics } from './data/progression.js';
import { availableRelics, changeRelic, remainingStock } from './economy.js';

const targets = ['rare','epic','legendary','scarlet'];
const lowers = ['common','rare','epic','legendary'];
const positions = [-180,-60,60,180];

function exchangeProduct(state, tier) {
  if (tier === 'scarlet') return drawSpecial(tier);
  const pool = availableRelics(state).filter(key => relics[key].tier === tier);
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}

// 四个独立槽位，每槽三次。不刷新，也不在打开或读档时补次数。
export function stockExchange(state, x, y) {
  targets.forEach((tier,index) => {
    state.objects.push({
      kind: 'exchange', key: exchangeProduct(state,tier), tier, lower: lowers[index],
      bought: 0, x: x + positions[index], y: y + 110
    });
  });
}

export function ensureExchange(state) {
  if (state.phase !== 'rest') return false;
  let changed = false;
  targets.forEach((tier, index) => {
    let slot = state.objects.find(o => o.kind === 'exchange' && o.lower === lowers[index]);
    if (!slot) {
      slot = { kind: 'exchange', key: exchangeProduct(state, tier), tier, lower: lowers[index], bought: 0 };
      state.objects.push(slot);
      changed = true;
    }
    if (!slot.key && tier === 'scarlet') {
      slot.key = exchangeProduct(state, tier);
      changed = true;
    }
    if (slot.tier !== tier) {
      slot.tier = tier;
      changed = true;
    }
    slot.x = world.width / 2 + positions[index];
    slot.y = world.height / 2 + 110;
  });
  // 旧休息区的治疗站、出口让出底部四个商品槽的位置。
  for (const item of state.objects) {
    if (!['heal', 'exit'].includes(item.kind)) continue;
    const x = world.width / 2 + (item.kind === 'heal' ? -260 : 260);
    const y = world.height / 2 + 20;
    if (item.x !== x || item.y !== y) {
      item.x = x;
      item.y = y;
      changed = true;
    }
  }
  return changed;
}

// 交易前核对全部材料，保证不足时不部分扣除，也不会绕过碎片优先规则。
export function exchange(state, item, materials, shards) {
  if (state.phase !== 'rest' || item.kind !== 'exchange' || !item.key || !relics[item.key] || !state.objects.includes(item) || remainingStock(item) <= 0) return false;
  const index = lowers.indexOf(item.lower);
  if (index < 0 || targets[index] !== relics[item.key].tier) return false;
  if (shards !== Math.min(campaign.upgradeCost[item.lower],state.shards[item.lower])) return false;
  if (!Number.isInteger(shards) || shards < 0 || shards > state.shards[item.lower]) return false;
  let total = shards;
  for (const [key, count] of materials) {
    if (relics[key]?.tier !== item.lower || !Number.isInteger(count) || count <= 0 || count > (state.relics.get(key) ?? 0)) return false;
    total += count;
  }
  if (total !== campaign.upgradeCost[item.lower]) return false;
  for (const [key, count] of materials) changeRelic(state, key, -count);
  state.shards[item.lower] -= shards;
  changeRelic(state, item.key, 1, '升阶兑换');
  item.bought++;
  return true;
}

// 从实际库存生成付款方案，碎片优先，遗物按件数无放回随机抽取。
export function exchangePayment(state, item) {
  if (!item.key || !relics[item.key] || remainingStock(item)<=0) return null;
  const cost = campaign.upgradeCost[item.lower];
  const shards = Math.min(cost, state.shards[item.lower]);
  const pool = [...state.relics].filter(([key]) => relics[key].tier === item.lower);
  if (pool.reduce((n, [, count]) => n + count, shards) < cost) return null;
  const materials = new Map();
  for (let n = shards; n < cost; n++) {
    let roll = Math.random() * pool.reduce((sum, [, count]) => sum + count, 0);
    const entry = pool.find(([, count]) => (roll -= count) < 0);
    materials.set(entry[0], (materials.get(entry[0]) ?? 0) + 1);
    entry[1]--;
  }
  return { materials, shards };
}

export function autoExchange(state, item) {
  if (!item.key) {
    state.notice = (specialRarities[item.tier]?.name ?? rarities[item.tier]?.name ?? '') + '商品尚未开放';
    state.noticeTime = 3;
    return false;
  }
  const payment = exchangePayment(state, item);
  if (!payment) {
    state.notice = '材料不足 · 需要 ' + campaign.upgradeCost[item.lower] + ' 份' + rarities[item.lower].name + '碎片或遗物';
    state.noticeTime = 3;
    return false;
  }
  if (!exchange(state, item, payment.materials, payment.shards)) return false;
  const spent = [...payment.materials].map(([key, count]) => relics[key].name + ' ×' + count);
  if (payment.shards) spent.unshift(rarities[item.lower].name + '碎片 ×' + payment.shards);
  state.notice = '消耗 ' + spent.join('、') + '\n获得 ' + relics[item.key].name;
  state.noticeTime = 5;
  return true;
}
