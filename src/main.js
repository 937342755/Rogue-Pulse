import { portraitReady } from './ui/home/titleArt.js';
import { showExchange } from './shops/exchange.js';
import { abyssPreview } from './items/specialItems.js';
import { renderGrowth } from './progression/growth.js';
import { normalPicks } from './progression/runTalents.js';
import { showGoldShop } from './shops/goldShop.js';
import { coreRefreshCost } from './shops/starEconomy.js';
import { loadRun, saveRun, clearRun } from './core/runSave.js';
import { showMachine } from './shops/machines.js';
import { setupDisplay } from './ui/display.js';
import { buyWithCores, refreshShop, settleCores } from './shops/economy.js';
import { bindAim, resetAim } from './ui/aim.js';
import { kits } from './characters/skills.js';
import { cast } from './combat/skills.js';
import { campaign, difficulties, viewport } from './core/balance.js';
import { openCatalog } from './ui/catalogView.js';
import { openBestiary } from './ui/bestiary.js';
import { preloadItems } from './items/itemIcons.js';
import { interact } from './world/expedition.js';
import { characters, defaultCharacter, playableCharacters } from './characters/roster.js';
import { rarities, specialRarities, relics, talentRules, talents } from './items/definitions.js';
import { shooterRules } from './characters/scout/rules.js';
import { weaponTypes } from './combat/weaponTypes.js';
import { createRound, update } from './combat/combat.js';
import { runTalents } from './characters/scout/talents.js';
import { advanceLevels } from './progression/progression.js';
import { forgeMenuItem, skillMenuItem } from './shops/forge.js';
import { draw } from './render/render.js';
import { drawTitle } from './ui/home/title.js';
import { awaken, loadProgress, saveProgress } from './core/save.js';
import { bindAimButtons, bindJoystick, touchInput } from './ui/touch.js';
import { formatTime, handleChoiceKey, hidePanel, onPause, setupBag, showPanel, syncHud } from './ui/ui.js';

const ctx = document.querySelector('#game').getContext('2d');
preloadItems();
ctx.canvas.width = viewport.width;
ctx.canvas.height = viewport.height;
const keys = new Set();
const movementKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];
const joystick = bindJoystick(document.getElementById('joystick'));
const progress = loadProgress();
let saveAvailable = true;
// 局外成长跨局保留，战斗状态会在每次开局时重新创建。
const restoredRound = loadRun();
let state = restoredRound ?? createRound(progress);
let mode = 'menu';
// 当前战局保留在页面内，首页和图鉴期间不推进时间。
let hasActiveRound = !!restoredRound;
let selectedCharacter = defaultCharacter;
let difficultyBack = showMenu;
const solo = playableCharacters.length === 1;

function enterPanel(nextMode, title, description, options) {
  resetTouchAim();
  resetAim(state);
  joystick.reset();
  mode = nextMode;
  document.getElementById('actions').dataset.mode = mode;
  document.getElementById('catalog').hidden = mode !== 'catalog';
  keys.clear();
  showPanel(title, description, options, state);
}

function resume() {
  mode = 'playing';
  hidePanel(state);
}

function start(difficulty) {
  state = createRound(progress, selectedCharacter, difficulty);
  hasActiveRound = true;
  saveRun(state);
  keys.clear();
  syncHud(state);
  resume();
}

function pause() {
  saveRun(state);
  enterPanel('paused', `已暂停`, '', [
    { label: '继续游戏', select: resume },
    { label: '回到首页', select: showMenu }
  ]);
}

function newGame() {
  const choose = solo ? () => showDifficulty() : showCharacters;
  if (!hasActiveRound) return choose();
  enterPanel('newgame', '开始新游戏？', '新开一局会替换当前未结束的战局。', [
    { label: '返回首页', select: showMenu },
    { label: '选择新游戏', select: choose }
  ]);
}

function showMenu() {
  if (hasActiveRound) saveRun(state);
  enterPanel('menu', '失序脉冲', touchInput.matches ? '摇杆移动 · 轻点操作　 /　 v0.1.1' : 'WASD 移动 / 选择　 ·　 空格确认　 /　 v0.2.1',
    [...(hasActiveRound ? [{ label: '继续游戏', detail: `第 ${state.floor} 层 · Lv.${state.level} · ${formatTime(Math.floor(state.elapsed))}`, select: resume }] : []),
      ...(!hasActiveRound ? [{ label: '新游戏', select: newGame }] : []),
      { label: '局外成长', select: solo ? () => showGrowth(defaultCharacter) : showTalents },
      { label: '道具图鉴', select: showCatalog },
      { label: '怪物图鉴', select: showBestiary },
      ...(hasActiveRound ? [{ label: '新游戏', select: newGame }] : [])]);
  document.getElementById('actions').dataset.saved = String(hasActiveRound);
}

let catalogKey;
function showBestiary() {
  enterPanel('catalog', '怪物图鉴', '', []);
  catalogKey = openBestiary(showMenu);
}

function showCatalog() {
  enterPanel('catalog', '道具图鉴', '', []);
  catalogKey = openCatalog(showMenu);
}

function showDifficulty(nextCycle = false) {
  difficultyBack = nextCycle ? resume : solo ? showMenu : showCharacters;
  const percent = value => Math.round(value * 100) + '%';
  const options = Object.values(difficulties).map(difficulty => ({
    label: difficulty.name,
    detail: `生命 ${percent(difficulty.health)}\n伤害 ${percent(difficulty.damage)}\n移速 ${percent(difficulty.speed)}`,
    select: () => {
      if (!nextCycle) return start(difficulty);
      interact(state, { nextDifficulty: difficulty });
      resume();
    }
  }));
  const title = nextCycle ? `第 ${state.cycle + 1} 周目难度` : '选择难度';
  enterPanel('difficulty', title, '敌人属性倍率 · 每个周目都可以重新选择', [
    ...options, { label: '返回', select: difficultyBack }
  ]);
}

function showCharacters() {
  const options = playableCharacters.map(id => [id, characters[id]]).map(([id, character]) => ({
    label: character.name,
    color: character.color,
    detail: [
      `${character.maxHp} 生命 · ${weaponTypes[character.attack].name}`,
      character.passive, `E ${kits[id].e.name} · R ${kits[id].r.name}`, kits[id].traits[progress.heroes[id].active]?.[0]
    ].filter(Boolean).join('\n'),
    select: () => {
      selectedCharacter = id;
      showDifficulty();
    }
  }));
  enterPanel('characters', '选择角色', '升级选择天赋，探索搜集遗物',
    [...options, { label: '返回', select: showMenu }]);
}

function showTalents() {
  const options = playableCharacters.map(id => [id, characters[id]]).map(([id, hero]) => ({
    label: hero.name, color: hero.color,
    detail: kits[id].traits[progress.heroes[id].active]?.[0] ?? '未装备觉醒',
    select: () => showGrowth(id)
  }));
  enterPanel('characters', '局外成长', '成长点 ' + progress.points + ' · 各角色独立培养',
    [...options, { label: '返回', select: showMenu }]);
}

let trainingBack = showMenu;

function trainingValue(id, key) {
  const hero = progress.heroes[id];
  const character = characters[id];
  const talent = talents[key];
  const trait = kits[id].traits[hero.active]?.[2] ?? {};
  const total = (talent.base ?? 0) + hero[key] * talent.value + (character.effects[talent.effect] ?? 0) + (trait[talent.effect] ?? 0);
  const number = value => Number(value.toFixed(2));
  if (key === 'health') return character.maxHp + hero[key] * talent.value;
  if (['defense', 'armorPenetration', 'skillHaste'].includes(key)) return number(total);
  if (key === 'speed') return number(character.speed * (1 + total));
  if (key === 'range' && id === 'scout') return number(shooterRules.range * (1 + total) / 40) + ' 格';
  if (key === 'critDamage') return number(150 + total * 100) + '%';
  if (key === 'healing') return number(100 + total * 100) + '%';
  return number(total * 100) + '%';
}

function showGrowth(id) {
  trainingBack = solo ? showMenu : showTalents;
  enterPanel('growth', characters[id].name + ' · 局外成长', '', []);
  renderGrowth(progress, id, trainingValue, trainingBack);
}
function showAwakening(id) {
  const hero = progress.heroes[id];
  trainingBack = () => showGrowth(id);
  const save = () => {
    saveAvailable = saveProgress(progress);
    showAwakening(id);
  };
  const traits = kits[id].traits.map(([name, detail], index) => {
    const owned = hero.unlocked.includes(index);
    const active = hero.active === index;
    const action = active ? '已装备' : owned ? '切换' : talentRules.awakeningCost + ' 点解锁';
    return {
      label: name + ' · ' + action, color: active ? '#ffda82' : characters[id].color, detail,
      disabled: active || (!owned && progress.points < talentRules.awakeningCost),
      select: () => { if (awaken(progress, id, index)) save(); }
    };
  });
  const info = `成长点 ${progress.points} · 已解锁的觉醒可免费切换`;
  enterPanel('training', characters[id].name + ' · 天赋觉醒', info + (saveAvailable ? '' : ' · 暂存于当前页面'),
    [...traits, { label: '返回', select: trainingBack }]);
}

function finish(won = false) {
  clearRun();
  hasActiveRound = false;
  const seconds = Math.floor(state.elapsed);
  const reward = settleCores(state, progress);
  progress.best = Math.max(progress.best, seconds);
  saveAvailable = saveProgress(progress);
  enterPanel('finished', won ? '远征通关' : '本轮结束', `存活 ${formatTime(seconds)} · 击倒 ${state.kills} · 剩余 ${reward} 星核 → ${reward} 成长点`,
    [{ label: '再来一局', select: () => showDifficulty() },
      ...(playableCharacters.length > 1 ? [{ label: '更换角色', select: showCharacters }] : []),
      { label: '局外成长', select: solo ? () => showGrowth(defaultCharacter) : showTalents }, { label: '主菜单', select: showMenu }]);
}

function showCoreShop() {
  const products = state.coreStock.map(item => {
    const held = state.relics.get(item.key) ?? 0;
    const next = held + 1;
    const [benefit, penalty] = item.key ? abyssPreview(item.key, next) : [];
    const price = campaign.cores.specialCost;
    return {
      icon: item.key ?? undefined, label: item.sold ? '已兑换 · 槽位锁定' : relics[item.key].name,
      tier: specialRarities.abyss,
      benefit: !item.sold && benefit, penalty: !item.sold && penalty,
      price: item.sold ? relics[item.legacyKey ?? item.key]?.name ?? '已兑换'
        : price + ' 特殊碎片' + (state.specialShards < price ? ' · 不足' : '') + (held ? ' · 第' + next + '件' : ''),
      disabled: item.sold || state.specialShards < price,
      select: () => { if (buyWithCores(state, item)) showCoreShop(); }
    };
  });
  const cost=coreRefreshCost(state,state.coreRefreshes ?? 0);
  enterPanel('cores', '星核商店', '深渊不可移除 · 显示叠加后效果',
    [...products, {label:'刷新商品',detail:cost+' 星核',
      disabled:state.cores<cost || !state.coreStock.some(item=>!item.sold),
      select:()=>{if(refreshShop(state))showCoreShop();}}, { label: '离开', select: resume }]);
  saveRun(state);
}

function showForge() {
  const weapons = Object.keys(state.weapons).map(key =>
    forgeMenuItem(state, key, weaponTypes[key].name, showForge, enterPanel)
  );
  enterPanel('forge', '战斗工坊', '持有 ' + state.gold + ' 金币 · 普攻 3 级选分支、5 级觉醒，技能 4 级满级', [
    ...weapons, ...['e', 'r'].map(key => skillMenuItem(state, key, showForge)), { label: '离开', select: resume }
  ]);
}

function tick(step) {
  const phase = state.phase;
  update(state, progress, keys, step, joystick.movement);
  if (phase !== state.phase) resetTouchAim();
  if (state.phase === 'rest' && state.floor === campaign.floors.length && state.cleared !== state.cycle) {
    state.cleared = state.cycle;
    enterPanel('victory', `第 ${state.cycle} 周目通关`, `现在结算可获得 ${state.cores} 成长点。继续挑战则保留星核和装备，进入休息区。`, [
      { label: '结算远征', select: () => finish(true) },
      { label: '继续挑战', select: resume }
    ]);
    return;
  }
  if (!state.player.hp) {
    finish();
    return;
  }
  checkUpgrade();
}

function checkUpgrade() {
  const talent = advanceLevels(state);
  if (!talent) return;
  const choices = talent.choices.map(({ key, rank, label, detail, tier, apply }) => ({
    label, detail, tier, talent: runTalents[key], rank, characterId: state.characterId,
    select: () => {
      apply();
      resume();
      checkUpgrade();
    }
  }));
  const routes = {};
  for (const { key } of state.picks) {
    const route = runTalents[key].route;
    routes[route] = (routes[route] ?? 0) + 1;
  }
  const invested = Object.entries(routes).map(([route, count]) => route + ' ×' + count).join('　');
  const hint = talent.kind === 'red' ? '第三层通关奖励 · 三条路线任选其一 · 本局限一项'
    : talent.choices.some(c => c.tier === rarities.legendary)
    ? invested + '　·　传说本局限选一项'
    : invested || '全路线随机 · 无前置要求';
  enterPanel('upgrade', talent.kind === 'red' ? '选择核心' : '选择天赋', hint, choices);
  const headline = document.getElementById('headline');
  headline.dataset.level = 'Lv.' + state.level;
  headline.dataset.step = talent.kind === 'red' ? '通关奖励' : '第 ' + (normalPicks(state) + 1) + ' 次';
}

function interactNearby() {
  const phase = state.phase;
  const action = interact(state);
  if (phase !== 'rest' && state.phase === 'rest') checkUpgrade();
  if (phase !== state.phase) resetTouchAim();
  if (action?.kind === 'scrapper' || action?.kind === 'printer') showMachine(state, action, (...args) => { saveRun(state); enterPanel(...args); }, resume);
  if (action === 'chooseDifficulty') showDifficulty(true);
  if (action === 'cores') showCoreShop();
  if (action === 'shardShop') showExchange(state, (...args) => { saveRun(state); enterPanel(...args); }, resume);
  if (action === 'goldShop') showGoldShop(state, (...args) => { saveRun(state); enterPanel(...args); }, resume);
  if (action === 'forge') showForge();
}

window.addEventListener('keydown', event => {
  if (document.getElementById('boot-screen')) return;
  if (portrait.matches) return;
  if (event.code === 'Escape' && !event.repeat) {
    if (mode === 'playing' && !document.getElementById('inventory').hidden) document.getElementById('close-bag').click();
    else if (mode === 'playing') pause();
    else if (mode === 'machine' || mode === 'cores' || mode === 'goldShop' || mode === 'paused' || mode === 'forge' || mode === 'exchange') resume();
    else if (mode === 'difficulty') difficultyBack();
    else if (mode === 'growth' || mode === 'training') trainingBack();
    else if (mode === 'characters') showMenu();
    else if (mode === 'catalog') showMenu();
    else if (mode === 'newgame') showMenu();
    return;
  }
  if (mode !== 'playing') {
    if (mode === 'catalog') return catalogKey(event);
    handleChoiceKey(event);
    return;
  }
  if (event.code === 'KeyE' || event.code === 'KeyR') {
    const key = event.code === 'KeyE' ? 'e' : 'r';
    if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey &&
        canAim() && !state.preview && !state.cooldowns[key]) {
      if (state.shooter) cast(state, key);
      else state.preview = key;
    }
    return;
  }
  if (event.code === 'Space') {
    event.preventDefault();
    if (!event.repeat && canInteract()) interactNearby();
    return;
  }
  if (movementKeys.includes(event.code)) {
    event.preventDefault();
    keys.add(event.code);
  }
});
function canInteract() {
  return mode === 'playing' && document.getElementById('inventory').hidden;
}

function canAim() {
  return canInteract() && state.phase !== 'rest';
}

window.addEventListener('keyup', event => {
  keys.delete(event.code);
  const key = state.preview;
  if (!key || state.touchPreview || event.code !== 'Key' + key.toUpperCase()) return;
  state.preview = null;
  if (canAim()) cast(state, key);
});
function clearInput() {
  keys.clear();
  joystick.reset();
  resetTouchAim();
  resetAim(state);
}
window.addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearInput();
});
touchInput.addEventListener('change', clearInput);

function activateTouchAction(key) {
  if (key === 'interact') {
    if (canInteract()) interactNearby();
  } else if (canAim() && !state.preview) cast(state, key);
}

function startTouchAim(key) {
  if (key === 'interact') {
    if (!canInteract()) return;
    return {
      move(offset) { if (canAim()) state.aim = offset; },
      end(dragged, cancelled) {
        if (dragged) state.aim = null;
        else if (!cancelled) activateTouchAction(key);
      }
    };
  }
  if (!canAim() || state.preview || state.cooldowns[key]) return;
  if (state.shooter) return { move() {}, end(_dragged, cancelled) { if (!cancelled) activateTouchAction(key); } };
  state.preview = key;
  state.touchPreview = true;
  return {
    move(offset) { state.touchSkillAim = offset; },
    end(_dragged, cancelled) {
      if (state.touchPreview && state.preview === key && !cancelled && canAim()) cast(state, key);
      if (state.touchPreview) state.preview = null;
      state.touchPreview = false;
      state.touchSkillAim = null;
    }
  };
}

const resetTouchAim = bindAimButtons(document.querySelector('.touch-actions'), startTouchAim, activateTouchAction);
const portrait = setupDisplay(clearInput);
bindAim(ctx.canvas, () => state, canAim);
onPause(pause);
setupBag(() => {
  keys.clear();
  joystick.reset();
  resetTouchAim();
  resetAim(state);
});

let previousTime = null;
let lastRunSave = 0;
window.addEventListener('pagehide', () => { if (hasActiveRound) saveRun(state); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && hasActiveRound) saveRun(state);
});
let pressureAudio;
window.addEventListener('pointerdown', enablePressureSound);
window.addEventListener('keydown', enablePressureSound);

function enablePressureSound() {
  if (!window.AudioContext) return;
  pressureAudio ??= new window.AudioContext();
  if (pressureAudio.state === 'suspended') pressureAudio.resume().catch(() => {});
}

function playPressureSound() {
  if (pressureAudio?.state !== 'running') return;
  const now = pressureAudio.currentTime;
  const tone = pressureAudio.createOscillator();
  const volume = pressureAudio.createGain();
  tone.frequency.setValueAtTime(650, now);
  tone.frequency.exponentialRampToValueAtTime(1050, now + 0.045);
  volume.gain.setValueAtTime(0.045, now);
  volume.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  tone.connect(volume).connect(pressureAudio.destination);
  tone.start(now);
  tone.stop(now + 0.09);
}

function frame(now) {
  if (hasActiveRound && now - lastRunSave > 10000) {
    saveRun(state);
    lastRunSave = now;
  }
  // 将慢帧拆成小步，降低子弹穿过敌人却未命中的概率。
  let remaining = previousTime === null ? 0 : Math.min(0.1, (now - previousTime) / 1000);
  previousTime = now;
  const shooter = state.shooter;
  const breaks = shooter?.breaks;
  while (!portrait.matches && mode === 'playing' && document.getElementById('inventory').hidden && remaining > 0) {
    const step = Math.min(1 / 60, remaining);
    tick(step);
    remaining -= step;
  }
  if (shooter && shooter.breaks > breaks) playPressureSound();
  syncHud(state);
  if (mode === 'menu') drawTitle(now);
  else if (mode !== 'catalog') draw(ctx, state);
  requestAnimationFrame(frame);
}

syncHud(state);
if (location.hash === '#catalog') showCatalog();
else showMenu();
requestAnimationFrame(frame);

export const ready = portraitReady.then(() => {
  if (mode === 'menu') drawTitle(performance.now(), true);
});
