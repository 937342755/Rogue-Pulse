import { rarities } from './progression.js';

// 红色是天赋专用品质，不会加入遗物、商店或碎片池。
export const talentRarities = { ...rarities, red: { name: '核心', color: '#ff476b' } };

// 每 3 级给一次选择，只有候选品质受层数限制。
export const draftRules = {
  interval: 3,
  tiers: {
    rare: { floor: 1, points: 0 },
    epic: { floor: 2, points: 2 },
    legendary: { floor: 3, points: 3 },
    red: { floor: 3, points: 0 }
  }
};

// 每条路线先解锁入口。每一级文案描述当前完整效果，升级替换上一级。
// route 选择路线徽记，skill 仅用于说明实际强化的普攻、E 或 R。
export const runTalents = {
  pressureMagazine: {
    skill: 'attack', route: '集火', name: '压制弹匣', tier: 'rare', starter: true,
    ranks: [4, 3].map(n => `同一目标累计命中 ${n} 轮进入压制，3 秒内受到的普攻伤害提高 15%。换弹保留计数。`)
  },
  aimedStrike: {
    skill: 'attack', route: '集火', name: '定点射击', tier: 'rare',
    ranks: [1, 2].map(n => `每个弹匣首次对同一敌人触发压制时，该发追加 ${n} 倍单发伤害。`)
  },
  pressureBurst: {
    skill: 'attack', route: '集火', name: '破片标记', tier: 'rare',
    ranks: [0.7, 1.4].map(n => `带有压制或计数的敌人死亡时，向周围释放 ${n} 倍单发伤害的破片。破片击杀不连锁。`)
  },
  rupture: {
    skill: 'attack', route: '集火', name: '弱点破裂', tier: 'epic',
    ranks: ['触发压制时引爆目标，对它和周围敌人造成 1.5 倍单发伤害。']
  },
  lockOn: {
    skill: 'attack', route: '集火', name: '火力锁定', tier: 'red',
    ranks: ['每次触发压制，下一轮三连发伤害提高 50%，额外穿透 1 人。可转火，不叠存。']
  },

  hatBlast: {
    skill: 'e', route: '诱爆', name: '爆破帽檐', tier: 'rare', starter: true,
    ranks: ['E 的帽子消失时爆炸，造成 400 点基础范围伤害。', '帽子爆炸造成 400 点基础伤害，0.4 秒后原地再炸一次，威力为首次的 50%。']
  },
  hatBeacon: {
    skill: 'e', route: '诱爆', name: '诱饵标记', tier: 'rare', standalone: true,
    ranks: [10, 20].map(n => `帽子范围内的敌人受到的普攻伤害提高 ${n}%，离开后保留 1 秒。与压制取较高值。`)
  },
  recoverBeacon: {
    skill: 'e', route: '诱爆', name: '回收信号', tier: 'rare', standalone: true,
    ranks: [0.3, 0.6].map(n => `帽子范围内每击杀一名敌人，E 冷却减少 ${n} 秒。每顶帽子最多减 1.5 秒。`)
  },
  primeHat: {
    skill: 'e', route: '诱爆', name: '引线充能', tier: 'epic',
    ranks: ['普攻命中帽子范围内的敌人，为爆炸增加 100 点基础伤害。每轮至多一次，每顶帽子最多 300 点。']
  },
  dualDecoy: {
    skill: 'e', route: '诱爆', name: '双面诱饵', tier: 'red',
    ranks: ['帽子爆炸时在脚下留下一顶副帽，0.8 秒后以相同威力再炸一次。副帽不嘲讽，不触发后续效果。']
  },

  overPierce: {
    skill: 'r', route: '过载', name: '过载穿透', tier: 'rare', starter: true,
    ranks: [1, 2].map(n => `R 快速装填期间，每发子弹额外穿透 ${n} 名敌人。`)
  },
  heavyOpening: {
    skill: 'attack', route: '过载', name: '首发重弹', tier: 'rare', standalone: true,
    ranks: [1, 2].map(n => `每次装填后，第一轮三连发额外穿透 ${n} 名敌人。R 补满也能触发。`)
  },
  lastRound: {
    skill: 'r', route: '过载', name: '末轮追击', tier: 'rare', standalone: true,
    ranks: [1, 2].map(n => `打空弹匣且最后一轮命中时，R 冷却减少 ${n} 秒。每个弹匣限一次。`)
  },
  extendDrive: {
    skill: 'r', route: '过载', name: '弹匣接力', tier: 'epic',
    ranks: ['R 期间每次完成空仓装填，延长过载 1.5 秒。每次开大最多延长 3 秒。']
  },
  overBlast: {
    skill: 'r', route: '过载', name: '超载弹头', tier: 'red',
    ranks: ['R 期间，每轮三连发的首次主弹命中都会引发范围爆炸，造成 1.8 倍单发伤害。']
  }
};
