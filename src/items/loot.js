// 各层品质概率。是否掉落在 expedition.js 单独判定，不在这张表里混入掉率。
const baseQuality = [
  { common: 75, rare: 21, epic: 3.5, legendary: 0.5 },
  { common: 58, rare: 31, epic: 9, legendary: 2 },
  { common: 44, rare: 35, epic: 16, legendary: 5 },
  { common: 38, rare: 36, epic: 19, legendary: 7 },
  { common: 32, rare: 37, epic: 22, legendary: 9 },
  { common: 26, rare: 38, epic: 24, legendary: 12 }
];

export const lootRules = {
  mimic: { chance: 0.35, guaranteedGoldChance: 0.08 },
  elite: { base: 0.1, dangerStep: 0.004, cap: 0.3 },
  ordinaryChance: 0.036,
  ordinaryRelicShare: 0.35
};

// 每种来源有独立的对象，方便后续商店阶段单独调表，互不影响。
export const qualityBySource = Object.fromEntries(
  ['chest', 'elite', 'enemy', 'mapShop', 'coreShop', 'printer', 'rest', 'exchange']
    .map(source => [source, baseQuality.map(row => ({ ...row }))])
);
// 休息区金币商店六层使用同一概率，每槽独立抽取，允许重复。
qualityBySource.goldShop = baseQuality.map(() => ({ ...baseQuality[0] }));

export function validateQualityTables(tables = qualityBySource) {
  for (const [source, floors] of Object.entries(tables)) {
    if (!Array.isArray(floors) || floors.length !== 6) throw new Error(source + ' 必须配置六层品质概率');
    for (const [index, row] of floors.entries()) {
      const keys = Object.keys(row);
      if (keys.length !== 4 || !['common', 'rare', 'epic', 'legendary'].every(key => Number.isFinite(row[key]) && row[key] >= 0)
          || Math.abs(Object.values(row).reduce((sum, n) => sum + n, 0) - 100) > 1e-8) {
        throw new Error(source + ' 第' + (index + 1) + '层品质概率必须非负且合计100%');
      }
    }
  }
}

validateQualityTables();

export function qualityWeights(source, floor) {
  const weights = qualityBySource[source]?.[floor - 1];
  if (!Number.isInteger(floor) || !weights) throw new Error('无效的品质来源或层数 ' + source + ' / ' + floor);
  return weights;
}

export function eliteRelicChance(danger) {
  const rules = lootRules.elite;
  return Math.min(rules.cap, rules.base + Math.max(0, danger) * rules.dangerStep);
}
