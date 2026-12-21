export const experience = { start: 10, increase: 2, limit: 32, health: 3, damage: 0.02 };

export const rarities = {
  common: { name: '普通', color: '#d5dce1' },
  rare: { name: '稀有', color: '#74baff' },
  epic: { name: '史诗', color: '#d099ff' },
  legendary: { name: '传说', color: '#ffc453' }
};

export const relics = {
  capacitor: { tier: 'common', name: '蓄能片', detail: 'E 和 R 伤害 +15%', effects: { skillPower: 0.15 } },
  coolant: { tier: 'rare', name: '冷却剂', detail: 'E 和 R 冷却恢复速度 +20%', effects: { cooling: 0.2 } },
  catalyst: { tier: 'epic', name: '催化核心', detail: '每次普攻出手使大招冷却减少 0.25 秒', effects: { chargeR: 0.25 } },
  relay: { tier: 'legendary', name: '回响芯片', detail: 'E 额外发动一次', effects: { doubleE: 1 } },
  repeater: { tier: 'epic', name: '连射模块', detail: '普攻每轮追加一批攻击', effects: { bursts: 1 } },
  penetrator: { tier: 'rare', name: '穿甲弹芯', detail: '投射物穿透敌人，每穿过一名敌人增伤 10%，最多四层', effects: { pierce: 1, cutting: 0.1 } },
  lens: { tier: 'rare', name: '扩散透镜', detail: '技能范围和战斧半径 +20%', effects: { skillArea: 0.2, pulseArea: 0.2 } },
  boots: { tier: 'common', name: '疾行靴', detail: '移动速度提高 18%', speedBonus: 0.18 },
  magnet: { tier: 'common', name: '牵引石', detail: '经验晶体的吸引范围扩大 70%', rangeMultiplier: 1.7 },
  armor: { tier: 'rare', name: '复合护甲', detail: '受到的伤害降低 25%', damageMultiplier: 0.75 },
  heart: { tier: 'rare', name: '余烬之心', detail: '每击倒 8 个敌人回复 5 点生命', everyKills: 8, heal: 5 },
  ember: { tier: 'epic', name: '燃火印记', detail: '普攻基础伤害 +1', damage: 1 },
  gear: { tier: 'common', name: '加速齿轮', detail: '攻速 +8%', effects: { haste: 0.08 } },
  scope: { tier: 'common', name: '瞄准镜', detail: '暴击率 +8%', effects: { crit: 0.08 } },
  ammo: { tier: 'common', name: '强化弹头', detail: '普攻伤害 +10%', effects: { power: 0.1 } },
  pack: { tier: 'common', name: '急救包', detail: '药品和治疗站回复量 +20%', effects: { healing: 0.2 } },
  splitter: { tier: 'epic', name: '分裂装置', detail: '投射物分裂概率 +15%', effects: { split: 0.15 } },
  charge: { tier: 'epic', name: '爆炸核心', detail: '击杀爆炸概率 +15%', effects: { chain: 0.15 } },
  ice: { tier: 'rare', name: '冰霜弹匣', detail: '命中附带减速 0.6 秒', effects: { frost: 0.6 } },
  barrel: { tier: 'legendary', name: '多重枪管', detail: '每批投射物 +1', effects: { extraShots: 1 } },
  battery: { tier: 'epic', name: '过载电池', detail: '爆炸和技能范围 +20%', effects: { area: 0.2 } },
  copy: { tier: 'legendary', name: '量子复制器', detail: '追加普攻概率 +12%', effects: { repeat: 0.12 } },
  spikes: { tier: 'rare', name: '尖刺外壳', detail: '受伤时反击周围敌人，伤害 +4', effects: { thorns: 4 } }
};

export const talents = {
  health: { name: '生命', detail: '开局生命上限 +10', value: 10 },
  damage: { name: '攻击力', detail: '普攻和技能伤害 +5%', value: 0.05 },
  lifesteal: { name: '吸血', detail: '直接命中吸取实际伤害的 1%', value: 0.01 },
  defense: { name: '防御', detail: '受到伤害 −3%', value: 0.03 },
  haste: { name: '攻速', detail: '普攻速度 +5%', value: 0.05 },
  speed: { name: '移速', detail: '开局移动速度 +5%', value: 0.05 }
};

export const talentRules = { maxLevel: 5, awakeningCost: 12, baseCost: 3, costPerLevel: 2, secondsPerPoint: 20, killsPerPoint: 12 };
