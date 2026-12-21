import { campaign, combatBalance } from './data/balance.js';
import { experience } from './data/progression.js';
import { pathLevels, paths } from './data/paths.js';

export function characterOffer(state) {
  const index = pathLevels.indexOf(state.level);
  if (index < 0 || !state.character.paths || state.picks.some(pick => pick.level === state.level)) return;
  if (state.talentOffer?.level === state.level) return state.talentOffer;

  const level = state.level;
  const pool = [...state.character.paths, '技能'];
  // 同一次升级只抽一次。抽中的路线从池里取出，两个选项各不相同。
  const drawn = Array.from({ length: 2 }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  const offer = { kind: 'character', level, choices: drawn.map(path => {
    const [name, detail, effects] = paths[path][index];
    return {
      label: `${path} · ${name}`, detail,
      apply() {
        if (state.talentOffer !== offer || state.level !== level) return;
        state.talentOffer = null;
        for (const [key, value] of Object.entries(effects)) {
          state.effects[key] = (state.effects[key] ?? 0) + value;
        }
        state.surge = combatBalance.surge.seconds;
        state.picks.push({ level, name, detail });
      }
    };
  }) };
  state.talentOffer = offer;
  return offer;
}

// 同时获得多笔经验时逐级结算，遇到天赋先等玩家选择，再继续处理剩余经验。
export function advanceLevels(state, { relicBuild = campaign.relicBuild } = {}) {
  if (state.talentOffer?.level === state.level) return state.talentOffer;
  while (state.xp >= state.xpNeeded) {
    state.xp -= state.xpNeeded;
    state.level++;
    state.xpNeeded = Math.min(experience.limit, state.xpNeeded + experience.increase);
    if (relicBuild) {
      // 经验只提供少量生命上限，不治疗，不增加输出。
      state.player.maxHp++;
      continue;
    }
    const talent = characterOffer(state);
    if (talent) return talent;
  }
}
