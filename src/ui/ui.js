import { restReceipt } from '../shops/economy.js';
import { inventoryByTier } from '../shops/machines.js';
import { renderScrapper } from '../shops/scrapperView.js';
import { insideTrap } from '../combat/stats.js';
import { combatPoints } from '../render/combatFx.js';
import { itemHints } from '../items/itemHints.js';
import { hasZeroSector, poweredStations } from '../world/zeroSector.js';
import { nextTalentLevel } from '../progression/runTalents.js';
import { iconElement } from '../items/itemIcons.js';
import { drawTalentCard, talentIcon, talentTarget } from '../progression/talentView.js';
import { runTalents, draftRules, talentRarities } from '../characters/scout/talents.js';
import { cooldown } from '../combat/skills.js';
import { abyssPreview } from '../items/specialItems.js';
import { itemRarities as rarities, relics } from '../items/definitions.js';
import { campaign } from '../core/balance.js';
import { dangerInterval, dangerNames } from '../world/danger.js';
import { bossKillsNeeded, canSummonBoss, groundItemInfo, interactionHint, nearestObject } from '../world/expedition.js';
import { weaponTypes } from '../combat/weaponTypes.js';

import { renderProfile, renderMaterials } from './bagProfile.js';
import { touchInput } from './touch.js';
import { magazineCapacity } from '../characters/scout/rules.js';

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
const ammoHud = document.getElementById('ammo-hud');
const ammoCount = document.getElementById('ammo-count');
const reloadLabel = document.getElementById('reload-label');
const groundItem = document.getElementById('ground-item');
const groundName = document.getElementById('ground-item-name');
const groundAction = document.getElementById('ground-item-action');
const relicToast = document.getElementById('relic-toast');
const relicName = document.getElementById('relic-toast-name');
const bossHp = document.getElementById('boss-hp');
const groundEffect = document.getElementById('ground-effect');
const pickupEffect = document.getElementById('pickup-effect');
const bossUnlock = document.getElementById('boss-unlock');
const bossUnlockLabel = document.getElementById('boss-unlock-label');
const bossUnlockBar = document.getElementById('boss-unlock-bar');
const relayHud = document.getElementById('relay-hud');
const relayLabel = document.getElementById('relay-label');
const relayPercent = document.getElementById('relay-percent');
const relayDial = document.getElementById('relay-dial');
const relayInstruction = document.getElementById('relay-instruction');
const digitSegments = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
let displayedCharge = -1;

function showRelayCharge(charge) {
  if (displayedCharge === charge) return;
  displayedCharge = charge;
  relayDial.style.setProperty('--charge', charge + '%');
  relayDial.setAttribute('aria-valuenow', String(charge));
  relayPercent.replaceChildren();
  for (const value of String(charge)) {
    const digit = document.createElement('span');
    digit.className = 'relay-digit';
    for (const segment of 'abcdefg') {
      const bar = document.createElement('i');
      bar.dataset.segment = segment;
      bar.classList.toggle('lit', digitSegments[Number(value)].includes(segment));
      digit.append(bar);
    }
    relayPercent.append(digit);
  }
  relayPercent.append('%');
}
const floorIntro = document.getElementById('floor-intro');

function syncRelayHud(state) {
  const relay = state.relay;
  const settled = state.phase === 'cleared' && state.elapsed - state.relaySettledAt < 3.5;
  const hunting = state.phase === 'explore' && !hasZeroSector(state);
  relayHud.hidden = !ui.overlay.hidden || !ui.inventory.hidden || (!relay && !settled && !hunting);
  if (relayHud.hidden) return;
  relayDial.setAttribute('aria-label', hunting ? '击杀进度' : '信标充能');
  if (hunting) {
    relayHud.dataset.status = 'hunt';
    relayLabel.textContent = '击杀进度';
    showRelayCharge(Math.min(100, Math.floor(state.floorKills * 100 / bossKillsNeeded(state))));
    relayInstruction.textContent = canSummonBoss(state) ? '可开启信标' : state.hasBossKey ? '已持钥匙' : '寻找钥匙';
    return;
  }
  const charge = settled ? 100 : Math.min(100, Math.floor(relay.time / relay.needed * 100));
  const outside = relay && Math.hypot(state.player.x - relay.x, state.player.y - relay.y) > relay.radius;
  const needsCapture = state.bossDefeated && charge < 100;
  relayHud.dataset.status = settled ? 'settled' : needsCapture && outside ? 'capture' : 'charging';
  relayLabel.textContent = settled ? (state.zeroSector ? '零域核心已稳定' : '信标已稳定') : needsCapture ? '占领信标' : '信标充能';
  showRelayCharge(charge);
  relayInstruction.textContent = settled ? '停刷期开始 · 留意陷阱箱' : charge === 100 ? '击败首领'
    : outside ? '进入信标圈充能' : needsCapture ? `占领加速 ×${campaign.relayAfterBossRate}` : '充能中';
}
let visibleAcquisition;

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
      touchButton.setAttribute('aria-label', state.kit[key].name + ' · ' + time.textContent + (state.shooter ? ' · 轻点施放' : ' · 可拖动瞄准'));
    }
  }
  const level = state.danger;
  const stage = Math.min(level, dangerNames.length - 1);
  const interval = dangerInterval(state.localDanger, state.bossDefeated);
  const remaining = interval - state.dangerTime;
  ui.danger.style.setProperty('--fill', ['#93dac2','#d3dc73','#ffc26c','#ff965e','#ff7163','#ff5071'][stage]);
  ui['danger-label'].textContent = `危险 ${level} · ${dangerNames[stage]}`;
  ui['danger-bar'].max = interval;
  ui['danger-bar'].value = state.dangerTime;
  ui['danger-next'].textContent = state.phase === 'cleared' && state.elapsed < state.safeUntil
    ? '计时暂停' : Math.ceil(remaining) + ' 秒后 · ' + (dangerNames[level + 1] ?? '危险升级');
  ui['danger-info'].textContent = state.phase === 'cleared' ? '金币、经验收益 40% · 每分钟升一级' : '危险跨层保留 · 每层重新加速';
}

export function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function syncHud(state) {
  syncRelayHud(state);
  const boss = state.boss;
  bossHp.hidden = !ui.overlay.hidden || !ui.inventory.hidden || !boss || boss.hp <= 0;
  if (!bossHp.hidden) {
    const weak = boss.zeroCore && boss.weakUntil > boss.age;
    const stage = ['开场','强化','暴走'][boss.phase - 1];
    const status = weak ? '弱点 +30% · ' + Math.ceil(boss.weakUntil - boss.age) + 's'
      : boss.rage ? '狂暴 ' + boss.rage : boss.zeroCore ? '等待外壳展开' : stage;
    bossHp.dataset.weak = String(!!weak);
    bossHp.querySelector('strong').textContent = campaign.bosses[state.floor - 1] + '  /  ' + status;
    bossHp.querySelector('span').textContent = combatPoints(boss.hp) + ' / ' + combatPoints(boss.maxHp);
    bossHp.querySelector('i').style.width = Math.min(100, boss.hp * 100 / boss.maxHp) + '%';
  }
  floorIntro.hidden = !ui.overlay.hidden || !ui.inventory.hidden || state.phase !== 'explore' || state.floorTime >= 5;
  if (floorIntro.children.length >= 2) {
    floorIntro.children[0].textContent = hasZeroSector(state) ? '恢复供能 · 开启核心 · 平复零域' : '探索异动 · 定位信标 · 平复失序';
    floorIntro.children[1].textContent = hasZeroSector(state) ? '寻找三座供能站，击败守卫后前往中央核心' : '寻找钥匙，完成击杀目标后开启信标';
  }
  const touch = touchInput.matches;
  touchControls.hidden = !touch || !ui.overlay.hidden || !ui.inventory.hidden;
  const rest = state.phase === 'rest';
  ammoHud.hidden = !ui.overlay.hidden || rest || !state.shooter;
  if (!ammoHud.hidden) {
    const count = `${state.shooter.ammo} / ${magazineCapacity(state)}`;
    if (ammoCount.textContent !== count) ammoCount.textContent = count;
    reloadLabel.hidden = !state.shooter.reload;
  }
  groundItem.hidden = true;
  const receipt = rest && restReceipt(state);
  const acquisition = rest ? receipt : state.relicHistory[0];
  relicToast.hidden = !ui.overlay.hidden || !ui.inventory.hidden || !acquisition || (!rest && state.elapsed >= state.relicToastUntil);
  if (!relicToast.hidden && acquisition !== visibleAcquisition) {
    const item = relics[acquisition.key];
    const tier = rarities[item.tier];
    visibleAcquisition = acquisition;
    relicName.replaceChildren(iconElement(acquisition.key), '获得 ' + item.name + (rest ? ' +' + receipt.added : ''));
    pickupEffect.textContent = itemHints[acquisition.key] + (rest ? ' · 持有 ' + (state.relics.get(receipt.key) ?? 0) : '');
    relicToast.style.setProperty('--item-color', tier.color);
  }
  const floorName = rest ? '休息区' : campaign.floors[state.floor - 1];
  ui.stage.textContent = ui.overlay.hidden ? `${state.difficulty.name} · ${state.cycle} 周目 · 第 ${state.floor} 层 · ${floorName}` : '';
  ui.gold.textContent = state.gold;
  ui.cores.textContent = state.cores;
  if (ui.overlay.hidden) {
    syncCombatHud(state);
    let objective = touch ? '首领已解锁 · 到红点点击「互动」'
      : '首领已解锁 · 在红点按空格召唤首领';
    if (state.phase === 'cleared') {
      const safeLeft = Math.ceil(state.safeUntil - state.elapsed);
      objective = safeLeft > 0 ? `停刷 ${formatTime(safeLeft)} · 可随时离开` : '安全期结束 · 到青色营地离开';
    }
    if (rest) objective = `休息区 · 左上金币商店 · 上方星核 · 右上分解 · 下方碎片商店 · 离开时每 ${campaign.goldPerXp} 金换 1 经验`;
    if (state.trap) objective = insideTrap(state) ? '围捕减速 60% · 冲出缺口！' : '已脱离围捕范围';
    const unlocked = canSummonBoss(state);
    bossUnlock.hidden = state.phase !== 'explore' || !hasZeroSector(state);
    if (!bossUnlock.hidden) {
      bossUnlockLabel.textContent = '恢复供能 ' + poweredStations(state) + ' / 3 · ' + (unlocked ? '中央核心已解锁' : '跟随箭头寻找供能站或守卫');
      bossUnlockBar.max = 3;
      bossUnlockBar.value = poweredStations(state);
    }
    if (state.phase === 'explore' && !unlocked && !state.trap) objective = '';
    if (state.boss) objective = '';
    if (state.relay) {
      if (state.boss.hp <= 0) objective = '首领已击败';
    }
    if (state.surge > 0) objective += ` · 爆发 ${Math.ceil(state.surge)} 秒`;
    if (state.bossDefeated && !rest) objective += (objective ? ' · ' : '') + '搜刮加速 ×1.5';
    ui.objective.textContent = objective;
    const nearby = nearestObject(state);
    const item = ui.inventory.hidden ? groundItemInfo(state, nearby) : null;
    if (item) {
      relicToast.hidden = true;
      groundItem.hidden = false;
      groundEffect.textContent = item.detail;
      groundName.textContent = nearby.kind === 'relic' ? relics[nearby.key].name : item.title;
      groundAction.textContent = touch ? item.action.replace('空格', '点「互动」') : item.action;
      groundItem.style.setProperty('--item-color', item.color);
    }
    const hint = item ? '' : interactionHint(state, nearby);
    const prompt = state.noticeTime > 0 && nearby?.kind === 'printer' ? state.notice
      : hint || (state.noticeTime > 0 ? state.notice : '');
    ui.prompt.textContent = touch ? prompt.replaceAll('空格', '点「互动」') : prompt;
    ui.prompt.hidden = !!item || !ui.prompt.textContent;
    if (!ui.inventory.hidden) updateBag(state);
  }
  ui.clock.textContent = formatTime(Math.floor(state.elapsed));
  ui.health.textContent = `${Math.ceil(state.player.hp)} / ${state.player.maxHp}${state.player.shield > 0 ? ' · 盾 ' + Math.ceil(state.player.shield) : ''}`;
  ui.level.textContent = state.level;
  const nextTalent = nextTalentLevel(state);
  ui['next-talent'].textContent = !state.shooter ? '' : nextTalent ? `下次天赋 Lv.${nextTalent}` : '天赋已选完';
  ui.experience.textContent = `${state.xp} / ${state.xpNeeded}`;
  ui.kills.textContent = state.kills;
  ui['health-bar'].max = state.player.maxHp;
  ui['health-bar'].value = state.player.hp;
  ui['xp-bar'].max = state.xpNeeded;
  ui['xp-bar'].value = state.xp;
  ui.weapons.textContent = weaponTypes[state.character.attack].name;
  ui.relics.textContent = `遗物 × ${state.relicCount}`;
}

let bagDirty = true;
let bagTab = 'items';
function updateBag(state) {
  // 背包打开期间战斗暂停，只在打开或切页时重新读取生命、冷却和材料。
  if (!bagDirty) return;
  bagDirty = false;
  ui.contents.replaceChildren();
  ui.contents.scrollTop = 0;
  function row(title, description) {
    const section = document.createElement('section');
    const detail = document.createElement('small');
    detail.textContent = description;
    section.append(title, detail);
    ui.contents.append(section);
    return section;
  }
  if (bagTab === 'items') {
    row(`遗物 × ${state.relicCount}`, state.relicCount ? '点选图标查看单件效果' : touchInput.matches
      ? '靠近地面道具后点击「互动」拾取' : '靠近地面道具按空格拾取');
    renderBagItems(ui.contents, inventoryByTier(state).map(([key, amount]) => ({ key, amount })));
    return;
  }
  if (bagTab === 'talents') {
    const next = nextTalentLevel(state);
    const header = row(`局内天赋 · 已投入 ${state.picks.length} 次`, next ? `下次选择 Lv.${next} · 每 ${draftRules.interval} 级选择` : '可选天赋已满级');
    header.className = 'bag-talent-heading';
    const entries = Object.entries(state.talentRanks).map(([key, rank]) => {
      const talent = runTalents[key];
      return {
        name: talent.name, tier: talentRarities[talent.tier], icon: () => talentIcon(talent, state.characterId),
        summary: (talent.route || '通用') + ' · ' + talentTarget(talent, state.characterId),
        caption: `当前等级 ${rank} / ${talent.ranks.length}`, detail: talent.ranks[rank - 1]
      };
    });
    if (entries.length) renderBagGrid(ui.contents, entries, true);
    else row('尚未获得天赋', '每 3 级选择天赋。全路线等概率抽取，第三层通关进入休息区选择核心，每局一个。');
    return;
  }
  if (bagTab === 'history') {
    if (!state.relicHistory.length) row('暂无记录', '这里会保留最近 6 次获得的遗物');
    renderBagItems(ui.contents, state.relicHistory);
    return;
  }
  if (bagTab === 'materials') renderMaterials(ui.contents, state);
  else renderProfile(ui.contents, state);
}

let hideBagPreview = () => {};
export function renderBagItems(container, entries) {
  renderBagGrid(container, entries.map(({ key, amount, source }) => {
    const item = relics[key];
    const total = item.tier === 'abyss' && !source && amount > 1;
    return {
      name: item.name, tier: rarities[item.tier], icon: () => iconElement(item.icon),
      count: amount, source, summary: '持有 ×' + amount,
      caption: total ? '累计效果 · 不可移除' : '单件效果' + (source ? ' · ' + source : ''),
      detail: total ? abyssPreview(key, amount).join('，') : item.detail
    };
  }));
}

function renderBagGrid(container, entries, clickOnly = false) {
  hideBagPreview();
  if (!entries.length) return;
  const grid = document.createElement('div');
  grid.className = clickOnly ? 'bag-items bag-talents' : 'bag-items';
  const info = document.createElement('section');
  info.className = clickOnly ? 'bag-tooltip talent-tooltip' : 'bag-tooltip';
  info.setAttribute('popover', 'manual');
  info.setAttribute('role', 'tooltip');
  info.hidden = true;
  info.setAttribute('aria-live', 'polite');
  let selected;
  const hide = () => {
    info.hidePopover?.();
    info.hidden = true;
    selected?.setAttribute('aria-pressed', 'false');
    selected = null;
  };
  hideBagPreview = hide;
  for (const item of entries) {
    const { tier, source } = item;
    const button = document.createElement('button');
    button.type = 'button';
    button.style.setProperty('--quality', tier.color);
    button.append(item.icon(), item.name + (item.count == null ? '' : ' ×' + item.count));
    if (source) {
      const caption = document.createElement('small');
      caption.textContent = source;
      button.append(caption);
    }
    const show = () => {
      for (const cell of grid.children) cell.setAttribute('aria-pressed', String(cell === button));
      selected = button;
      info.hidden = false;
      info.style.setProperty('--quality', tier.color);
      info.replaceChildren();
      const head = document.createElement('div');
      head.className = 'bag-tooltip-head';
      const title = document.createElement('strong');
      title.textContent = item.name;
      head.append(item.icon(), title);
      const rarity = document.createElement('span');
      rarity.className = 'bag-tooltip-tier';
      rarity.textContent = tier.name + ' · ' + item.summary;
      const detail = document.createElement('p');
      detail.textContent = item.detail;
      const caption = document.createElement('small');
      caption.textContent = item.caption;
      info.append(head, rarity, caption, detail);
      info.showPopover?.();
      // 顶层浮窗使用视口坐标，不受背包滚动容器裁切。
      const anchor = button.getBoundingClientRect();
      const bounds = info.getBoundingClientRect();
      const gap = 8;
      const frame = container.closest?.('main')?.getBoundingClientRect()
        ?? { top: 0, left: 0, right: window.innerWidth, bottom: window.innerHeight };
      const x = anchor.left - frame.left >= bounds.width + gap * 2 ? anchor.left - bounds.width - gap : anchor.right + gap;
      info.style.left = Math.max(frame.left + gap, Math.min(x, frame.right - bounds.width - gap)) + 'px';
      info.style.top = Math.max(frame.top + gap, Math.min(anchor.top, frame.bottom - bounds.height - gap)) + 'px';
    };
    if (!clickOnly) {
      button.onpointerenter = event => { if (event.pointerType === 'mouse') show(); };
      button.onpointerleave = event => { if (event.pointerType === 'mouse' && selected === button) hide(); };
    }
    button.onclick = () => selected === button && (clickOnly || touchInput.matches) ? hide() : show();
    grid.append(button);
  }
  container.append(info, grid);
  container.onscroll = hide;
}

export function setupBag(cancelAim) {
  const tabs = document.querySelectorAll('#bag-tabs button');
  ui.contents.addEventListener('click', event => {
    if (!event.target.closest('.bag-items button')) hideBagPreview();
  });
  for (const tab of tabs) {
    tab.onclick = () => {
      hideBagPreview();
      bagTab = tab.dataset.tab;
      bagDirty = true;
      for (const button of tabs) button.setAttribute('aria-pressed', String(button === tab));
    };
  }
  // 鼠标点击不移动游戏的键盘焦点，背包也不切换战斗模式。
  for (const element of [ui['bag-toggle'], ui.inventory]) {
    element.addEventListener('mousedown', event => {
      if (event.target.closest('button')) event.preventDefault();
    });
  }
  ui['bag-toggle'].onclick = () => {
    hideBagPreview();
    cancelAim();
    bagDirty = true;
    ui.inventory.hidden = !ui.inventory.hidden;
  };
  ui['close-bag'].onclick = () => { hideBagPreview(); cancelAim(); ui.inventory.hidden = true; };
}

let choiceReadyAt = 0;
let confirmHeld = false;
let confirmReleases = 0;
window.addEventListener('keydown', event => {
  if (event.code === 'Space' || event.code === 'Enter') confirmHeld = true;
}, true);
window.addEventListener('keyup', event => {
  if (event.code !== 'Space' && event.code !== 'Enter') return;
  confirmHeld = false;
  confirmReleases++;
  // 阻止浏览器在新获得焦点的按钮上补发原生点击。
  if (!ui.overlay.hidden) event.preventDefault();
}, true);
window.addEventListener('blur', () => { confirmHeld = false; confirmReleases++; });

let receiptTimer;
function renderWallet(state) {
  const wallet = document.getElementById('wallet');
  wallet.hidden = !state;
  wallet.replaceChildren();
  if (!state) return;
  const balances = [
    ['coin','金币',state.gold], ['cores','星核',state.cores],
    ...['common','rare','epic','legendary'].map(key=>[key+'Shard',rarities[key].name+'碎片',state.shards[key]]),
    ['specialShard','特殊碎片',state.specialShards ?? 0]
  ];
  for (const [id,label,count] of balances) {
    const cell = document.createElement('span');
    const image = id==='coin' ? new Image(40,40) : iconElement(id);
    if (id==='coin') image.src = typeof __COIN_PNG__==='undefined' ? './assets/title/coin.png' : __COIN_PNG__;
    image.alt = label;
    cell.title = label;
    cell.append(image,String(count));
    wallet.append(cell);
  }
}

export function showPanel(title, description, options, state) {
  const upgrade = ui.actions.dataset.mode === 'upgrade';
  // 触屏互动抬手时打开商店，忽略随后落到新面板的兼容点击。
  const openingShop = ['goldShop', 'cores', 'exchange', 'machine'].includes(ui.actions.dataset.mode) && ui.overlay.hidden && touchInput.matches;
  choiceReadyAt = performance.now() + (upgrade ? 500 : openingShop ? 200 : 0);
  const releaseNeeded = confirmReleases + (confirmHeld ? 1 : 0);
  ui.abilities.hidden = ui.danger.hidden = true;
  ui.inventory.hidden = ui['bag-toggle'].hidden = ui.objective.hidden = ui.prompt.hidden = true;
  hideBagPreview();
  ui.pause.hidden = true;
  ui.headline.textContent = title;
  const market = ['goldShop','cores','exchange'].includes(ui.actions.dataset.mode);
  if (market) {
    const merchant = document.createElement('img');
    merchant.alt = '';
    merchant.src = typeof __MERCHANT_PNG__ === 'undefined' ? './assets/title/merchant.png' : __MERCHANT_PNG__;
    ui.headline.prepend(merchant);
  }
  clearTimeout(receiptTimer);
  renderWallet(market || ui.actions.dataset.mode==='machine' ? state : null);
  ui.description.textContent = description;
  const receipt = market && restReceipt(state);
  const sources = {goldShop:'休息区金币商店',cores:'星核商店',exchange:'升阶兑换'};
  if (receipt && receipt.source === sources[ui.actions.dataset.mode]) {
    const spent = receipt.source === '升阶兑换' ? state.notice.split('\n')[0] + '\n' : '';
    ui.description.textContent = spent + relics[receipt.key].name + ' +' + receipt.added + ' · 持有 ' + state.relics.get(receipt.key);
    receiptTimer = setTimeout(()=>{ ui.description.textContent=description; },receipt.until-performance.now());
  }
  ui.actions.replaceChildren();
  const scrapping = ui.actions.dataset.mode === 'machine' && options[0]?.icon;
  ui.actions.classList.toggle('scrapping', Boolean(scrapping));
  if (scrapping) {
    renderScrapper(ui.actions, options, () => performance.now() >= choiceReadyAt && confirmReleases >= releaseNeeded);
  }
  for (const option of scrapping ? [] : options) {
    const { label, detail, color, tier, icon, select, disabled = false } = option;
    const button = document.createElement('button');
    button.type = 'button';
    button.disabled = disabled;
    if (market && option.preferred && !disabled) button.dataset.preferred = 'true';
    if (upgrade && option.talent) {
      drawTalentCard(button, option.talent, option.rank, tier, option.characterId);
    } else {
      if (tier) {
        button.className = 'upgrade-card';
        button.style.setProperty('--tier', tier.color);
        const badge = document.createElement('span');
        badge.className = 'rarity';
        badge.textContent = tier.name;
        button.append(badge);
      }
      if (icon) button.append(iconElement(icon));
      const name = document.createElement('strong');
      if (color) name.style.color = color;
      name.textContent = label;
      button.append(name);
      if (option.benefit) {
        for (const type of ['benefit', 'penalty']) {
          const line = document.createElement('small');
          line.className = type;
          line.textContent = option[type];
          button.append(line);
        }
      }
      if (detail) {
        const caption = document.createElement('small');
        if (market && detail.includes('星核')) {
          const [cost, hint] = detail.split('星核');
          const core = iconElement('cores');
          core.className = 'refresh-core';
          core.alt = '';
          caption.append(cost + '星核', core, hint);
        } else {
          caption.textContent = detail;
        }
        button.append(caption);
      }
    }
    if (market && option.price) {
      if (icon) {
        const owned = document.createElement('span');
        owned.className = 'market-held';
        owned.textContent = '持有 ×' + (state.relics.get(icon) ?? 0);
        button.append(owned);
      }
      for (const field of ['quota','price']) {
        if (!option[field]) continue;
        const tag = document.createElement('span');
        tag.className = 'market-' + field;
        tag.textContent = option[field];
        button.append(tag);
      }
    }
    button.addEventListener('click', event => {
      // 弹窗出现前的按键必须先松开，同时给玩家短暂的读牌时间。
      if (performance.now() < choiceReadyAt || confirmReleases < releaseNeeded) {
        event.preventDefault();
        return;
      }
      select();
    });
    ui.actions.append(button);
  }
  ui.overlay.hidden = false;
  ui.controls.textContent = touchInput.matches ? '' : 'WASD 或方向键选择 · 空格确认';
  const initial = ui.actions.querySelector('[data-preferred], [aria-pressed="true"]') ?? ui.actions.querySelector('button:not(:disabled)');
  initial?.focus({ preventScroll: true });
  if (scrapping) initial?.scrollIntoView({ block:'nearest' });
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
  if (performance.now() < choiceReadyAt) return;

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

export function hidePanel(state) {
  const skills = state.shooter ? 'E 翻滚 · R 装填' : 'E / R 松开施放 · 右键取消';
  ui.controls.textContent = touchInput.matches ? '' : `WASD 移动 · 左键瞄准 · ${skills} · 空格互动 · Esc 暂停`;
  ui['bag-toggle'].hidden = ui.objective.hidden = false;
  ui.overlay.hidden = true;
  ui.pause.hidden = false;
}

export function onPause(listener) {
  ui.pause.addEventListener('click', listener);
}
