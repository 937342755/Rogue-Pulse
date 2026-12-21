// 每个角色的主动能力和三种局外觉醒。觉醒解锁后可在局外自由切换。
export const kits = {
  scout: {
    e: { name: '贯穿射击', cd: 5, detail: '向最近敌人射出贯穿直线，造成 10 点伤害', damage: 10, line: 38, radius: 650 },
    r: { name: '弹幕风暴', cd: 26, detail: '向周围连续扫射 6 波，每波 5 点伤害', damage: 5, radius: 320, waves: 6, delay: 0.4 },
    traits: [
      ['双联弹匣', '普攻每轮追加一批，暴击率 +8%', { bursts: 1, crit: 0.08 }],
      ['穿云', 'E 加宽一倍并追加一次射击', { wide: 1, doubleE: 1 }],
      ['火力接续', '每轮普攻缩短 R 冷却 0.5 秒', { chargeR: 0.5 }]
    ]
  },
  bomber: {
    e: { name: '集束弹', cd: 6, detail: '在最近敌人脚下连爆 3 次，每次 5 点伤害', damage: 5, radius: 120, target: true, waves: 3, delay: 0.25 },
    r: { name: '焦土', cd: 30, detail: '周身巨爆，造成 32 点伤害并点燃目标', damage: 32, radius: 390, ignite: true },
    traits: [
      ['震荡弹头', '普攻爆炸追加一次 50% 伤害的余震', { echo: 0.5 }],
      ['高爆装药', 'E 和 R 半径 +35%，技能伤害 +25%', { skillArea: 0.35, skillPower: 0.25 }],
      ['引信', '每击杀一名敌人缩短 E 冷却 0.25 秒', { killE: 0.25 }]
    ]
  },
  engineer: {
    e: { name: '双符令', cd: 8, detail: '召唤两张符纸，持续 6 秒。部署时对近身敌人造成 3 点伤害',
      damage: 3, radius: 110, summon: { count: 2, seconds: 6 } },
    r: { name: '四方玉阵', cd: 29, detail: '召唤四枚青玉法器，持续 10 秒。展开时对周围造成 8 点伤害',
      damage: 8, radius: 220, summon: { count: 4, seconds: 10 } },
    traits: [
      ['伴飞', '额外携带两张自动攻击的符纸', { drones: 2 }],
      ['电弧', 'E 连续释放两次，对受控目标增伤 50%', { doubleE: 1, shatter: 0.5 }],
      ['超频', '施放技能后普攻加速 70%，持续 4 秒', { afterCast: 0.7 }]
    ]
  },
  mage: {
    e: { name: '霜环', cd: 6, detail: '冻结周围敌人 2 秒，造成 9 点伤害', damage: 9, radius: 245, freeze: 2 },
    r: { name: '陨星雨', cd: 27, detail: '追踪最近目标，降下 6 颗陨星，每颗 9 点伤害', damage: 9, radius: 150, target: true, track: true, waves: 6, delay: 0.4, ignite: true },
    traits: [
      ['霜火', '普攻附带减速，冰火共存时追加 2 点伤害', { frost: 1, reaction: 2 }],
      ['极寒', 'E 冻结延长 1 秒，技能对受控目标增伤 80%', { longFreeze: 1, frozenPower: 0.8 }],
      ['星落', '使用 E 后缩短 R 冷却 5 秒', { linkR: 5 }]
    ]
  },
  berserker: {
    e: { name: '回旋斩', cd: 4, detail: '横扫周围，造成 12 点伤害，每命中一人回复 1 点，最多 6 点', damage: 12, radius: 190, heal: 6 },
    r: { name: '血怒', cd: 29, detail: '震击造成 25 点伤害，获得 3 秒无敌', damage: 25, radius: 310, invulnerable: 3 },
    traits: [
      ['逆战', '每损失 1% 生命，攻速 +1.5%', { rage: 1.5 }],
      ['血轮', 'E 再斩一次，技能半径 +20%', { doubleE: 1, skillArea: 0.2 }],
      ['铁血', '受击反击周围敌人，并缩短 R 冷却 2 秒', { thorns: 6, hurtR: 2 }]
    ]
  },
  gambler: {
    e: { name: '翻牌', cd: 5, detail: '攻击最近目标周围，随机造成 6 至 18 点伤害', damage: 6, roll: 12, radius: 160, target: true },
    r: { name: '满堂彩', cd: 25, detail: '连续掷出 4 次范围攻击，每次随机造成 5 至 16 点伤害', damage: 5, roll: 11, radius: 330, waves: 4, delay: 0.4 },
    traits: [
      ['连庄', '每轮普攻有 40% 概率追加一批', { repeat: 0.4 }],
      ['出千', 'E 和 R 的随机伤害总是取最大值', { loaded: 1 }],
      ['押注', '每次施放技能有 30% 概率返还本次冷却', { refund: 0.3 }]
    ]
  }
};
