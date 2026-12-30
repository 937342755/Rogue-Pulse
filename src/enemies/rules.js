// 第六阶段首轮保守数值，独立于危险等级的生命与攻击成长。
export const encounterRules = {
  charge: { warning: 0.8, seconds: 0.55, speed: 300, cooldown: 4.8, range: 330 },
  doubleCharge: { warning: 0.9, secondWarning: 0.7, recovery: 1.1 },
  fan: { warning: 0.65 },
  guardian: { radius: 145, armor: 15 },
  bomber: { warning: 1.25, radius: 58, damage: 10, cooldown: 4.5, range: 350 },
  slow: { count: 8, radius: 100, amount: 0.2 },
  vent: { count: 8, radius: 65, warning: 1.4, interval: 6, damage: 12 }
};

export function eliteRoles(floor) {
  return floor === 1 ? ['fan'] : floor === 2 ? ['fan', 'charger']
    : floor === 3 ? ['fan', 'charger', 'guardian']
      : floor === 4 ? ['fan', 'guardian', 'bomber']
        : ['fan', 'guardian', 'bomber', 'doubleCharge'];
}

export function eliteRole(floor) {
  const roles = eliteRoles(floor);
  return roles.length === 1 ? roles[0] : roles[Math.floor(Math.random() * roles.length)];
}

// 新怪替换部分普通刷新，不额外增加总量，也不提前进入第一层。
export function ordinaryRole(floor, ranged, roll = Math.random()) {
  if (floor >= 4 && roll < 0.12) return 'bomber';
  if (floor >= 2 && roll < (floor >= 4 ? 0.28 : 0.18)) return 'charger';
  return ranged ? 'ranged' : 'grunt';
}
