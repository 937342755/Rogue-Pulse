import { showMachine } from './machines.js';
import { buyWithCores, refreshShop, settleCores } from './economy.js';
import { bindAim, resetAim } from './aim.js';
import { kits } from './data/skills.js';
import { cast } from './skills.js';
import { showExchange } from './exchange.js';
import { campaign, difficulties, viewport } from './data/balance.js';
import { categories, renderCatalog } from './catalog.js';
import { interact } from './expedition.js';
import { characters, defaultCharacter, playableCharacters } from './data/characters.js';
import { rarities, relics, talentRules, talents } from './data/progression.js';
import { weaponTypes } from './data/weapons.js';
import { createRound, update } from './combat.js';
import { advanceLevels } from './progression.js';
import { forgeMenuItem, skillMenuItem } from './forge.js';
import { draw } from './render.js';
import { awaken, train, loadProgress, saveProgress } from './save.js';
import { bindAimButtons, bindJoystick, touchInput } from './touch.js';
import { formatTime, handleChoiceKey, hidePanel, onPause, setupBag, showPanel, syncHud } from './ui.js';

const ctx = document.querySelector('#game').getContext('2d');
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
  hidePanel();
}

function start(difficulty) {
  state = createRound(progress, selectedCharacter, difficulty);
  keys.clear();
  syncHud(state);
  resume();
}

function pause() {
  const summary = [state.character.passive, ...['e', 'r'].map(key => key.toUpperCase() + ' · ' + state.kit[key].name + ' · ' + state.kit[key].detail), state.trait ? state.trait[0] + ' · ' + state.trait[1] : '未装备局外觉醒', ...state.picks.map(pick => `${pick.name} · ${pick.detail}`)];
  enterPanel('paused', `${state.character.name} · 已暂停`, summary.join('\n'), [{ label: '继续', select: resume }]);
}

function showMenu() {
  const controls = touchInput.matches ? '左侧摇杆移动。轻点 E / R 自动施放，拖动瞄准。轻点「互动」拾取，拖动接管普攻。'
    : '左键按住瞄准，松开自动。按住 E / R 预览，松开释放，右键取消。';
  enterPanel('menu', '六层远征', controls + '绿点回收、紫点打印。到红点开启信标，击败首领并完成充能。',
    [{ label: '开始游戏', select: showCharacters }, { label: '局外成长', select: showTalents }, { label: '道具图鉴', select: showCatalog }]);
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
  const source = category === 'all' || ['common', 'rare', 'epic', 'legendary'].includes(category)
    ? '探索、击杀、商店或打印获得 · 可叠加' : '显示基础数值';
  document.getElementById('description').textContent = `${categories[category]} · ${count} 项 · ${source}`;
}

function showDifficulty(nextCycle = false) {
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
    ...options, { label: '返回', select: nextCycle ? resume : showCharacters }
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
  enterPanel('characters', '选择角色', campaign.relicBuild ? '通过宝箱、商店与打印机改变普攻和技能' : '5、15、30 级从随机出现的两项天赋中选一项',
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

function showGrowth(id) {
  const hero = progress.heroes[id];
  const save = () => {
    saveAvailable = saveProgress(progress);
    showGrowth(id);
  };
  const stats = Object.entries(talents).map(([key, talent]) => {
    const level = hero[key];
    const cost = talentRules.baseCost + level * talentRules.costPerLevel;
    const full = level >= talentRules.maxLevel;
    return {
      label: `${talent.name} Lv.${level}`,
      detail: talent.detail + (full ? ' · 已满' : ' · ' + cost + ' 点'),
      disabled: full || progress.points < cost,
      select: () => { if (train(progress, id, key)) save(); }
    };
  });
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
  const info = `成长点 ${progress.points} · 属性上限 5 级 · 觉醒三选一，已解锁可免费切换`;
  enterPanel('growth', characters[id].name + ' · 天赋觉醒', info + (saveAvailable ? '' : ' · 暂存于当前页面'),
    [...stats, ...traits, { label: '返回', select: showTalents }]);
}

function finish(won = false) {
  const seconds = Math.floor(state.elapsed);
  const reward = settleCores(state, progress);
  progress.best = Math.max(progress.best, seconds);
  saveAvailable = saveProgress(progress);
  enterPanel('finished', won ? '远征通关' : '本轮结束', `存活 ${formatTime(seconds)} · 击倒 ${state.kills} · 剩余 ${reward} 星核 → ${reward} 成长点`,
    [{ label: '再来一局', select: () => showDifficulty() }, { label: '更换角色', select: showCharacters },
      { label: '局外成长', select: showTalents }, { label: '主菜单', select: showMenu }]);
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
  const choices = talent.choices.map(({ label, detail, apply }) => ({
    label, detail,
    select: () => {
      apply();
      resume();
      checkUpgrade();
    }
  }));
  enterPanel('upgrade', state.character.name + ' · ' + state.level + ' 级天赋', '随机二选一 · 触发 12 秒爆发，伤害 +50%，攻速 +30%。', choices);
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
    if (mode === 'playing') pause();
    else if (mode === 'machine' || mode === 'cores' || mode === 'paused' || mode === 'forge' || mode === 'exchange') resume();
    else if (mode === 'growth') showTalents();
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
        canAim() && !state.preview && !state.cooldowns[key]) state.preview = key;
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
  joystick.reset();
  resetTouchAim();
  resetAim(state);
});

let previousTime = null;
function frame(now) {
  // 将慢帧拆成小步，降低子弹穿过敌人却未命中的概率。
  let remaining = previousTime === null ? 0 : Math.min(0.1, (now - previousTime) / 1000);
  previousTime = now;
  while (mode === 'playing' && remaining > 0) {
    const step = Math.min(1 / 60, remaining);
    tick(step);
    remaining -= step;
  }
  syncHud(state);
  draw(ctx, state);
  requestAnimationFrame(frame);
}

syncHud(state);
showMenu();
requestAnimationFrame(frame);
