export const viewport = { width: 960, height: 540 };
export const world = { width: 5760, height: 3240 };

// 周目只记录进度，难度由玩家在开始每轮远征前选择。
export const difficulties = {
  normal: { name: '标准', health: 1, damage: 1, speed: 1, coreRate: 1 },
  relaxed: { name: '轻松', health: 0.75, damage: 0.65, speed: 0.85, coreRate: 1 },
  hard: { name: '困难', health: 1.6, damage: 1.3, speed: 1.15, coreRate: 1.3 },
  nightmare: { name: '噩梦', health: 2.5, damage: 1.65, speed: 1.3, coreRate: 1.6 }
};

export const enemies = {
  // 所有敌方子弹共用倍率，不影响敌人移动、重砸和玩家武器。
  projectileSpeedRate: 0.75,
  eliteVolley: { interval: 2.4, count: 3, enhancedCount: 5, angleStep: 0.34 },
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

export const earlySkirmish = {
  lastFloor: 2, spawnInterval: 4 / 3, reinforcedChance: 1 / 3,
  rangedWarning: 0.42, goldRate: 160, xpRate: 133
};

export function earlyMob(state, enemy) {
  return state.floor <= earlySkirmish.lastFloor && state.phase !== 'cleared'
    && (enemy.kind === 'grunt' || enemy.kind === 'ranged');
}

export const campaign = {
  floors: ['雾林', '锈原', '暗礁', '熔井', '断层', '零域'],
  bosses: ['守门者', '裂空者', '脉冲核心', '熔炉巨像', '断层监军', '零域主宰'],
  // 各来源品质表与掉落率在 data/loot.js 独立配置。
  // 每个区域都有独立的商店和宝箱，防止随机点位扎堆。
  sectors: { columns: 3, rows: 2, chests: 3 },
  market: { priceStep: { chest: 2, shop: 3 }, priceCap: 0.5, coverage: 0.8, goldRate: 120 },
  aftermath: { safeSeconds: 120, spawnInterval: 1.5, moveRate: 0.65, cycleTimeRate: 0.4, goldRate: 40, xpRate: 40, lootRate: 0.4 },
  chestPrice: 28, potionCount: 10,
  // 沿用信标与无工坊的远征模式。局内天赋由 progression.js 单独结算。
  relicBuild: true,
  danger: { baseInterval: 60, intervals: [[12, 10], [8, 15], [5, 20], [3, 30]], healthPerLevel: 0.04, damagePerLevel: 0.02, speedPerLevel: 0.008, maxSpeedBonus: 0.3 },
  bossUnlockKills: [200, 300, 500, 700, 1000, 200],
  keyHintAfter: 150,
  priceGrowth: 0.12, goldPerXp: 5,
  cores: { eliteChance: 0.3, elite: [1, 1, 2, 2, 3, 3], boss: [5, 7, 9, 11, 13, 15],
    dangerStep: 0.02, specialCost: 1, slots: 3, refreshEvery: 2 },
  relayRadius: 300, relaySeconds: [18, 23, 28, 32, 37, 45], relayAfterBossRate: 2,
  bossHealth: [120, 280, 550, 900, 1400, 2100],
  bossAttack: [15, 18, 21, 24, 27, 30],
  bossArmor: [10, 15, 20, 25, 30, 35],
  bossSpeed: [60, 65, 70, 75, 80, 85],
  shopPrice: 42, healPrice: 10, healAmount: 25,
  goldShop: { slots: 3, minPurchases: 3, maxPurchases: 6 },
  purchaseLimits: { common: 6, rare: 4, epic: 4, legendary: 2 },
  upgradeCost: { common: 3, rare: 3, epic: 3, legendary: 3 },
  shardShop: { purchasesPerSlot: 3 },
  recyclePrice: { common: 3, rare: 5, epic: 8, legendary: 12, scarlet: 18 },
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
