const saveKey = 'ember-arena-progress-v1';

export function loadProgress() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(saveKey)); } catch { saved = null; }
  const natural = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const levels = Object.keys(talents).map(key => [key, Math.min(talentRules.maxLevel, natural(saved?.[key]))]);
  return { points: natural(saved?.points), best: natural(saved?.best), ...Object.fromEntries(levels) };
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(saveKey, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}
import { talentRules, talents } from './data/progression.js';

