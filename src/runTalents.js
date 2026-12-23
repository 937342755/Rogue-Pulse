import { draftRules, runTalents, talentRarities } from './data/runTalents.js';

const entries = Object.entries(runTalents);
const isRed = t => t.tier === 'red';
export const normalPicks = state => state.picks.filter(p => !isRed(runTalents[p.key])).length;
const routes = [...new Set(entries.map(([, talent]) => talent.route))];
const randomItem = pool => pool[Math.floor(Math.random() * pool.length)];

export function nextTalentLevel(state) {
  const legend = entries.some(([key, t]) => t.tier === 'legendary' && state.talentRanks[key]);
  const remaining = entries.some(([key, t]) => (state.talentRanks[key] ?? 0) < t.ranks.length
    && !isRed(t) && (t.tier !== 'legendary' || !legend));
  return remaining ? (normalPicks(state) + 1) * draftRules.interval : null;
}

// 按路线先抽，避免某条路线因条目较多而淹没其他路线。已投入的路线优先展示进阶。
function candidates(state) {
  const ranks = state.talentRanks;
  const hasLegend = entries.some(([key, t]) => t.tier === 'legendary' && ranks[key]);
  const groups = routes.map(route => {
    const branch = entries.filter(([, t]) => t.route === route);
    const points = branch.reduce((n, [key]) => n + (ranks[key] ?? 0), 0);
    const started = branch.some(([key, t]) => t.starter && ranks[key]);
    const hasEpic = branch.some(([key, t]) => t.tier === 'epic' && ranks[key]);
    const pool = branch.filter(([key, t]) => {
      if (isRed(t) || ranks[key] >= t.ranks.length) return false;
      if (!started) return t.starter || t.standalone;
      const gate = draftRules.tiers[t.tier];
      if ((state.cycle === 1 && state.floor < gate.floor) || points < gate.points) return false;
      return t.tier !== 'legendary' || (hasEpic && !hasLegend);
    });
    return { started, pool };
  });
  const active = groups.filter(g => g.started && g.pool.length);
  const fresh = groups.filter(g => !g.started);
  const drawn = active.map(g => g.pool.find(([, t]) => t.tier !== 'rare') ?? randomItem(g.pool));
  // 单修时多给一个同路线的升级或分支，同时留一个转型入口。
  if (active.length === 1 && fresh.length === 2) {
    const spare = active[0].pool.filter(entry => !drawn.includes(entry));
    if (spare.length) drawn.push(randomItem(spare));
  }
  while (fresh.length && drawn.length < 3) {
    const group = randomItem(fresh);
    drawn.push(group.pool.find(([, t]) => t.starter));
    fresh.splice(fresh.indexOf(group), 1);
  }
  // 某路线已点满、其他路线尚未起步时，用不依赖入口的蓝色机制补位。
  const rest = groups.flatMap(g => g.pool).filter(entry => !drawn.includes(entry));
  while (drawn.length < 3 && rest.length) drawn.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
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
  // 刷新时 JSON 只保存数据。用原来的三个 ID 重建回调，保持牌面和顺序。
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
