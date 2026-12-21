import { cooldown } from './skills.js';
import { rarities, relics, experience } from './data/progression.js';
import { campaign } from './data/balance.js';
import { gateRemaining, interactionHint, nearestObject } from './expedition.js';
import { recycle, recyclePrice } from './economy.js';
import { weaponTypes } from './data/weapons.js';

import { branchNames } from './forge.js';

const ui = { controls: document.getElementById('controls') };
for (const id of ['stage','gold','objective','prompt','bag-toggle','inventory','close-bag','contents']) {
  ui[id] = document.getElementById(id);
}
for (const id of ['pause', 'clock', 'health', 'level', 'experience', 'kills', 'health-bar', 'xp-bar', 'overlay', 'headline', 'description', 'actions', 'weapons', 'relics']) {
  ui[id] = document.getElementById(id);
}

export function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function syncHud(state) {
  const rest = state.phase === 'rest';
  const floorName = rest ? '休息区' : campaign.floors[state.floor - 1];
  ui.stage.textContent = ui.overlay.hidden ? `${state.difficulty.name} · ${state.cycle} 周目 · 第 ${state.floor} 层 · ${floorName}` : '';
  ui.gold.textContent = state.gold;
  if (ui.overlay.hidden) {
    let objective = gateRemaining(state)
      ? `击杀 ${state.floorKills}/${campaign.gateKills[state.floor - 1]} 解锁首领 · 黄箱 · 蓝店`
      : '首领已解锁 · 前往红点按空格召唤';
    if (state.phase === 'cleared') objective = '安全探索 · 到青色营地按空格离开';
    if (rest) objective = '休息区 · 上方碎片商店 · 下方升阶 · 背包回收';
    if (state.trap) objective = '包围圈即将收拢，寻找缺口！';
    if (state.boss) objective = `${campaign.bosses[state.floor - 1]} · ${Math.ceil(state.boss.hp)} / ${state.boss.maxHp}　躲避红圈`;
    if (state.surge > 0) objective += ` · 爆发 ${Math.ceil(state.surge)} 秒`;
    ui.objective.textContent = objective;
    const hint = interactionHint(state, nearestObject(state));
    ui.prompt.textContent = hint || (state.noticeTime > 0 ? state.notice : '');
    ui.prompt.hidden = !ui.prompt.textContent;
    if (!ui.inventory.hidden) updateBag(state);
  }
  ui.clock.textContent = formatTime(Math.floor(state.elapsed));
  ui.health.textContent = `${Math.ceil(state.player.hp)} / ${state.player.maxHp}`;
  ui.level.textContent = state.level;
  ui.experience.textContent = `${state.xp} / ${state.xpNeeded}`;
  ui.kills.textContent = state.kills;
  ui['health-bar'].max = state.player.maxHp;
  ui['health-bar'].value = state.player.hp;
  ui['xp-bar'].max = state.xpNeeded;
  ui['xp-bar'].value = state.xp;
  const equipped = Object.entries(state.weapons).map(([key, weapon]) => `${weaponTypes[key].name} Lv.${weapon.level}`);
  const status = ['e', 'r'].map(key => {
    const cd = state.cooldowns[key];
    return key.toUpperCase() + ' ' + state.kit[key].name + ' ' + (cd > 0 ? Math.ceil(cd) + 's' : '就绪');
  });
  ui.weapons.textContent = equipped[0] + '　' + status.join('　');
  ui.relics.textContent = `遗物 × ${state.relicCount}`;
}

let inventoryKey;
function updateBag(state) {
  const signature = JSON.stringify([state.phase, state.phase === 'rest' && state.gold, state.shards, state.recycled, [...state.relics], Object.values(state.weapons).map(w => w.level), state.skillLevels, state.level]);
  if (inventoryKey === signature) return;
  inventoryKey = signature;
  ui.contents.replaceChildren();
  function row(title, description) {
    const section = document.createElement('section');
    const detail = document.createElement('small');
    detail.textContent = description;
    section.append(title, detail);
    ui.contents.append(section);
    return section;
  }
  const rest = state.phase === 'rest';
  const price = recyclePrice(state);
  row('同级碎片', rest ? `回收每件 +${campaign.shardYield} 碎片，下次 ${price} 金，每次涨 ${campaign.recycleStep} 金` : state.phase === 'cleared' ? '进入休息区后可回收' : '查看背包时战斗继续');
  for (const [key, cost] of Object.entries(campaign.shardCost)) {
    const line = document.createElement('div');
    line.style.color = rarities[key].color;
    line.textContent = `${rarities[key].name}　${state.shards[key]} / ${cost}`;
    ui.contents.append(line);
  }
  row('自动普攻', `等级伤害加成 +${Math.round((state.level - 1) * experience.damage * 100)}%`);
  for (const [key, weapon] of Object.entries(state.weapons)) {
    const branch = branchNames[weapon.branch] ?? '';
    row(weaponTypes[key].name + ' Lv.' + weapon.level + ' ' + branch, weaponTypes[key].detail);
  }
  for (const key of ['e', 'r']) {
    const skill = state.kit[key];
    row(key.toUpperCase() + ' · ' + skill.name + ' Lv.' + state.skillLevels[key] + ' · 冷却 ' + cooldown(state, key).toFixed(1) + ' 秒', '基础效果 · ' + skill.detail);
  }
  if (state.trait) row('觉醒 · ' + state.trait[0], state.trait[1]);
  row(`遗物 × ${state.relicCount}`, state.relicCount ? '以下效果按单件显示' : '靠近地面道具按空格拾取');
  for (const [key, count] of state.relics) {
    const tier = rarities[relics[key].tier];
    const section = row(`${tier.name} · ${relics[key].name} × ${count}`, relics[key].detail);
    section.style.color = tier.color;
    if (!rest) continue;
    const sell = document.createElement('button');
    sell.tabIndex = -1;
    sell.disabled = state.gold < price;
    sell.textContent = `回收 · ${price} 金`;
    sell.onclick = () => {
      recycle(state, key);
      updateBag(state);
    };
    section.prepend(sell);
  }
}

export function setupBag(cancelAim) {
  // 鼠标点击不移动游戏的键盘焦点，背包也不切换战斗模式。
  for (const element of [ui['bag-toggle'], ui.inventory]) {
    element.addEventListener('mousedown', event => {
      if (event.target.closest('button')) event.preventDefault();
    });
  }
  ui['bag-toggle'].onclick = () => { cancelAim(); ui.inventory.hidden = !ui.inventory.hidden; };
  ui['close-bag'].onclick = () => { ui.inventory.hidden = true; };
}

export function showPanel(title, description, options) {
  ui.inventory.hidden = ui['bag-toggle'].hidden = ui.objective.hidden = ui.prompt.hidden = true;
  inventoryKey = null;
  ui.pause.hidden = true;
  ui.headline.textContent = title;
  ui.description.textContent = description;
  ui.actions.replaceChildren();
  for (const { label, detail, color, tier, select, disabled = false } of options) {
    const button = document.createElement('button');
    button.type = 'button';
    button.disabled = disabled;
    if (tier) {
      button.className = 'upgrade-card';
      button.style.setProperty('--tier', tier.color);
      const badge = document.createElement('span');
      badge.className = 'rarity';
      badge.textContent = tier.name;
      button.append(badge);
    }
    const name = document.createElement('strong');
    if (color) name.style.color = color;
    name.textContent = label;
    button.append(name);
    if (detail) {
      const caption = document.createElement('small');
      caption.textContent = detail;
      button.append(caption);
    }
    button.addEventListener('click', select);
    ui.actions.append(button);
  }
  ui.overlay.hidden = false;
  ui.controls.textContent = 'WASD 或方向键选择 · 空格确认';
  ui.actions.querySelector('button:not(:disabled)')?.focus();
}

const directions = {
  KeyA: -1, ArrowLeft: -1, KeyW: -1, ArrowUp: -1,
  KeyD: 1, ArrowRight: 1, KeyS: 1, ArrowDown: 1
};

function nextButton(buttons, current, code) {
  const step = directions[code];
  const vertical = ['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'].includes(code);
  // 上下换行时优先选中相邻行中水平距离最近的按钮。
  const rows = [...new Set(buttons.map(button => button.offsetTop))];
  if (vertical && rows.length > 1) {
    const row = rows.indexOf(current.offsetTop);
    const target = rows[(row + step + rows.length) % rows.length];
    const center = button => button.offsetLeft + button.offsetWidth / 2;
    const gap = button => Math.abs(center(button) - center(current));
    return buttons.filter(button => button.offsetTop === target)
      .reduce((best, button) => gap(button) < gap(best) ? button : best);
  }
  const index = buttons.indexOf(current);
  return buttons[(index + step + buttons.length) % buttons.length];
}

export function handleChoiceKey(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  if (!directions[event.code] && event.code !== 'Space') return;
  event.preventDefault();
  // 升级时可能还按着移动键，连续弹窗也需要松开空格后才能再次确认。
  if (event.repeat) return;

  const buttons = Array.from(ui.actions.querySelectorAll('button:enabled'));
  if (!buttons.length) return;
  const current = document.activeElement;
  if (!buttons.includes(current)) {
    buttons[0].focus();
    return;
  }
  if (event.code === 'Space') current.click();
  else nextButton(buttons, current, event.code).focus();
}

export function hidePanel() {
  ui.controls.textContent = 'WASD 移动 · 左键瞄准 · E / R 松开施放 · 右键取消 · 空格互动 · Esc 暂停';
  ui['bag-toggle'].hidden = ui.objective.hidden = false;
  ui.overlay.hidden = true;
  ui.pause.hidden = false;
}

export function onPause(listener) {
  ui.pause.addEventListener('click', listener);
}
