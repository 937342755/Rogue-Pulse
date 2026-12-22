import { showMachine } from './machines.js';
import { setupDisplay } from './display.js';
import { buyWithCores, refreshShop, settleCores } from './economy.js';
import { bindAim, resetAim } from './aim.js';
import { kits } from './data/skills.js';
import { cast } from './skills.js';
import { showExchange } from './exchange.js';
import { campaign, difficulties, viewport } from './data/balance.js';
import { categories, renderCatalog } from './catalog.js';
import { interact } from './expedition.js';
import { characters, defaultCharacter, playableCharacters } from './data/characters.js';
import { rarities, relics, talentRules, talents, trainingGroups } from './data/progression.js';
import { shooterRules } from './data/shooter.js';
import { weaponTypes } from './data/weapons.js';
import { createRound, update } from './combat.js';
import { draftRules, runTalents } from './data/runTalents.js';
import { advanceLevels } from './progression.js';
import { forgeMenuItem, skillMenuItem } from './forge.js';
import { draw } from './render.js';
import { drawTitle } from './title.js';
import { awaken, train, refundTraining, loadProgress, saveProgress } from './save.js';
import { bindAimButtons, bindJoystick, touchInput } from './touch.js';
import { formatTime, handleChoiceKey, hidePanel, onPause, setupBag, showPanel, syncHud } from './ui.js';

const ctx = document.querySelector('#game').getContext('2d');
setupDisplay();
ctx.canvas.width = viewport.width;
ctx.canvas.height = viewport.height;
const keys = new Set();
const movementKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];
const joystick = bindJoystick(document.getElementById('joystick'));
const progress = loadProgress();
let saveAvailable = true;
// 局外成长跨局保留，战斗状态会在每次开局时重新创建。
let state = createRound(progress);
let mode = 'menu';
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
  showPanel(title, description, options);
}

function resume() {
  mode = 'playing';
  hidePanel(state);
}

function start(difficulty) {
  state = createRound(progress, selectedCharacter, difficulty);
  keys.clear();
  syncHud(state);
  resume();
}

function pause() {
  const summary = [state.character.passive, ...['e', 'r'].map(key => key.toUpperCase() + ' · ' + state.kit[key].name + ' · ' + state.kit[key].detail), state.trait ? state.trait[0] + ' · ' + state.trait[1] : '未装备局外觉醒', ...Object.entries(state.talentRanks).map(([key, rank]) => `${runTalents[key].name}  ${rank} 级`)];
  enterPanel('paused', `${state.character.name} · 已暂停`, summary.join('\n'), [{ label: '继续', select: resume }]);
}

function showMenu() {
  enterPanel('menu', '失序脉冲', touchInput.matches ? '左侧摇杆移动 · 轻点按钮施放技能' : 'W A S D  选择　 /　 空格  确认',
    [{ label: '开始游戏', select: solo ? () => showDifficulty() : showCharacters },
      { label: '局外成长', select: solo ? () => showGrowth(defaultCharacter) : showTalents },
      { label: '道具图鉴', select: showCatalog }]);
}

function showCatalog() {
  const options = Object.entries(categories).map(([id, label]) => ({
    label, select: () => filterCatalog(id)
  }));
  enterPanel('catalog', '道具图鉴', '', [...options, { label: '返回', select: showMenu }]);
  document.getElementById('controls').textContent = touchInput.matches ? '' : 'WASD 选择 · 空格确认 · 滚轮或 PgUp / PgDn 翻阅 · Esc 返回';
  filterCatalog('all');
}

function filterCatalog(category) {
  const count = renderCatalog(category);
  const buttons = document.getElementById('actions').children;
  Object.keys(categories).forEach((key, index) => buttons[index].setAttribute('aria-pressed', String(key === category)));
  const source = category === 'talents' ? `每 ${draftRules.interval} 级三选一 · 传说限选一项` : category === 'all' || ['common', 'rare', 'epic', 'legendary'].includes(category)
    ? '探索、击杀、商店或打印获得 · 可叠加' : '显示基础数值';
  document.getElementById('description').textContent = `${categories[category]} · ${count} 项 · ${source}`;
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
  const total = hero[key] * talent.value + (character.effects[talent.effect] ?? 0) + (trait[talent.effect] ?? 0);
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
  const hero = progress.heroes[id];
  trainingBack = solo ? showMenu : showTalents;
  const modules = Object.entries(trainingGroups).map(([name, keys]) => ({
    label: name, detail: keys.map(key => talents[key].name + '  ' + trainingValue(id, key)).join('\n'),
    select: () => showTrainingGroup(id, name)
  }));
  enterPanel('growth', characters[id].name + ' · 局外成长', `可用 ${progress.points} 点 · 每级 ${talentRules.cost} 点`, [
    ...modules,
    // { label: '角色觉醒', select: () => showAwakening(id) },
    { label: '全部洗点', disabled: !Object.keys(talents).some(key => hero[key]), select: () => {
      for (const key of Object.keys(talents)) while (refundTraining(progress, id, key)) {}
      saveAvailable = saveProgress(progress);
      showGrowth(id);
    } },
    { label: '返回', select: trainingBack }
  ]);
}

function showTrainingGroup(id, name) {
  trainingBack = () => showGrowth(id);
  const options = trainingGroups[name].map(key => ({
    label: `${talents[key].name} · ${trainingValue(id, key)}`,
    detail: `Lv.${progress.heroes[id][key]}/${talents[key].maxLevel} · 每级 ${talents[key].detail}`,
    select: () => showTrainingStat(id, name, key)
  }));
  enterPanel('training', name, `可用 ${progress.points} 点`, [...options, { label: '返回', select: trainingBack }]);
}

function showTrainingStat(id, group, key) {
  const talent = talents[key];
  const level = progress.heroes[id][key];
  trainingBack = () => showTrainingGroup(id, group);
  const change = action => () => {
    if (action(progress, id, key)) saveAvailable = saveProgress(progress);
    showTrainingStat(id, group, key);
  };
  enterPanel('training', talent.name, `当前 ${trainingValue(id, key)} · Lv.${level}/${talent.maxLevel} · 可用 ${progress.points} 点`, [
    { label: `升级 · ${talentRules.cost} 点`, disabled: level >= talent.maxLevel || progress.points < talentRules.cost, select: change(train) },
    { label: '退一级', disabled: !level, select: change(refundTraining) },
    { label: '返回', select: trainingBack }
  ]);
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
  const products = state.coreStock.map(item => ({
    label: relics[item.key].name,
    tier: rarities[item.tier],
    detail: relics[item.key].detail + '\n' + (item.sold ? '已售罄' : item.cost + ' 星核'),
    disabled: item.sold || state.cores < item.cost,
    select: () => { if (buyWithCores(state, item)) showCoreShop(); }
  }));
  enterPanel('cores', '星核商店', `持有 ${state.cores} 星核 · 每件限购一次 · 结算时每枚剩余星核换 1 成长点`,
    [...products, { label: '离开', select: resume }]);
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
  const choices = talent.choices.map(({ label, detail, tier, apply }) => ({
    label, detail, tier,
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
  const hint = talent.choices.some(c => c.tier === rarities.legendary)
    ? invested + '　·　传说本局限选一项'
    : invested ? invested + '　·　' + (state.picks.length + 1) + ' / ' + draftRules.maxPicks + ' 次选择'
      : '选择起手天赋 · 可混搭 · 同路线投入两次，第二层起可选史诗';
  enterPanel('upgrade', `Lv.${state.level} · 局内天赋`, hint, choices);
}

function interactNearby() {
  const phase = state.phase;
  const action = interact(state);
  if (phase !== state.phase) resetTouchAim();
  if (action?.kind === 'scrapper' || action?.kind === 'printer') showMachine(state, action, enterPanel, resume);
  if (action?.kind === 'exchange') showExchange(state, action, enterPanel, resume);
  if (action === 'chooseDifficulty') showDifficulty(true);
  if (action === 'cores') showCoreShop();
  if (action === 'forge') showForge();
}

window.addEventListener('keydown', event => {
  if (event.code === 'Escape' && !event.repeat) {
    if (mode === 'playing' && !document.getElementById('inventory').hidden) document.getElementById('close-bag').click();
    else if (mode === 'playing') pause();
    else if (mode === 'machine' || mode === 'cores' || mode === 'paused' || mode === 'forge' || mode === 'exchange') resume();
    else if (mode === 'difficulty') difficultyBack();
    else if (mode === 'growth' || mode === 'training') trainingBack();
    else if (mode === 'characters') showMenu();
    else if (mode === 'catalog') showMenu();
    return;
  }
  if (mode !== 'playing') {
    if (mode === 'catalog' && ['PageUp', 'PageDown'].includes(event.code)) {
      event.preventDefault();
      const list = document.getElementById('catalog');
      list.scrollTop += list.clientHeight * (event.code === 'PageUp' ? -1 : 1);
      return;
    }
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
    if (!event.repeat) interactNearby();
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
bindAim(ctx.canvas, () => state, canAim);
onPause(pause);
setupBag(() => {
  keys.clear();
  joystick.reset();
  resetTouchAim();
  resetAim(state);
});

let previousTime = null;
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
  // 将慢帧拆成小步，降低子弹穿过敌人却未命中的概率。
  let remaining = previousTime === null ? 0 : Math.min(0.1, (now - previousTime) / 1000);
  previousTime = now;
  const shooter = state.shooter;
  const breaks = shooter?.breaks;
  while (mode === 'playing' && document.getElementById('inventory').hidden && remaining > 0) {
    const step = Math.min(1 / 60, remaining);
    tick(step);
    remaining -= step;
  }
  if (shooter && shooter.breaks > breaks) playPressureSound();
  syncHud(state);
  if (mode === 'menu') drawTitle(now);
  else draw(ctx, state);
  requestAnimationFrame(frame);
}

syncHud(state);
showMenu();
requestAnimationFrame(frame);
