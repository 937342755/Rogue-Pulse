export const viewport = { width: 960, height: 540 };
export const world = { width: 5760, height: 3240 };

// 周目只记录进度，难度由玩家在开始每轮远征前选择。
export const difficulties = {
  normal: { name: '标准', health: 1, damage: 1, speed: 1 },
  relaxed: { name: '轻松', health: 0.75, damage: 0.65, speed: 0.85 },
  hard: { name: '困难', health: 1.6, damage: 1.3, speed: 1.15 },
  nightmare: { name: '噩梦', health: 2.5, damage: 1.65, speed: 1.3 }
};

export const enemies = {
  maxOnScreen: 150,
  firstSpawn: 0.35,
  minSpawnInterval: 0.12,
  initialSpawnExtra: 0.34,
  spawnRampSeconds: 32,
  healthDoublingSeconds: 180,
  damageDoublingSeconds: 480,
  baseSpeed: 64,
  speedVariation: 16,
  extraSpeedLimit: 52,
  speedRampSeconds: 220,
  baseDamage: 8,
  slowedSpeedMultiplier: 0.48
};

export const campaign = {
  floors: ['雾林', '锈原', '暗礁', '熔井', '断层', '零域'],
  bosses: ['守门者', '裂空者', '脉冲核心', '熔炉巨像', '断层监军', '零域主宰'],
  // 先抽品质再抽具体遗物，扩充图鉴不会稀释其他品质的概率。
  relicWeights: [
    { common: 75, rare: 21, epic: 3.5, legendary: 0.5 },
    { common: 58, rare: 31, epic: 9, legendary: 2 },
    { common: 44, rare: 35, epic: 16, legendary: 5 },
    { common: 38, rare: 36, epic: 19, legendary: 7 },
    { common: 32, rare: 37, epic: 22, legendary: 9 },
    { common: 26, rare: 38, epic: 24, legendary: 12 }
  ],
  // 每个区域都有独立的商店和宝箱，防止随机点位扎堆。
  sectors: { columns: 3, rows: 2, chests: 3 },
  market: { priceStep: { chest: 2, shop: 3 }, priceCap: 0.5, coverage: 0.8, goldRate: 120 },
  aftermath: { spawnInterval: 1.5, moveRate: 0.65, dangerRate: 0.4, goldRate: 40, xpRate: 40, lootRate: 0.4 },
  chestPrice: 28, potionCount: 10,
  // 原型中由遗物决定输出路线，保留旧规则方便对照试玩。
  relicBuild: true,
  dangerStep: 60, priceGrowth: 0.12, goldPerXp: 2,
  cores: { elite: 1, eliteLimit: 5, boss: 5, price: 2, slots: 5 },
  relayRadius: 300, relaySeconds: [18, 23, 28, 32, 37, 45],
  bossHealth: [115, 360, 850, 1450, 2600, 4800],
  bossChecks: {
    4: { seconds: 125, power: 1.25, pulseEvery: 6, pulseDamage: 25 },
    5: { seconds: 115, power: 1.5, pulseEvery: 5, pulseDamage: 32 },
    6: { seconds: 105, power: 1.85, pulseEvery: 4, pulseDamage: 40, final: true }
  },
  shopPrice: 42, healPrice: 10, healAmount: 25,
  purchaseLimits: { common: 6, rare: 4, epic: 4, legendary: 2 },
  upgradeCost: { common: 3, rare: 4, epic: 5 },
  lightning: { dwell: 6, roamRadius: 72, warning: 1.4, radius: 82, damage: 25 },
  eliteEvery: 19, ringEvery: 29, ringWarning: 1.6, interactionRange: 46
};

export const combatBalance = {
  surge: { seconds: 12, damage: 1.5, haste: 1.3 },
  hitProtection: 0.65,
  burstSpacing: 0.18, projectileSpread: 0.17
};

// 按本周目实际战斗秒数计算。普通敌人生命每三分钟翻倍，首领使用更缓的曲线。
export function enemyGrowth(seconds, doublingSeconds = enemies.healthDoublingSeconds) {
  return 2 ** (seconds / doublingSeconds);
}
