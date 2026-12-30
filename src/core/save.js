import { characters } from '../characters/roster.js';
import { kits } from '../characters/skills.js';
import { talentRules, talents } from '../items/definitions.js';

const saveKey = 'ember-arena-progress-v1';

function recordedTrainingCosts(hero, key) {
  const recorded = hero.trainingCosts?.[key];
  return Array.from({ length: hero[key] }, (_, index) => {
    if (Number.isSafeInteger(recorded?.[index]) && recorded[index] >= 0) return recorded[index];
    // 缺少逐级记录的旧存档，阶梯等级按旧公式，其余按当时固定3点。
    return index < (hero.legacyLevels?.[key] ?? 0) ? 3 + index * 2 : 3;
  });
}

export function loadProgress() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(saveKey)); } catch { saved = null; }
  const natural = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const heroes = {};
  let refund = 0;
  for (const id of Object.keys(characters)) {
    // 旧版共用的属性等级继承到每个角色，之后分别升级。
    const data = saved?.heroes?.[id] ?? saved;
    // 旧版有阶梯价格，按原投入退款，共用旧存档只退一次。
    if (saved?.heroes || id === Object.keys(characters)[0]) {
      const levels = Math.min(5, natural(data?.lifesteal));
      const legacy = Math.min(levels, natural(data?.legacyLevels?.lifesteal ?? (data?.legacyLevels ? 0 : levels)));
      for (let level = 1; level <= levels; level++) refund += level <= legacy ? 3 + (level - 1) * 2 : 3;
    }
    const hero = {};
    for (const key of Object.keys(talents)) hero[key] = Math.min(talents[key].maxLevel, natural(data?.[key]));
    hero.legacyLevels = {};
    for (const key of Object.keys(talents)) {
      hero.legacyLevels[key] = Math.min(hero[key], natural(data?.legacyLevels?.[key] ?? (data?.legacyLevels ? 0 : data?.[key])));
    }
    hero.trainingCosts = data?.trainingCosts ?? {};
    hero.trainingCosts = Object.fromEntries(Object.keys(talents).map(key => [key, recordedTrainingCosts(hero, key)]));
    hero.unlocked = kits[id].traits.flatMap((_, i) => Array.isArray(data?.unlocked) && data.unlocked.includes(i) ? [i] : []);
    hero.active = hero.unlocked.includes(data?.active) ? data.active : null;
    heroes[id] = hero;
  }
  const progress = { points: natural(saved?.points) + refund, best: natural(saved?.best), heroes };
  if (refund) saveProgress(progress);
  return progress;
}

export function train(progress, id, key) {
  const hero = progress.heroes[id];
  if (!hero || !Object.hasOwn(talents, key) || hero[key] >= talents[key].maxLevel) return false;
  const cost = talentRules.cost;
  if (progress.points < cost) return false;
  hero.trainingCosts ??= {};
  hero.trainingCosts[key] = [...recordedTrainingCosts(hero, key), cost];
  progress.points -= cost;
  hero[key]++;
  return true;
}

export function refundTraining(progress, id, key) {
  const hero = progress.heroes[id];
  if (!hero || !Object.hasOwn(talents, key) || !hero[key]) return false;
  hero.trainingCosts ??= {};
  const costs = recordedTrainingCosts(hero, key);
  const refund = costs.pop();
  hero.trainingCosts[key] = costs;
  const level = hero[key]--;
  const legacy = hero.legacyLevels?.[key] ?? 0;
  if (level <= legacy) {
    hero.legacyLevels[key]--;
  }
  progress.points += refund;
  return true;
}

export function awaken(progress, id, index) {
  const hero = progress.heroes[id];
  if (!hero || !Number.isInteger(index) || !kits[id].traits[index]) return false;
  if (!hero.unlocked.includes(index)) {
    if (progress.points < talentRules.awakeningCost) return false;
    progress.points -= talentRules.awakeningCost;
    hero.unlocked.push(index);
  }
  hero.active = index;
  return true;
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(saveKey, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

