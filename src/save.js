import { characters } from './data/characters.js';
import { kits } from './data/skills.js';
import { talentRules, talents } from './data/progression.js';

const saveKey = 'ember-arena-progress-v1';

export function loadProgress() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(saveKey)); } catch { saved = null; }
  const natural = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const heroes = {};
  for (const id of Object.keys(characters)) {
    // 旧版共用的属性等级继承到每个角色，之后分别升级。
    const data = saved?.heroes?.[id] ?? saved;
    const hero = {};
    for (const key of Object.keys(talents)) hero[key] = Math.min(talents[key].maxLevel, natural(data?.[key]));
    hero.legacyLevels = {};
    for (const key of Object.keys(talents)) {
      hero.legacyLevels[key] = Math.min(hero[key], natural(data?.legacyLevels?.[key] ?? (data?.legacyLevels ? 0 : data?.[key])));
    }
    hero.unlocked = kits[id].traits.flatMap((_, i) => Array.isArray(data?.unlocked) && data.unlocked.includes(i) ? [i] : []);
    hero.active = hero.unlocked.includes(data?.active) ? data.active : null;
    heroes[id] = hero;
  }
  return { points: natural(saved?.points), best: natural(saved?.best), heroes };
}

export function train(progress, id, key) {
  const hero = progress.heroes[id];
  if (!hero || !Object.hasOwn(talents, key) || hero[key] >= talents[key].maxLevel) return false;
  const cost = talentRules.cost;
  if (progress.points < cost) return false;
  progress.points -= cost;
  hero[key]++;
  return true;
}

export function refundTraining(progress, id, key) {
  const hero = progress.heroes[id];
  if (!hero || !Object.hasOwn(talents, key) || !hero[key]) return false;
  const level = hero[key]--;
  const legacy = hero.legacyLevels?.[key] ?? 0;
  if (level <= legacy) {
    progress.points += 3 + (level - 1) * 2;
    hero.legacyLevels[key]--;
  } else progress.points += talentRules.cost;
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

