import { combatBalance } from './data/balance.js';
import { experience } from './data/progression.js';
import { pathLevels, paths } from './data/paths.js';

export function characterOffer(state) {
  const index = pathLevels.indexOf(state.level);
  if (index < 0 || !state.character.paths || state.picks.some(pick => pick.level === state.level)) return;
  const choices = [...state.character.paths, '技能'].map(path => {
    const [name, detail, effects] = paths[path][index];
    return {
      label: `${path} · ${name}`, detail,
      apply() {
        for (const [key, value] of Object.entries(effects)) {
          state.effects[key] = (state.effects[key] ?? 0) + value;
        }
        state.surge = combatBalance.surge.seconds;
        state.picks.push({ level: state.level, name, detail });
      }
    };
  });
  return { kind: 'character', choices };
}

// 同时获得多笔经验时逐级结算，遇到天赋先等玩家选择，再继续处理剩余经验。
export function advanceLevels(state) {
  while (state.xp >= state.xpNeeded) {
    state.xp -= state.xpNeeded;
    state.level++;
    state.xpNeeded = Math.min(experience.limit, state.xpNeeded + experience.increase);
    state.player.maxHp += experience.health;
    state.player.hp += experience.health;
    const talent = characterOffer(state);
    if (talent) return talent;
  }
}
