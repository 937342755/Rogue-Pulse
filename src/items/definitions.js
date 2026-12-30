import { specialItems } from './specialItems.js';

export const experience = { perKill: 1, eliteMultiplier: 5, start: 10, increase: 5, lateLevel: 18, lateGrowth: 1.15 };

export const rarities = {
  common: { name: '普通', color: '#d5dce1' },
  rare: { name: '稀有', color: '#74baff' },
  epic: { name: '史诗', color: '#d099ff' },
  legendary: { name: '传说', color: '#ffc453' }
};
// 只有普通四档拥有同品质碎片。显示道具时使用完整品质表。
export const specialRarities = {
  scarlet: { name: '猩红', color: '#ff416c' },
  abyss: { name: '深渊', color: '#8b63ff' }
};

export const itemRarities = { ...rarities, ...specialRarities };

export const relics = {
  ...specialItems,
  precisionLens: { scope: 'universal', category: 'attack', tier: 'common', name: '精密镜片', detail: '暴击伤害 +10 个百分点', effects: { critDamage: 0.10 } },
  heatSink: { scope: 'universal', category: 'tactics', tier: 'common', name: '散热片', detail: '技能急速 +5', effects: { skillHaste: 5 } },
  hydraulicJoint: { scope: 'universal', category: 'mobility', tier: 'common', name: '液压关节', detail: '减速抗性 +8%', effects: { slowResistance: 0.08 } },
  lifeCapsule: { scope: 'universal', category: 'survival', tier: 'common', name: '生命胶囊', detail: '最大生命 +8', effects: { maxHealth: 8 } },
  rangeFinder: { scope: 'universal', category: 'tactics', tier: 'common', name: '测距仪', detail: '攻击距离 +4%', effects: { range: 0.04 } },
  extendedMag: { scope: 'character', characters: ['scout'], category: 'attack', tier: 'rare', name: '扩容弹匣', detail: '弹匣容量 +3 发，下次装填时补满', effects: { extraAmmo: 3 } },
  ammoReturn: { scope: 'character', characters: ['scout'], category: 'attack', tier: 'rare', name: '弹药回收器', detail: '每发消耗的子弹有 10% 概率返还，逐件独立判定，每发最多返还一次', chance: 0.1 },
  tacticalStock: { scope: 'character', characters: ['scout'], category: 'attack', tier: 'rare', name: '战术枪托', detail: '每件使三连发轮内间隔缩短 10%，乘算', spacing: 0.9 },
  stressBeacon: { scope: 'universal', category: 'mobility', tier: 'rare', name: '应激装置', detail: '受击后 2 秒内，每件移速 +8%', duration: 2, effects: { stressSpeed: 0.08 } },
  guardBattery: { scope: 'universal', category: 'survival', tier: 'rare', name: '防护电池', detail: '连续 8 秒未受击，将护盾补至每件 5 点，受治疗与护盾效果影响', delay: 8, effects: { batteryShield: 5 } },
  stimulant: { scope: 'universal', category: 'attack', tier: 'rare', name: '战斗兴奋剂', detail: '击杀精英后 6 秒内，每件攻速 +10%', duration: 6, effects: { eliteHaste: 0.1 } },
  quickMagazine: { scope: 'character', characters: ['scout'], category: 'attack', tier: 'rare', name: '快拔弹匣', detail: '装填时间每件缩短 8%，乘算，最低 0.35 秒' },
  longSight: { scope: 'universal', category: 'tactics', tier: 'rare', name: '远距镜片', detail: '攻击距离 +8%', effects: { range: 0.08 } },
  powerCell: { scope: 'universal', category: 'attack', tier: 'rare', name: '动力电芯', detail: '攻击力 +7%', effects: { attack: 0.07 } },
  grenade: { scope: 'universal', category: 'attack', tier: 'epic', name: '挂载榴弹', detail: '每命中 5 轮普攻，在目标处引爆榴弹，每件造成 1.5 倍单发范围伤害。每轮只计一次', effects: { grenade: 1.5 } },
  bloodCell: { scope: 'inactive', category: 'survival', tier: 'epic', name: '虹吸装置（已停用）', detail: '已退出道具池，旧存档中的该道具会转换为复合护甲。', retired: true },
  criticalChip: { scope: 'universal', category: 'attack', tier: 'epic', name: '暴击芯片', detail: '暴击率 +12%，暴击伤害 +20 个百分点', effects: { crit: 0.12, critDamage: 0.2 } },
  reactor: { scope: 'universal', category: 'attack', tier: 'legendary', name: '脉冲反应堆', detail: '攻击力 +12%，攻击速度 +12%', effects: { attack: 0.12, haste: 0.12 } },
  lifeCore: { scope: 'universal', category: 'survival', tier: 'legendary', name: '共生核心', detail: '最大生命值 +25，治疗与护盾效果 +20%', effects: { maxHealth: 25, healing: 0.2 } },
  linkage: { scope: 'character', characters: ['mage'], category: 'tactics', tier: 'rare', name: '联动', detail: '每次施放 E，使 R 剩余冷却减少 1 秒', effects: { linkR: 1 } },
  aftershock: { scope: 'character', characters: ['bomber'], category: 'attack', tier: 'epic', name: '余震', detail: '普攻爆炸追加一次余震，每件提供原爆炸伤害的 18%', effects: { echo: 0.18 } },
  satellite: { scope: 'character', characters: ['engineer'], category: 'attack', tier: 'epic', name: '双星', detail: '增加一颗环绕球，接触敌人时伤害为 200，多颗共用命中间隔', effects: { satellites: 1 } },
  surprise: { scope: 'character', characters: ['mage'], category: 'attack', tier: 'rare', name: '惊喜', detail: '直接命中有 5% 概率引发爆炸，造成一次等量范围伤害', effects: { surprise: 0.05 } },
  capacitor: { scope: 'universal', category: 'tactics', tier: 'rare', name: '蓄能片', detail: '技能伤害 +7%，射手的 R 持续时间也提高 7%', effects: { skillPower: 0.07 } },
  coolant: { scope: 'universal', category: 'tactics', tier: 'rare', name: '冷却剂', detail: 'E 和 R 冷却恢复速度 +10%', effects: { cooling: 0.1 } },
  catalyst: { scope: 'character', characters: ['gambler'], category: 'tactics', tier: 'epic', name: '催化核心', detail: '每次普攻出手使大招冷却减少 0.10 秒', effects: { chargeR: 0.1 } },
  relay: { scope: 'character', characters: ['gambler'], category: 'tactics', tier: 'legendary', name: '回响芯片', detail: '施放 E 时有 25% 概率额外发动一次', effects: { echoE: 0.25 } },
  repeater: { scope: 'character', characters: ['gambler'], category: 'attack', tier: 'epic', name: '连射模块', detail: '普攻每轮有 25% 概率追加一批攻击', effects: { repeat: 0.25 } },
  penetrator: { scope: 'inactive', category: 'attack', tier: 'rare', name: '穿甲弹芯', detail: '投射物多穿透 1 名敌人，每穿过一名敌人增伤 5%，最多四层', effects: { pierce: 1, cutting: 0.05 } },
  lens: { scope: 'character', characters: ['mage'], category: 'tactics', tier: 'rare', name: '扩散透镜', detail: '技能范围和战斧半径 +10%', effects: { skillArea: 0.1, pulseArea: 0.1 } },
  boots: { scope: 'universal', category: 'mobility', tier: 'common', name: '疾行靴', detail: '移动速度提高 8%', effects: { bootSpeed: 0.08 } },
  padding: { scope: 'universal', category: 'survival', tier: 'common', name: '缓冲衬垫', detail: '每件 +5 护甲，可持续叠加', armor: 5 },
  armor: { scope: 'universal', category: 'survival', tier: 'rare', name: '复合护甲', detail: '护甲 +14', effects: { armor: 14 } },
  heart: { scope: 'universal', category: 'survival', tier: 'rare', name: '余烬之心', detail: '每击倒 8 个有效敌人回复 2 点生命，每多一件增加 2 点。全局冷却 3 秒，满血触发也消耗进度，最多保留一次待触发进度。', everyKills: 8, heal: 2, cooldown: 3 },
  ember: { scope: 'character', characters: ['berserker'], category: 'attack', tier: 'epic', name: '燃火印记', detail: '普攻基础伤害 +30', damage: 0.3 },
  gear: { scope: 'universal', category: 'attack', tier: 'common', name: '加速齿轮', detail: '攻速 +4%', effects: { haste: 0.04 } },
  scope: { scope: 'universal', category: 'attack', tier: 'common', name: '瞄准镜', detail: '暴击率 +4%', effects: { crit: 0.04 } },
  ammo: { scope: 'universal', category: 'attack', tier: 'common', name: '强化弹头', detail: '攻击力 +5%', effects: { attack: 0.05 } },
  pack: { scope: 'universal', category: 'survival', tier: 'common', name: '急救包', detail: '治疗与护盾效果 +10%，也影响击杀回血', effects: { healing: 0.1 } },
  splitter: { scope: 'character', characters: ['scout'], category: 'attack', tier: 'epic', name: '分裂装置', detail: '投射物分裂概率 +8%', effects: { split: 0.08 } },
  charge: { scope: 'universal', category: 'attack', tier: 'epic', name: '爆炸核心', detail: '击杀爆炸概率 +8%', effects: { chain: 0.08 } },
  ice: { scope: 'character', characters: ['mage'], category: 'tactics', tier: 'rare', name: '冰霜弹匣', detail: '命中附带减速 0.3 秒', effects: { frost: 0.3 } },
  barrel: { scope: 'character', characters: ['scout'], category: 'attack', tier: 'legendary', name: '多重枪管', detail: '每批追加 1 枚 25% 伤害的投射物', effects: { relicShots: 1 } },
  battery: { scope: 'character', characters: ['bomber'], category: 'tactics', tier: 'epic', name: '过载电池', detail: '爆炸和技能范围 +10%', effects: { area: 0.1 } },
  copy: { scope: 'character', characters: ['gambler'], category: 'attack', tier: 'legendary', name: '量子复制器', detail: '追加普攻概率 +12%', effects: { repeat: 0.12 } },
  spikes: { scope: 'character', characters: ['berserker'], category: 'survival', tier: 'rare', name: '尖刺外壳', detail: '受伤时反击周围敌人，伤害 +200', effects: { thorns: 2 } }
};

// 图标路径使用稳定的配置键，不依赖名称、翻译或掉落顺序。
for (const [id, item] of Object.entries(relics)) item.icon = id;

export const talents = {
  health: { name: '最大生命值', detail: '+3', value: 3, maxLevel: 10 },
  damage: { name: '攻击力', detail: '+2%', value: 0.02, maxLevel: 10, effect: 'attack' },
  defense: { name: '护甲', detail: '+2', value: 2, maxLevel: 10, effect: 'armor' },
  potionDrop: { name: '血包', detail: '普通怪掉率 +1%', base: 0.05, value: 0.01, maxLevel: 10, effect: 'potionDrop' },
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
  '生存': ['health', 'defense', 'potionDrop'],
  '战术': ['armorPenetration', 'healing', 'range']
};

export const talentRules = { awakeningCost: 12, cost: 6 };
