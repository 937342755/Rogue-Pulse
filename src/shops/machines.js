import { world, campaign } from '../core/balance.js';
import { itemRarities, rarities, relics } from '../items/definitions.js';
import { changeRelic } from './economy.js';
import { distance } from '../core/math.js';

function inReach(state, machine, kind) {
  return machine.kind === kind && state.objects.includes(machine) &&
    distance(state.player, machine) <= campaign.interactionRange;
}

export function ensureRestScrapper(state) {
  if (state.phase !== 'rest' || state.objects.some(obj => obj.kind === 'scrapper')) return false;
  state.objects.push({ kind: 'scrapper', x: world.width / 2 + 225, y: world.height / 2 - 95 });
  return true;
}

export function recycle(state, machine, key) {
  const tier = relics[key]?.tier;
  const price = campaign.recyclePrice[tier];
  if (!inReach(state, machine, 'scrapper') || !(state.relics.get(key) > 0)
      || tier === 'abyss' || !Number.isFinite(price) || !(state.gold >= price)) return false;
  changeRelic(state, key, -1);
  state.gold -= price;
  if (tier === 'scarlet') state.specialShards++;
  else state.shards[tier]++;
  return true;
}

// 随机消耗按件数加权，不消耗与成品相同的遗物，避免白白操作。
export function printerInputs(state, machine) {
  const tier = relics[machine.key].tier;
  if (!rarities[tier]) return [];
  return [...state.relics].filter(([key]) => key !== machine.key && relics[key].tier === tier);
}

export function printItem(state, machine, confirmed = false) {
  if (!inReach(state, machine, 'printer')) return false;
  const tier = relics[machine.key].tier;
  if (!rarities[tier]) return false;
  let source;
  if (state.shards[tier] > 0) {
    state.shards[tier]--;
  } else {
    const inputs = printerInputs(state, machine);
    if (!confirmed || !inputs.length) return false;
    let roll = Math.random() * inputs.reduce((sum, [, count]) => sum + count, 0);
    source = inputs.find(([, count]) => (roll -= count) < 0)[0];
    changeRelic(state, source, -1);
  }
  changeRelic(state, machine.key, 1, '打印机');
  state.notice = (source ? relics[source].name : rarities[tier].name + '碎片') + ' → ' + relics[machine.key].name;
  state.noticeTime = 1.5;
  return true;
}

// 两处共用配置表品质顺序，同品质保留获取先后；不改变背包原始 Map。
const tiers = Object.keys(itemRarities);
export function inventoryByTier(state) {
  return [...state.relics].sort(([a],[b]) =>
    tiers.indexOf(relics[b].tier) - tiers.indexOf(relics[a].tier));
}

export function showMachine(state, machine, panel, resume, message = '', selectedKey) {
  const back = { label: '离开', select: resume };
  if (machine.kind === 'printer') {
    const inputs = printerInputs(state, machine);
    const risk = inputs.map(([key, count]) => relics[key].name + ' ×' + count).join('、');
    panel('machine', '打印 · ' + relics[machine.key].name, '缺少同品质碎片，将随机消耗一件：' + risk,
      [back, { icon: machine.key, label: '确认随机置换', disabled: !inputs.length, select: () => {
        printItem(state, machine, true);
        resume();
      } }]);
    return;
  }
  const choices = inventoryByTier(state).map(([key, count]) => {
    const { tier, name } = relics[key];
    const price = campaign.recyclePrice[tier];
    const product = (tier === 'scarlet' ? '特殊' : itemRarities[tier].name) + '碎片';
    return {
      preferred: selectedKey === key, amount: count, icon: key, label: name + ' ×' + count, color: itemRarities[tier].color,
      disabled: !price || state.gold < price,
      detail: !price ? '深渊不可分解' : price + ' 金 → ' + product + ' ×1' + (state.gold < price ? ' · 金币不足' : ''),
      select: () => {
        if (!recycle(state, machine, key)) return;
        showMachine(state, machine, panel, resume, '已分解' + name + ' · −' + price + ' 金 · +1 ' + product, key);
      }
    };
  });
  const hint = message || (choices.length ? '选择遗物查看效果 · 每次分解一件' : '暂无遗物');
  panel('machine', '分解机', hint, [...choices, back]);
}
