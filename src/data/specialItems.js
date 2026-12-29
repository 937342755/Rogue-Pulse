// 猩红直接复用普通遗物的加减属性逻辑。深渊按当前持有量计算，避免读档重复叠加。
const scarlet = { tier: 'scarlet', scope: 'special', universal: true };
const abyss = { tier: 'abyss', scope: 'special', universal: true };

export const specialItems = {
  emberCoil: { ...scarlet, category: 'attack', name: '赤焰增幅器',
    detail: '普攻伤害 +30%', effects: { power: 0.3 } },
  undyingHeart: { ...scarlet, category: 'survival', name: '不灭心室',
    detail: '最大生命值 +45', effects: { maxHealth: 45 } },
  crimsonWall: { ...scarlet, category: 'survival', name: '绯红壁垒',
    detail: '护甲 +35', effects: { armor: 35 } },
  riftDrill: { ...scarlet, category: 'attack', name: '裂界尖锥',
    detail: '护甲穿透 +20，普攻伤害 +10%', effects: { armorPenetration: 20, power: 0.1 } },

  brokenIdol: { ...abyss, category: 'attack', name: '破碎神格',
    modifiers: { damage: 0.45, incoming: 0.25 } },
  leadStar: { ...abyss, category: 'survival', name: '铅星之铠',
    modifiers: { armor: 60, speed: -0.12 } },
  forbiddenClock: { ...abyss, category: 'tactics', name: '禁忌时钟',
    modifiers: { skillHaste: 70, basic: -0.2 } },
  hungryEngine: { ...abyss, category: 'attack', name: '饥饿引擎',
    modifiers: { basic: 0.4, haste: 0.2, cooldown: 0.35 } },
  lastChalice: { ...abyss, category: 'attack', name: '残命圣杯',
    modifiers: { damagePerStep: 0.08, healing: -0.25 } }
};

// 首件全效。收益与代价共用同一条曲线，随件数增加趋近三倍。
export function abyssWeight(count) {
  return 3 * count / (count + 2);
}

// 图鉴显示首件，背包显示已持有合计，商店预览兑换后的合计。
export function abyssPreview(key, count = 1) {
  const mods = specialItems[key].modifiers;
  const value = (stat, scale = 100) => Number((mods[stat] * abyssWeight(count) * scale).toFixed(2));
  switch (key) {
    case 'brokenIdol': return ['全伤害 +' + value('damage') + '%', '受到伤害 +' + value('incoming') + '%'];
    case 'leadStar': return ['护甲 +' + value('armor', 1), '移动速度 ' + value('speed') + '%'];
    case 'forbiddenClock': return ['技能急速 +' + value('skillHaste', 1), '普攻伤害 ' + value('basic') + '%'];
    case 'hungryEngine': return ['普攻 +' + value('basic') + '%，攻速 +' + value('haste') + '%', 'E、R 冷却 +' + value('cooldown') + '%'];
    case 'lastChalice': return ['每损失 10% 生命，全伤害 +' + value('damagePerStep') + '%', '治疗与护盾 ' + value('healing') + '%'];
  }
}

for (const [key, item] of Object.entries(specialItems)) {
  if (item.tier === 'abyss') item.detail = abyssPreview(key).join('，');
}

export function abyssBonus(state, key, stat) {
  const count = state.relics?.get(key);
  return count ? specialItems[key].modifiers[stat] * abyssWeight(count) : 0;
}

export function specialPool(tier) {
  return Object.keys(specialItems).filter(key => {
    const item = specialItems[key];
    return item.tier === tier && item.universal && !item.retired;
  });
}

export function drawSpecial(tier) {
  const pool = specialPool(tier);
  return pool[Math.floor(Math.random() * pool.length)];
}
