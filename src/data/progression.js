export const experience = { perKill: 1, start: 10, increase: 2, limit: 32 };

export const rarities = {
  common: { name: '普通', color: '#d5dce1' },
  rare: { name: '稀有', color: '#74baff' },
  epic: { name: '史诗', color: '#d099ff' },
  legendary: { name: '传说', color: '#ffc453' }
};

export const relics = {
  quickMagazine: { category: 'attack', tier: 'rare', name: '快拔弹匣', detail: '装填时间每件缩短 8%，乘算，最低 0.35 秒' },
  longSight: { category: 'tactics', tier: 'rare', name: '远距镜片', detail: '攻击距离 +8%', effects: { range: 0.08 } },
  powerCell: { category: 'attack', tier: 'rare', name: '动力电芯', detail: '攻击力 +7%', effects: { attack: 0.07 } },
  grenade: { category: 'attack', tier: 'epic', name: '挂载榴弹', detail: '每命中 5 轮普攻，在目标处引爆榴弹，每件造成 1.5 倍单发范围伤害。每轮只计一次', effects: { grenade: 1.5 } },
  bloodCell: { category: 'survival', tier: 'epic', name: '虹吸装置', detail: '直接命中吸血 +2%', effects: { lifesteal: 0.02 } },
  criticalChip: { category: 'attack', tier: 'epic', name: '暴击芯片', detail: '暴击率 +12%，暴击伤害 +20 个百分点', effects: { crit: 0.12, critDamage: 0.2 } },
  reactor: { category: 'attack', tier: 'legendary', name: '脉冲反应堆', detail: '攻击力 +12%，攻击速度 +12%', effects: { attack: 0.12, haste: 0.12 } },
  lifeCore: { category: 'survival', tier: 'legendary', name: '共生核心', detail: '最大生命值 +25，治疗与护盾效果 +20%', effects: { maxHealth: 25, healing: 0.2 } },
  linkage: { category: 'tactics', tier: 'rare', name: '联动', detail: '每次施放 E，使 R 剩余冷却减少 1 秒', effects: { linkR: 1 } },
  aftershock: { category: 'attack', tier: 'epic', name: '余震', detail: '普攻爆炸追加一次余震，每件提供原爆炸伤害的 18%', effects: { echo: 0.18 } },
  satellite: { category: 'attack', tier: 'epic', name: '双星', detail: '增加一颗环绕球，接触敌人时伤害为 2，多颗共用命中间隔', effects: { satellites: 1 } },
  surprise: { category: 'attack', tier: 'rare', name: '惊喜', detail: '直接命中有 5% 概率引发爆炸，造成一次等量范围伤害', effects: { surprise: 0.05 } },
  capacitor: { category: 'tactics', tier: 'common', name: '蓄能片', detail: '技能伤害 +7%，射手的 R 持续时间也提高 7%', effects: { skillPower: 0.07 } },
  coolant: { category: 'tactics', tier: 'rare', name: '冷却剂', detail: 'E 和 R 冷却恢复速度 +10%', effects: { cooling: 0.1 } },
  catalyst: { category: 'tactics', tier: 'epic', name: '催化核心', detail: '每次普攻出手使大招冷却减少 0.10 秒', effects: { chargeR: 0.1 } },
  relay: { category: 'tactics', tier: 'legendary', name: '回响芯片', detail: '施放 E 时有 25% 概率额外发动一次', effects: { echoE: 0.25 } },
  repeater: { category: 'attack', tier: 'epic', name: '连射模块', detail: '普攻每轮有 25% 概率追加一批攻击', effects: { repeat: 0.25 } },
  penetrator: { category: 'attack', tier: 'rare', name: '穿甲弹芯', detail: '投射物多穿透 1 名敌人，每穿过一名敌人增伤 5%，最多四层', effects: { pierce: 1, cutting: 0.05 } },
  lens: { category: 'tactics', tier: 'rare', name: '扩散透镜', detail: '技能范围和战斧半径 +10%', effects: { skillArea: 0.1, pulseArea: 0.1 } },
  boots: { category: 'mobility', tier: 'common', name: '疾行靴', detail: '移动速度提高 8%', effects: { bootSpeed: 0.08 } },
  padding: { category: 'survival', tier: 'common', name: '缓冲衬垫', detail: '前 5 件每件 +5 护甲，之后每件 +1 护甲。持有 5 件后敌人更少掉落',
    armor: 5, fullStrengthCopies: 5, extraArmor: 1, extraDropRate: 0.25 },
  armor: { category: 'survival', tier: 'rare', name: '复合护甲', detail: '护甲 +14', effects: { armor: 14 } },
  heart: { category: 'survival', tier: 'rare', name: '余烬之心', detail: '每击倒 8 个敌人回复 2 点生命', everyKills: 8, heal: 2 },
  ember: { category: 'attack', tier: 'epic', name: '燃火印记', detail: '普攻基础伤害 +0.3', damage: 0.3 },
  gear: { category: 'attack', tier: 'common', name: '加速齿轮', detail: '攻速 +4%', effects: { haste: 0.04 } },
  scope: { category: 'attack', tier: 'common', name: '瞄准镜', detail: '暴击率 +4%', effects: { crit: 0.04 } },
  ammo: { category: 'attack', tier: 'common', name: '强化弹头', detail: '普攻伤害 +5%', effects: { power: 0.05 } },
  pack: { category: 'survival', tier: 'common', name: '急救包', detail: '治疗与护盾效果 +10%，也影响吸血', effects: { healing: 0.1 } },
  splitter: { category: 'attack', tier: 'epic', name: '分裂装置', detail: '投射物分裂概率 +8%', effects: { split: 0.08 } },
  charge: { category: 'attack', tier: 'epic', name: '爆炸核心', detail: '击杀爆炸概率 +8%', effects: { chain: 0.08 } },
  ice: { category: 'tactics', tier: 'rare', name: '冰霜弹匣', detail: '命中附带减速 0.3 秒', effects: { frost: 0.3 } },
  barrel: { category: 'attack', tier: 'legendary', name: '多重枪管', detail: '每批追加 1 枚 25% 伤害的投射物', effects: { relicShots: 1 } },
  battery: { category: 'tactics', tier: 'epic', name: '过载电池', detail: '爆炸和技能范围 +10%', effects: { area: 0.1 } },
  copy: { category: 'attack', tier: 'legendary', name: '量子复制器', detail: '追加普攻概率 +12%', effects: { repeat: 0.12 } },
  spikes: { category: 'survival', tier: 'rare', name: '尖刺外壳', detail: '受伤时反击周围敌人，伤害 +2', effects: { thorns: 2 } }
};

// 图标路径使用稳定的配置键，不依赖名称、翻译或掉落顺序。
for (const [id, item] of Object.entries(relics)) item.icon = id;

export const talents = {
  health: { name: '最大生命值', detail: '+3', value: 3, maxLevel: 10 },
  damage: { name: '攻击力', detail: '+2%', value: 0.02, maxLevel: 10, effect: 'attack' },
  lifesteal: { name: '吸血', detail: '+0.5%', value: 0.005, maxLevel: 5, effect: 'lifesteal' },
  defense: { name: '护甲', detail: '+2', value: 2, maxLevel: 10, effect: 'armor' },
  haste: { name: '攻击速度', detail: '+1.5%', value: 0.015, maxLevel: 10, effect: 'haste' },
  speed: { name: '移动速度', detail: '+1%', value: 0.01, maxLevel: 10, effect: 'speed' },
  healing: { name: '治疗与护盾效果', detail: '+2%', value: 0.02, maxLevel: 5, effect: 'healing' },
  slowResistance: { name: '减速抗性', detail: '+2%', value: 0.02, maxLevel: 5, effect: 'slowResistance' },
  crit: { name: '暴击率', detail: '+1%', value: 0.01, maxLevel: 10, effect: 'crit' },
  critDamage: { name: '暴击伤害', detail: '+3 个百分点', value: 0.03, maxLevel: 5, effect: 'critDamage' },
  armorPenetration: { name: '护甲穿透', detail: '+2', value: 2, maxLevel: 10, effect: 'armorPenetration' },
  skillHaste: { name: '技能急速', detail: '+3', value: 3, maxLevel: 10, effect: 'skillHaste' },
  range: { name: '攻击距离', detail: '+2%', value: 0.02, maxLevel: 5, effect: 'range' }
};

export const trainingGroups = {
  '火力': ['damage', 'haste', 'crit', 'critDamage'],
  '机动': ['speed', 'skillHaste', 'slowResistance'],
  '生存': ['health', 'defense', 'lifesteal'],
  '战术': ['armorPenetration', 'healing', 'range']
};

export const talentRules = { awakeningCost: 12, cost: 3 };
