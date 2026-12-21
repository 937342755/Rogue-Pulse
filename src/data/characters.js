export const characters = {
  scout: {
    name: '射手', maxHp: 100, speed: 225, radius: 12,
    passive: '快速装填 · 攻速 +15%，暴击率 5%', effects: { haste: 0.15, crit: 0.05 },
    paths: ['连发', '弹幕', '暴击'],
    color: '#8fe6dc', outline: '#315c58', attack: 'rifle'
  },
  bomber: {
    name: '爆破专家', maxHp: 100, speed: 225, radius: 12,
    passive: '爆炸半径 +25%，攻速 −10%', effects: { area: 0.25, haste: -0.1 },
    paths: ['爆破', '燃烧', '连锁'],
    color: '#ffc453', outline: '#755128', attack: 'rocket'
  },
  engineer: {
    name: '召唤师', sprite: 'meiyan', maxHp: 100, speed: 202.5, radius: 12,
    passive: '常驻一张自动攻击的符纸，移速 −10%', effects: { drones: 1 },
    paths: ['环绕', '穿透', '召唤'],
    color: '#adcbff', outline: '#394e74', attack: 'rail'
  },
  mage: {
    name: '元素使', maxHp: 100, speed: 225, radius: 12,
    passive: '命中附燃烧，异常持续 +30%，直伤 −10%', effects: { burn: 1, duration: 0.3, power: -0.1 },
    paths: ['燃烧', '冰冻', '反应'],
    color: '#d099ff', outline: '#643e80', attack: 'prism'
  },
  berserker: {
    name: '近战', maxHp: 150, speed: 225, radius: 12,
    passive: '生命 +50%，远距伤害 −20%', effects: { rangedPenalty: 0.2 },
    paths: ['近战', '吸血', '反伤'],
    color: '#ff9279', outline: '#843e37', attack: 'axe'
  },
  gambler: {
    name: '赌徒', maxHp: 80, speed: 225, radius: 12,
    passive: '史诗和传说权重 +50%，生命 −20%', effects: { luck: 0.5 },
    paths: ['暴击', '触发', '遗物'],
    color: '#e4eb89', outline: '#616b30', attack: 'dice'
  }
};

export const defaultCharacter = 'scout';

// 首版开放三种战斗定位，暂存角色的存档仍按原标识读取。
export const playableCharacters = ['scout', 'berserker', 'engineer'];
