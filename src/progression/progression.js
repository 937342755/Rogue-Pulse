import { campaign, combatBalance } from '../core/balance.js';
import { experience } from '../items/definitions.js';
import { runOffer } from './runTalents.js';
import { pathLevels, paths } from '../characters/paths.js';

export function experienceNeeded(level) {
  if (level < experience.lateLevel) return experience.start + experience.increase * (level - 1);
  const previous = experience.start + experience.increase * (experience.lateLevel - 2);
  return Math.min(Number.MAX_SAFE_INTEGER, Math.ceil(previous * experience.lateGrowth ** (level - experience.lateLevel + 1)));
}

// 未开放角色仍可用旧路线做开发对照。
export function characterOffer(state) {
  if (state.shooter) return runOffer(state);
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
  if (state.talentOffer) return state.shooter ? runOffer(state) : state.talentOffer;
  if (state.shooter && state.phase === 'rest') {
    const reward = runOffer(state);
    if (reward) return reward;
  }
  while (state.xp >= state.xpNeeded) {
    state.xp -= state.xpNeeded;
    state.level++;
    state.xpNeeded = experienceNeeded(state.level);
    // 基础升级保留一点生命上限，专属机制只由局内天赋授予。
    if (relicBuild) state.player.maxHp++;
    if (relicBuild && !state.shooter) continue;
    const talent = characterOffer(state);
    if (talent) return talent;
  }
}
