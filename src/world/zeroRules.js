import { world } from '../core/balance.js';

export const zeroRules = {
  center: { x: world.width / 2, y: world.height / 2 },
  spawn: { x: world.width / 2, y: world.height - 400 },
  arenaRadius: 500,
  roadRadius: 130,
  stationRadius: 190,
  weakSeconds: 4,
  weakDamage: 1.3,
  attacksPerCycle: 3,
  attackInterval: 3.8,
  districts: [
    { id: 'storage', name: '储能区', x: 1050, y: 1620, color: '#7360ab',
      guards: ['ranged', 'ranged', 'bomber', 'grunt', 'grunt', 'elite'], eliteRole: 'fan' },
    { id: 'transport', name: '输送区', x: 2880, y: 580, color: '#786344',
      guards: ['charger', 'charger', 'grunt', 'grunt', 'grunt', 'elite'], eliteRole: 'doubleCharge' },
    { id: 'cooling', name: '冷却区', x: 4710, y: 1620, color: '#326d74',
      guards: ['grunt', 'grunt', 'ranged', 'grunt', 'grunt', 'elite'], eliteRole: 'guardian' }
  ]
};

export function onZeroRoad(point, extra = 0) {
  const c = zeroRules.center;
  const radius = zeroRules.roadRadius + extra;
  return Math.abs(point.x - c.x) < radius
    || (Math.abs(point.y - c.y) < radius && point.x > 850 - extra && point.x < 4910 + extra);
}

export function inZeroArena(point, extra = 0) {
  return Math.hypot(point.x - zeroRules.center.x, point.y - zeroRules.center.y) < zeroRules.arenaRadius + extra;
}
