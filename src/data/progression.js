export const experience = { start: 5, increase: 2, limit: 20, relicEvery: 4 };

// 两类候选都充足时，每个普通选项独立判定是否提供新武器。
export const weaponDraft = { unlockChance: 0.2, guaranteeEvery: 5 };

// bonus 是每次升级的百分比，weight 是单个强化选项的相对权重。
export const rarities = {
  common: { name: '普通', color: '#d5dce1', limit: 6, bonus: 30, weight: 10 },
  rare: { name: '稀有', color: '#74baff', limit: 5, bonus: 38, weight: 6 },
  epic: { name: '史诗', color: '#d099ff', limit: 4, bonus: 50, weight: 3 },
  legendary: { name: '传说', color: '#ffc453', limit: 3, bonus: 70, weight: 1 }
};

export const upgrades = [
  { key: 'interval', name: '攻速', rarity: 'common' },
  { key: 'damage', name: '伤害', rarity: 'rare' },
  { key: 'bursts', name: '连发', rarity: 'legendary' },
  { key: 'count', name: '弹量', rarity: 'epic' }
];

export function upgradeTier(type, key) {
  const rarity = type.rarities?.[key] ?? upgrades.find(item => item.key === key).rarity;
  return rarities[rarity];
}

export const relics = {
  boots: { name: '疾行靴', detail: '移动速度提高 18%', speedBonus: 0.18 },
  magnet: { name: '牵引石', detail: '经验晶体的吸引范围扩大 70%', rangeMultiplier: 1.7 },
  armor: { name: '复合护甲', detail: '受到的伤害降低 25%', damageMultiplier: 0.75 },
  heart: { name: '余烬之心', detail: '每击倒 8 个敌人回复 5 点生命', everyKills: 8, heal: 5 },
  ember: { name: '燃火印记', detail: '所有武器伤害 +1', damage: 1 }
};

export const talents = {
  health: { name: '体魄', detail: '开局生命上限 +10', value: 10 },
  damage: { name: '弹药改装', detail: '普通子弹开局伤害 +1', value: 1 },
  speed: { name: '轻装训练', detail: '开局移动速度 +5%', value: 0.05 }
};

export const talentRules = { maxLevel: 5, baseCost: 3, costPerLevel: 2, secondsPerPoint: 20, killsPerPoint: 12 };
