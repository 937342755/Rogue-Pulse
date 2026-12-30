import { draftRules, runTalents, talentRarities } from '../characters/scout/talents.js';

const entries = Object.entries(runTalents);
const isRed = t => t.tier === 'red';
export const normalPicks = state => state.picks.filter(p => !isRed(runTalents[p.key])).length;

// 每项未满级天赋占一张票，升级与新解锁等概率。核心单独发放。
function available(state) {
  const ranks = state.talentRanks;
  const legend = entries.some(([key, t]) => t.tier === 'legendary' && ranks[key]);
  return entries.filter(([key, t]) => !isRed(t) && (ranks[key] ?? 0) < t.ranks.length
    && !(legend && t.tier === 'legendary'));
}

export function nextTalentLevel(state) {
  return available(state).length ? (normalPicks(state) + 1) * draftRules.interval : null;
}

function candidates(state) {
  const pool = available(state);
  const drawn = [];
  while (drawn.length < 3 && pool.length) {
    drawn.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  return drawn;
}

export function runOffer(state) {
  const saved = state.talentOffer;
  if (saved && typeof saved.choices[0]?.apply === 'function') return saved;
  const hasRed = entries.some(([key, t]) => isRed(t) && state.talentRanks[key]);
  const red = saved?.kind === 'red' || (!hasRed && state.phase === 'rest' && (state.floor >= 3 || state.cycle > 1));
  const level = red ? state.level : nextTalentLevel(state);
  if (!level || (!red && state.level < level)) return;
  const offer = { level, kind: red ? 'red' : 'character' };
  // 刷新时 JSON 只保存数据。用已保存的 ID 重建回调，保持牌面和顺序。
  const cards = saved ? saved.choices.map(({ key }) => [key, runTalents[key]]) : red ? entries.filter(([, t]) => isRed(t)) : candidates(state);
  if (!cards.length) return;
  offer.choices = cards.map(([key, talent]) => {
    const rank = (state.talentRanks[key] ?? 0) + 1;
    const { name, route, tier, ranks } = talent;
    const detail = ranks[rank - 1];
    return {
      key, route, rank, tier: talentRarities[tier],
      label: name + (ranks.length > 1 ? (rank === 1 ? ' Ⅰ' : ' Ⅰ → Ⅱ') : ''),
      detail: route + ' · ' + (rank === 1 ? '解锁' : '升级') + '\n' + detail,
      apply() {
        // 同一批卡只允许确认一次，连升时旧按钮不能消费下一次机会。
        if (state.talentOffer !== offer) return;
        state.talentRanks[key] = rank;
        state.picks.push({ key, level, rank, name, detail });
        state.talentOffer = null;
      }
    };
  });
  state.talentOffer = offer;
  return offer;
}
