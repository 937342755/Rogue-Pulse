import { campaign } from './data/balance.js';
import { rarities, relics } from './data/progression.js';
import { availableRelics, changeRelic, drawRelic, remainingStock } from './economy.js';

// 下方三个商品位分别提供蓝、紫、金商品，只接受相邻低一档的材料。
export function stockExchange(state, x, y) {
  const tiers = Object.keys(rarities);
  const positions = [[0, 62], [-90, 150], [90, 150]];
  positions.forEach(([dx, dy], index) => {
    const pool = availableRelics(state).filter(key => relics[key].tier === tiers[index + 1]);
    state.objects.push({
      kind: 'exchange', key: drawRelic(state, pool), lower: tiers[index],
      bought: 0, x: x + dx, y: y + dy
    });
  });
}

// 选材阶段只修改草稿。确认时先核对全部材料，再移除遗物及其被动。
export function exchange(state, item, materials, shards) {
  if (state.phase !== 'rest' || item.kind !== 'exchange' || !state.objects.includes(item) || remainingStock(item) <= 0) return false;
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
