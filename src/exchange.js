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

export function showExchange(state, item, enterPanel, resume) {
  const materials = new Map();
  let shards = 0;
  const target = relics[item.key];
  const tier = rarities[item.lower];
  const cost = campaign.upgradeCost[item.lower];

  function render() {
    const total = [...materials.values()].reduce((sum, value) => sum + value, shards);
    const options = [];
    function material(icon, label, count, selected, add) {
      options.push({
        icon, label, color: tier.color, detail: `已选 ${selected} / 持有 ${count}`,
        disabled: total >= cost || selected >= count,
        select: () => { add(); render(); }
      });
    }
    material(item.lower + 'Shard', tier.name + '碎片', state.shards[item.lower], shards, () => shards++);
    for (const [key, count] of state.relics) {
      if (relics[key].tier !== item.lower) continue;
      const selected = materials.get(key) ?? 0;
      material(key, relics[key].name, count, selected, () => materials.set(key, selected + 1));
    }
    options.push(
      { icon: item.key, label: '确认兑换', disabled: total !== cost, select: () => {
        if (exchange(state, item, materials, shards)) resume();
      } },
      { label: '清空选择', disabled: !total, select: () => { materials.clear(); shards = 0; render(); } },
      { label: '返回', select: resume }
    );
    enterPanel('exchange', `${rarities[target.tier].name} · ${target.name}`,
      `${target.detail}\n每次选 1 份${tier.name}材料 · 已选 ${total}/${cost} · 剩余 ${remainingStock(item)} 次\n确认后消耗所选遗物和碎片，移除对应遗物效果`, options);
  }
  render();
}
