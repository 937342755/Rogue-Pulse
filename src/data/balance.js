export const viewport = { width: 960, height: 540 };
export const world = { width: 2880, height: 1620 };

export const enemies = {
  maxOnScreen: 150,
  firstSpawn: 0.35,
  minSpawnInterval: 0.12,
  initialSpawnExtra: 0.45,
  spawnRampSeconds: 32,
  healthStepSeconds: 22,
  baseSpeed: 90,
  speedVariation: 26,
  extraSpeedLimit: 125,
  speedRampSeconds: 220,
  baseDamage: 10,
  damageStep: 2,
  damageStepSeconds: 35,
  slowedSpeedMultiplier: 0.48
};

export const combatBalance = {
  hitProtection: 0.65, pickupRadius: 18, magnetRadius: 64, magnetSpeed: 270,
  burstSpacing: 0.18, projectileSpread: 0.17
};
