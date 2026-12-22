export const experience = { perKill: 1, start: 10, increase: 2, limit: 32 };

export const rarities = {
  common: { name: '普通', color: '#d5dce1' },
  rare: { name: '稀有', color: '#74baff' },
  epic: { name: '史诗', color: '#d099ff' },
  legendary: { name: '传说', color: '#ffc453' }
};

export const relics = {
  linkage: { tier: 'rare', name: '联动', detail: '每次施放 E，使 R 剩余冷却减少 1 秒', effects: { linkR: 1 } },
  aftershock: { tier: 'epic', name: '余震', detail: '普攻爆炸追加一次余震，每件提供原爆炸伤害的 18%', effects: { echo: 0.18 } },
  satellite: { tier: 'epic', name: '双星', detail: '增加一颗环绕球，接触敌人时伤害为 2，多颗共用命中间隔', effects: { satellites: 1 } },
  surprise: { tier: 'rare', name: '惊喜', detail: '直接命中有 5% 概率引发爆炸，造成一次等量范围伤害', effects: { surprise: 0.05 } },
  capacitor: { tier: 'common', name: '蓄能片', detail: 'E 和 R 伤害 +7%', effects: { skillPower: 0.07 } },
  coolant: { tier: 'rare', name: '冷却剂', detail: 'E 和 R 冷却恢复速度 +10%', effects: { cooling: 0.1 } },
  catalyst: { tier: 'epic', name: '催化核心', detail: '每次普攻出手使大招冷却减少 0.10 秒', effects: { chargeR: 0.1 } },
  relay: { tier: 'legendary', name: '回响芯片', detail: '施放 E 时有 25% 概率额外发动一次', effects: { echoE: 0.25 } },
  repeater: { tier: 'epic', name: '连射模块', detail: '普攻每轮有 25% 概率追加一批攻击', effects: { repeat: 0.25 } },
  penetrator: { tier: 'rare', name: '穿甲弹芯', detail: '投射物多穿透 1 名敌人，每穿过一名敌人增伤 5%，最多四层', effects: { pierce: 1, cutting: 0.05 } },
  lens: { tier: 'rare', name: '扩散透镜', detail: '技能范围和战斧半径 +10%', effects: { skillArea: 0.1, pulseArea: 0.1 } },
  boots: { tier: 'common', name: '疾行靴', detail: '移动速度提高 8%', speedBonus: 0.08 },
  padding: { tier: 'common', name: '缓冲衬垫', detail: '前 5 件每件减伤 5%，之后每件减伤 1%。持有 5 件后敌人更少掉落',
    damageMultiplier: 0.95, fullStrengthCopies: 5, extraMultiplier: 0.99, extraDropRate: 0.25 },
  armor: { tier: 'rare', name: '复合护甲', detail: '受到的伤害降低 12%', damageMultiplier: 0.88 },
  heart: { tier: 'rare', name: '余烬之心', detail: '每击倒 8 个敌人回复 2 点生命', everyKills: 8, heal: 2 },
  ember: { tier: 'epic', name: '燃火印记', detail: '普攻基础伤害 +0.3', damage: 0.3 },
  gear: { tier: 'common', name: '加速齿轮', detail: '攻速 +4%', effects: { haste: 0.04 } },
  scope: { tier: 'common', name: '瞄准镜', detail: '暴击率 +4%', effects: { crit: 0.04 } },
  ammo: { tier: 'common', name: '强化弹头', detail: '普攻伤害 +5%', effects: { power: 0.05 } },
  pack: { tier: 'common', name: '急救包', detail: '药品和治疗站回复量 +10%', effects: { healing: 0.1 } },
  splitter: { tier: 'epic', name: '分裂装置', detail: '投射物分裂概率 +8%', effects: { split: 0.08 } },
  charge: { tier: 'epic', name: '爆炸核心', detail: '击杀爆炸概率 +8%', effects: { chain: 0.08 } },
  ice: { tier: 'rare', name: '冰霜弹匣', detail: '命中附带减速 0.3 秒', effects: { frost: 0.3 } },
  barrel: { tier: 'legendary', name: '多重枪管', detail: '每批追加 1 枚 25% 伤害的投射物', effects: { relicShots: 1 } },
  battery: { tier: 'epic', name: '过载电池', detail: '爆炸和技能范围 +10%', effects: { area: 0.1 } },
  copy: { tier: 'legendary', name: '量子复制器', detail: '追加普攻概率 +12%', effects: { repeat: 0.12 } },
  spikes: { tier: 'rare', name: '尖刺外壳', detail: '受伤时反击周围敌人，伤害 +2', effects: { thorns: 2 } }
};

export const talents = {
  health: { name: '生命', detail: '开局生命上限 +10', value: 10 },
  damage: { name: '攻击力', detail: '普攻和技能伤害 +5%', value: 0.05 },
  lifesteal: { name: '吸血', detail: '直接命中吸取实际伤害的 1%', value: 0.01 },
  defense: { name: '防御', detail: '受到伤害 −3%', value: 0.03 },
  haste: { name: '攻速', detail: '普攻速度 +5%', value: 0.05 },
  speed: { name: '移速', detail: '开局移动速度 +5%', value: 0.05 }
};

export const talentRules = { maxLevel: 5, awakeningCost: 12, baseCost: 3, costPerLevel: 2 };
