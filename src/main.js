import { viewport } from './data/balance.js';
import { characters, defaultCharacter } from './data/characters.js';
import { talentRules, talents } from './data/progression.js';
import { weaponTypes } from './data/weapons.js';
import { createRound, update } from './combat.js';
import { getLevelUp } from './progression.js';
import { draw } from './render.js';
import { loadProgress, saveProgress } from './save.js';
import { formatTime, handleChoiceKey, hidePanel, onPause, showPanel, syncHud } from './ui.js';

const ctx = document.querySelector('#game').getContext('2d');
ctx.canvas.width = viewport.width;
ctx.canvas.height = viewport.height;
const keys = new Set();
const movementKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];
const progress = loadProgress();
let saveAvailable = true;
// 局外成长跨局保留，战斗状态会在每次开局时重新创建。
let state = createRound(progress);
let mode = 'menu';
let selectedCharacter = defaultCharacter;

function enterPanel(nextMode, title, description, options) {
  mode = nextMode;
  keys.clear();
  showPanel(title, description, options);
}

function resume() {
  mode = 'playing';
  hidePanel();
}

function start() {
  state = createRound(progress, selectedCharacter);
  keys.clear();
  syncHud(state);
  resume();
}

function pause() {
  enterPanel('paused', '已暂停', '按 Esc 或点击继续回到战场。', [{ label: '继续', select: resume }]);
}

function showMenu() {
  const begin = Object.keys(characters).length > 1 ? showCharacters : start;
  enterPanel('menu', '无限生存', `自动射击 · 拾取绿色经验晶体 · 最佳存活 ${formatTime(progress.best)}`,
    [{ label: '开始游戏', select: begin }, { label: '局外成长', select: showTalents }]);
}

function showCharacters() {
  const options = Object.entries(characters).map(([id, character]) => ({
    label: character.name,
    detail: `${character.maxHp} 基础生命 · ${character.startingWeapons.map(key => weaponTypes[key].name).join('、')}`,
    select: () => {
      selectedCharacter = id;
      start();
    }
  }));
  enterPanel('characters', '选择角色', '角色拥有各自的初始武器和基础属性。',
    [...options, { label: '返回', select: showMenu }]);
}

function showTalents() {
  const options = Object.entries(talents).map(([key, talent]) => {
    const level = progress[key];
    const cost = talentRules.baseCost + level * talentRules.costPerLevel;
    const isMax = level >= talentRules.maxLevel;
    return {
      label: `${talent.name} Lv.${level}`,
      detail: isMax ? '已满级' : `${talent.detail} · ${cost} 点`,
      disabled: isMax || progress.points < cost,
      select: () => {
        if (isMax || progress.points < cost) return;
        progress.points -= cost;
        progress[key] += 1;
        saveAvailable = saveProgress(progress);
        showTalents();
      }
    };
  });
  enterPanel('talents', '局外成长', `成长点 ${progress.points} · 每项最高 ${talentRules.maxLevel} 级${saveAvailable ? '' : ' · 暂存于当前页面'}`,
    [...options, { label: '返回', select: showMenu }]);
}

function finish() {
  const seconds = Math.floor(state.elapsed);
  const reward = Math.floor(seconds / talentRules.secondsPerPoint) + Math.floor(state.kills / talentRules.killsPerPoint);
  progress.best = Math.max(progress.best, seconds);
  progress.points += reward;
  saveAvailable = saveProgress(progress);
  enterPanel('finished', '本轮结束', `存活 ${formatTime(seconds)} · 击倒 ${state.kills} · 获得 ${reward} 成长点`,
    [{ label: '再来一局', select: start }, { label: '局外成长', select: showTalents }]);
}

function chooseUpgrade(title, detail, choices, followUp) {
  syncHud(state);
  enterPanel('upgrade', title, detail, choices.map(({ label, detail, tier, apply }) => ({
    label, detail, tier,
    select: () => {
      apply();
      if (followUp) {
        showOffer(followUp);
        return;
      }
      syncHud(state);
      resume();
      checkUpgrade();
    }
  })));
}

function tick(step) {
  update(state, progress, keys, step);
  if (!state.player.hp) {
    finish();
    return;
  }
  checkUpgrade();
}

function checkUpgrade() {
  const offer = getLevelUp(state);
  if (offer) showOffer(offer);
}

function showOffer(offer) {
  if (offer.kind === 'relic') {
    chooseUpgrade('选择遗物', 'A / D 切换 · 空格确认 · 遗物本局生效', offer.choices, offer.followUp);
  } else {
    chooseUpgrade(`升到了 ${state.level} 级`, 'A / D 切换 · 空格确认', offer.choices);
  }
}

window.addEventListener('keydown', event => {
  if (mode === 'upgrade') {
    handleChoiceKey(event);
    return;
  }
  if (event.code === 'Escape' && !event.repeat) {
    if (mode === 'playing') pause();
    else if (mode === 'paused') resume();
  }
  if (mode === 'playing' && movementKeys.includes(event.code)) {
    event.preventDefault();
    keys.add(event.code);
  }
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());
onPause(pause);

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
