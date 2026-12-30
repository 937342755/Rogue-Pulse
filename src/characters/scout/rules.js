export const shooterRules = {
  range: 8 * 40,
  capacity: 18, reload: 1.05, rollTime: 0.22, rollSpeed: 480,
  hatRadius: 175, hatTime: 2, eliteTaunt: 1, hatDamage: 4,
  overdriveTime: 6, overdriveHaste: 0.45, overdriveReload: 0.6,
  pressureHits: 4, pressureTime: 3
};

export function magazineCapacity(state) {
  return shooterRules.capacity + (state?.effects.extraAmmo ?? 0);
}
