import { combatBalance, viewport } from './data/balance.js';
import { relics, talents, upgradeTier } from './data/progression.js';
import { weaponTypes } from './data/weapons.js';
import { distance } from './math.js';

const projectileRange = Math.hypot(viewport.width, viewport.height);
export const attackCount = weapon => 1 + weapon.count;

// 第一个攻击单位始终全伤害。额外弹量与额外批次分别乘算。
function unitDamage(type, damage, index) {
  return index === 0 ? damage : damage * upgradeTier(type, 'count').bonus / 100;
}

export function createWeapon() {
  return {
    readyIn: 0, burstIn: 0, pending: 0, firstBatch: true,
    interval: 0, damage: 0, bursts: 0, count: 0,
    hits: new Map()
  };
}

function damageEnemy(enemy, damage) {
  // 百分比伤害可能产生浮点尾差，避免剩余极小生命值多吃一发。
  enemy.hp = Math.round((enemy.hp - damage) * 1e6) / 1e6;
  enemy.hitIn = 0.12;
}

function blast(state, x, y, radius, damage, color, slowDuration = 0) {
  for (const enemy of state.enemies) {
    if (enemy.hp > 0 && Math.hypot(x - enemy.x, y - enemy.y) <= radius + enemy.r) {
      damageEnemy(enemy, damage);
      enemy.slowIn = Math.max(enemy.slowIn, slowDuration);
    }
  }
  state.rings.push({ x, y, radius, color, age: 0 });
}

export function orbitalPosition(state, index, count, type) {
  const angle = state.elapsed * type.angularSpeed + index * Math.PI * 2 / count;
  return { x: state.player.x + Math.cos(angle) * type.orbitRadius, y: state.player.y + Math.sin(angle) * type.orbitRadius };
}

function firePulse(state, type, target, damage, count) {
  const player = state.player;
  for (let i = 0; i < count; i++) {
    blast(state, player.x, player.y, type.radius + i * type.radiusPerWave, unitDamage(type, damage, i), type.blastColor);
  }
}

function throwBombs(state, type, target, damage, count) {
  const player = state.player;
  const targets = state.enemies.filter(enemy => enemy.hp > 0).sort((a, b) => distance(player, a) - distance(player, b));
  for (let i = 0; i < count; i++) {
    const landing = targets[i] || target;
    const offset = i - (count - 1) / 2;
    state.bombs.push({
      type, x: player.x, y: player.y,
      tx: landing.x + offset * 23,
      ty: landing.y + offset * 15,
      age: 0, damage: unitDamage(type, damage, i)
    });
  }
}

function fireProjectiles(state, type, target, damage, count) {
  const player = state.player;
  const direction = Math.atan2(target.y - player.y, target.x - player.x);
  for (let i = 0; i < count; i++) {
    // 主弹始终对准目标，追加弹从中心向两侧交替展开。
    const offset = Math.ceil(i / 2) * (i % 2 ? -1 : 1);
    const angle = direction + offset * combatBalance.projectileSpread;
    state.bullets.push({
      type, x: player.x - Math.sin(direction) * offset * 7, y: player.y + Math.cos(direction) * offset * 7,
      vx: type.speed * Math.cos(angle), vy: type.speed * Math.sin(angle),
      rangeLeft: projectileRange, damage: unitDamage(type, damage, i), hits: type.piercing ? new Set() : null
    });
  }
}

const fireByBehavior = { pulse: firePulse, bomb: throwBombs, projectile: fireProjectiles };

function updateOrbit(state, weapon, type, count, damage, interval) {
  // 同一敌人共用命中冷却，多个火球增加覆盖范围。
  for (const [enemy, until] of weapon.hits) {
    if (until <= state.elapsed || enemy.hp <= 0) weapon.hits.delete(enemy);
  }
  for (let i = 0; i < count; i++) {
    const orb = orbitalPosition(state, i, count, type);
    for (const enemy of state.enemies) {
      if (enemy.hp > 0 && !weapon.hits.has(enemy) && distance(orb, enemy) <= enemy.r + type.hitRadius) {
        damageEnemy(enemy, unitDamage(type, damage, i));
        weapon.hits.set(enemy, state.elapsed + interval);
      }
    }
  }
}

export function updateWeapons(state, progress, delta) {
  const player = state.player;
  let target = null;
  for (const enemy of state.enemies) {
    if (!target || distance(player, enemy) < distance(player, target)) target = enemy;
  }
  for (const [key, weapon] of Object.entries(state.weapons)) {
    const type = weaponTypes[key];
    const speedMultiplier = 1 + weapon.interval * upgradeTier(type, 'interval').bonus / 100;
    const interval = type.interval / speedMultiplier;
    const count = attackCount(weapon);
    const talentDamage = type.talent ? progress[type.talent] * talents[type.talent].value : 0;
    const relicDamage = state.relics.has('ember') ? relics.ember.damage : 0;
    const damageMultiplier = 1 + weapon.damage * upgradeTier(type, 'damage').bonus / 100;
    const damage = (type.damage + talentDamage + relicDamage) * damageMultiplier;
    if (type.behavior === 'orbit') {
      updateOrbit(state, weapon, type, count, damage, interval);
      continue;
    }
    weapon.readyIn = Math.max(0, weapon.readyIn - delta);
    weapon.burstIn -= delta;
    // readyIn 管整轮冷却，burstIn 管轮内连发，count 只影响每批的弹量。
    if (!weapon.pending && !weapon.readyIn && target) {
      weapon.pending = 1 + weapon.bursts;
      weapon.firstBatch = true;
      weapon.readyIn = interval;
      weapon.burstIn = 0;
    }
    if (weapon.pending && weapon.burstIn <= 0) {
      const countPerRound = 1 + weapon.bursts;
      const batchDamage = weapon.firstBatch ? damage : damage * upgradeTier(type, 'bursts').bonus / 100;
      if (target) fireByBehavior[type.behavior](state, type, target, batchDamage, count);
      weapon.firstBatch = false;
      weapon.pending -= 1;
      weapon.burstIn = Math.min(combatBalance.burstSpacing, interval / countPerRound);
    }
  }
}

export function updateProjectiles(state, delta) {
  state.bullets = state.bullets.filter(bullet => {
    bullet.x += bullet.vx * delta;
    bullet.y += bullet.vy * delta;
    const { type } = bullet;
    if (type.piercing) {
      for (const enemy of state.enemies) {
        if (enemy.hp > 0 && !bullet.hits.has(enemy) && distance(bullet, enemy) <= enemy.r + type.hitRadius) {
          damageEnemy(enemy, bullet.damage);
          bullet.hits.add(enemy);
        }
      }
    }
    const target = !type.piercing && state.enemies.find(enemy => enemy.hp > 0 && distance(bullet, enemy) <= enemy.r + type.hitRadius);
    if (target) {
      if (type.blastRadius) blast(state, bullet.x, bullet.y, type.blastRadius, bullet.damage, type.blastColor, type.slowDuration);
      else damageEnemy(target, bullet.damage);
      return false;
    }
    // 子弹可穿越地图边界，按实际飞行距离回收。
    bullet.rangeLeft -= type.speed * delta;
    return bullet.rangeLeft > 0;
  });

  state.bombs = state.bombs.filter(bomb => {
    bomb.age += delta;
    const { type } = bomb;
    if (bomb.age < type.fuse) return true;
    blast(state, bomb.tx, bomb.ty, type.blastRadius, bomb.damage, type.blastColor, type.slowDuration);
    return false;
  });

  state.rings = state.rings.filter(ring => (ring.age += delta) < 0.34);
}
