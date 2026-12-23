import { campaign } from './data/balance.js';
import { rarities, relics } from './data/progression.js';
import { changeRelic } from './economy.js';
import { distance } from './math.js';

function inReach(state, machine, kind) {
  return machine.kind === kind && state.objects.includes(machine) &&
    distance(state.player, machine) <= campaign.interactionRange;
}

export function recycle(state, machine, key) {
  if (!inReach(state, machine, 'scrapper') || !state.relics.has(key)) return false;
  changeRelic(state, key, -1);
  state.shards[relics[key].tier]++;
  return true;
}

// 随机消耗按件数加权，不消耗与成品相同的遗物，避免白白操作。
export function printerInputs(state, machine) {
  const tier = relics[machine.key].tier;
  return [...state.relics].filter(([key]) => key !== machine.key && relics[key].tier === tier);
}

export function printItem(state, machine, confirmed = false) {
  if (!inReach(state, machine, 'printer')) return false;
  const tier = relics[machine.key].tier;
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

export function showMachine(state, machine, panel, resume, message = '') {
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
  const choices = [...state.relics].map(([key, count]) => ({
    icon: key,
    label: relics[key].name + ' ×' + count,
    color: rarities[relics[key].tier].color,
    detail: relics[key].detail,
    select: () => {
      if (recycle(state, machine, key)) {
        const tier = relics[key].tier;
        showMachine(state, machine, panel, resume, '已分解' + relics[key].name + '，持有' + rarities[tier].name + '碎片 ×' + state.shards[tier]);
      }
    }
  }));
  panel('machine', '回收机', (message || '选择要分解的遗物') + '\n每次移除一件及其效果，免费获得一枚同品质碎片', [back, ...choices]);
}
