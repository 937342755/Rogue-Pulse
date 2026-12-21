import { pathLevels } from './data/paths.js';
import { cooldown } from './skills.js';
import { rarities, relics } from './data/progression.js';
import { campaign } from './data/balance.js';
import { dangerNames } from './danger.js';
import { interactionHint, nearestObject } from './expedition.js';
import { weaponTypes } from './data/weapons.js';

import { branchNames } from './forge.js';
import { touchInput } from './touch.js';

const ui = { controls: document.getElementById('controls') };
for (const id of ['cores','abilities','danger','danger-bar','danger-label','danger-next','danger-info','stage','gold','objective','prompt','bag-toggle','inventory','close-bag','contents']) {
  ui[id] = document.getElementById(id);
}
for (const id of ['pause', 'clock', 'health', 'level', 'next-talent', 'experience', 'kills', 'health-bar', 'xp-bar', 'overlay', 'headline', 'description', 'actions', 'weapons', 'relics']) {
  ui[id] = document.getElementById(id);
}

const abilities = ['e', 'r'].map(key => ({
  key, card: document.getElementById('ability-' + key), name: document.getElementById(key + '-name'),
  time: document.getElementById(key + '-time'), bar: document.getElementById(key + '-bar'),
  touchButton: document.getElementById('touch-' + key)
}));
const touchControls = document.getElementById('touch-controls');

function syncCombatHud(state) {
  const safe = state.phase === 'rest';
  ui.danger.hidden = safe;
  ui.abilities.hidden = safe || touchInput.matches;
  for (const { touchButton } of abilities) touchButton.hidden = safe;
  if (safe) return;
  for (const { key, card, name, time, bar, touchButton } of abilities) {
    const left = state.cooldowns[key];
    name.textContent = state.kit[key].name;
    card.dataset.ready = String(!left);
    const seconds = left ? (Math.ceil(left * 10) / 10).toFixed(1) : '';
    time.textContent = seconds ? seconds + ' 秒' : state.preview === key ? '瞄准中' : '就绪';
    const recharge = Math.max(0, 1 - left / cooldown(state, key));
    bar.value = recharge;
    if (touchInput.matches) {
      touchButton.disabled = left > 0;
      touchButton.lastElementChild.textContent = seconds;
      touchButton.style.setProperty('--recharge', recharge + 'turn');
      touchButton.setAttribute('aria-label', state.kit[key].name + ' · ' + time.textContent + ' · 可拖动瞄准');
    }
  }
  const level = state.danger;
  const stage = Math.min(level, dangerNames.length - 1);
  const remaining = (level + 1) * campaign.dangerStep - state.cycleTime;
  ui.danger.style.setProperty('--fill', ['#93dac2','#d3dc73','#ffc26c','#ff965e','#ff7163','#ff5071'][stage]);
  ui['danger-label'].textContent = `危险 ${level} · ${dangerNames[stage]}`;
  ui['danger-bar'].max = campaign.dangerStep;
  ui['danger-bar'].value = Math.max(0, campaign.dangerStep - remaining);
  const dangerRate = state.phase === 'cleared' ? campaign.aftermath.dangerRate : 1;
  ui['danger-next'].textContent = Math.ceil(remaining / dangerRate) + ' 秒后 · ' + (dangerNames[level + 1] ?? '危险升级');
  ui['danger-info'].textContent = state.phase === 'cleared' ? '金币、经验收益 40% · 危险增长放缓' : '黄箱 · 蓝店 · 绿点回收 · 紫点打印';
}

export function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function syncHud(state) {
  const touch = touchInput.matches;
  touchControls.hidden = !touch || !ui.overlay.hidden || !ui.inventory.hidden;
  const rest = state.phase === 'rest';
  const floorName = rest ? '休息区' : campaign.floors[state.floor - 1];
  ui.stage.textContent = ui.overlay.hidden ? `${state.difficulty.name} · ${state.cycle} 周目 · 第 ${state.floor} 层 · ${floorName}` : '';
  ui.gold.textContent = state.gold;
  ui.cores.textContent = state.cores;
  if (ui.overlay.hidden) {
    syncCombatHud(state);
    let objective = touch ? '自由探索 · 到红点点击「互动」'
      : '自由探索 · 在红点按空格召唤首领';
    if (state.phase === 'cleared') objective = '首领已击败 · 仍有敌人 · 到青色营地离开';
    if (rest) objective = '休息区 · 上方星核商店 · 下方升阶 · 离开时金币转经验';
    if (state.trap) objective = '包围圈即将收拢，寻找缺口！';
    if (state.boss) {
      objective = `${campaign.bosses[state.floor - 1]} · ${Math.ceil(state.boss.hp)} / ${state.boss.maxHp}`;
      const check = campaign.bossChecks[state.floor];
      if (check) {
        const remaining = Math.ceil(check.seconds - state.boss.age);
        objective += remaining > 0 ? ` · 狂暴倒计时 ${remaining} 秒`
          : ` · 狂暴 · 冲击 ${Math.ceil(state.boss.pulseIn ?? check.pulseEvery)} 秒`;
      } else objective += '　躲避红圈';
    }
    if (state.relay) {
      const charge = Math.floor(state.relay.time / state.relay.needed * 100);
      if (state.boss.hp <= 0) objective = '首领已击败';
      const outside = Math.hypot(state.player.x - state.relay.x, state.player.y - state.relay.y) > state.relay.radius;
      objective += ` · 信标 ${charge}%${outside && charge < 100 ? ' · 回圈内充能' : ''}`;
    }
    if (state.surge > 0) objective += ` · 爆发 ${Math.ceil(state.surge)} 秒`;
    ui.objective.textContent = objective;
    const nearby = nearestObject(state);
    const hint = interactionHint(state, nearby);
    const prompt = state.noticeTime > 0 && nearby?.kind === 'printer' ? state.notice
      : hint || (state.noticeTime > 0 ? state.notice : '');
    ui.prompt.textContent = touch ? prompt.replaceAll('空格', '点「互动」') : prompt;
    ui.prompt.hidden = !ui.prompt.textContent;
    if (!ui.inventory.hidden) updateBag(state);
  }
  ui.clock.textContent = formatTime(Math.floor(state.elapsed));
  ui.health.textContent = `${Math.ceil(state.player.hp)} / ${state.player.maxHp}`;
  ui.level.textContent = state.level;
  const nextTalent = pathLevels.find(level => level > state.level);
  ui['next-talent'].textContent = campaign.relicBuild ? '' : nextTalent ? `下次天赋 Lv.${nextTalent}` : '天赋已选完';
  ui.experience.textContent = `${state.xp} / ${state.xpNeeded}`;
  ui.kills.textContent = state.kills;
  ui['health-bar'].max = state.player.maxHp;
  ui['health-bar'].value = state.player.hp;
  ui['xp-bar'].max = state.xpNeeded;
  ui['xp-bar'].value = state.xp;
  const equipped = Object.entries(state.weapons).map(([key, weapon]) => `${weaponTypes[key].name} Lv.${weapon.level}`);
  ui.weapons.textContent = equipped[0];
  ui.relics.textContent = `遗物 × ${state.relicCount}`;
}

let inventoryKey;
function updateBag(state) {
  const signature = JSON.stringify([state.phase, state.cores, state.shards, state.eliteKills, [...state.relics], Object.values(state.weapons).map(w => w.level), state.skillLevels, state.level]);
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
  const earned = Math.min(state.eliteKills, campaign.cores.eliteLimit);
  row(`星核 × ${state.cores}`, rest ? '购买特殊商品或刷新，余额等额转为成长点'
    : `本层精英奖励 ${earned}/${campaign.cores.eliteLimit} · 首领 +${campaign.cores.boss} 枚`);
  row('同级碎片', '地图回收机免费分解，打印机优先使用同品质碎片');
  for (const key of Object.keys(rarities)) {
    const line = document.createElement('div');
    line.style.color = rarities[key].color;
    line.textContent = `${rarities[key].name}　${state.shards[key]}`;
    ui.contents.append(line);
  }
  row('自动普攻', campaign.relicBuild ? '由持有的遗物强化' : '在休息区工坊强化');
  for (const [key, weapon] of Object.entries(state.weapons)) {
    const branch = branchNames[weapon.branch] ?? '';
    row(weaponTypes[key].name + ' Lv.' + weapon.level + ' ' + branch, weaponTypes[key].detail);
  }
  for (const key of ['e', 'r']) {
    const skill = state.kit[key];
    row(key.toUpperCase() + ' · ' + skill.name + ' Lv.' + state.skillLevels[key] + ' · 冷却 ' + cooldown(state, key).toFixed(1) + ' 秒', '基础效果 · ' + skill.detail);
  }
  if (state.trait) row('觉醒 · ' + state.trait[0], state.trait[1]);
  row(`遗物 × ${state.relicCount}`, state.relicCount ? '以下效果按单件显示' : touchInput.matches
    ? '靠近地面道具后点击「互动」拾取' : '靠近地面道具按空格拾取');
  for (const [key, count] of state.relics) {
    const tier = rarities[relics[key].tier];
    const section = row(`${tier.name} · ${relics[key].name} × ${count}`, relics[key].detail);
    section.style.color = tier.color;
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
  ui.abilities.hidden = ui.danger.hidden = true;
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
  ui.controls.textContent = touchInput.matches ? '' : 'WASD 或方向键选择 · 空格确认';
  ui.actions.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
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
  ui.controls.textContent = touchInput.matches ? '' : 'WASD 移动 · 左键瞄准 · E / R 松开施放 · 右键取消 · 空格互动 · Esc 暂停';
  ui['bag-toggle'].hidden = ui.objective.hidden = false;
  ui.overlay.hidden = true;
  ui.pause.hidden = false;
}

export function onPause(listener) {
  ui.pause.addEventListener('click', listener);
}
