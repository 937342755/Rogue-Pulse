import { manualTarget } from './aim.js';
import { droneCount, shorten } from './skills.js';
import { combatBalance, viewport } from './data/balance.js';
import { relics } from './data/progression.js';
import { weaponTypes } from './data/weapons.js';
import { distance, extraTriggers } from './math.js';
import { hit, areaHit } from './effects.js';
import { shooterRules } from './data/shooter.js';
import { shooterImpact, shooterVolley, spendRound } from './shooter.js';
import { attackRange } from './stats.js';

const projectileRange = Math.hypot(viewport.width, viewport.height);
export function attackCount(weapon, extra = 0) {
  return 1 + extra + (weapon.branch === 'spread' ? weapon.level - 2 : 0);
}

function scaledAttack(weapon, type) {
  if (weapon.branch === 'spread' && weapon.level === 5) return { ...type, fullSpread: true };
  return type;
}

function heavyStrike(weapon, round) {
  return weapon.branch === 'heavy' && round % (weapon.level === 3 ? 3 : 2) === 0;
}

function weaponHit(state, type, enemy, damage, crit) {
  hit(state, enemy, damage, crit);
  if (type.shock) areaHit(state, enemy, 75, damage * 0.35);
}

// 一轮普攻只记录首次主击。连发、穿透、多弹和次级爆炸不会重复累计。
function countGrenadeHit(state, attack, target) {
  if (!attack || attack.counted || !state.effects.grenade) return;
  attack.counted = true;
  state.grenadeHits = (state.grenadeHits ?? 0) + 1;
  if (state.grenadeHits < 5) return;
  state.grenadeHits = 0;
  state.echoes.push({ x: target.x, y: target.y, radius: 95, delay: 0.12,
    damage: attack.damage * state.effects.grenade });
}

// 第一个攻击单位始终全伤害。额外弹量与额外批次分别乘算。
function unitDamage(type, damage, index) {
  return index === 0 || type.fullSpread ? damage : damage * 0.5;
}

export function createWeapon() {
  return {
    readyIn: 0, burstIn: 0, pending: 0, rounds: 0,
    level: 1, branch: null
  };
}

function blast(state, type, x, y, radius, damage) {
  const { blastColor: color, slowDuration = 0 } = type;
  const fx = state.effects;
  radius *= 1 + (fx.area ?? 0);
  damage *= 1 + (fx.blastPower ?? 0);
  if (fx.echo) state.echoes.push({ x, y, radius, damage: damage * fx.echo, delay: 0.35 });
  for (const enemy of state.enemies) {
    if (enemy.hp > 0 && Math.hypot(x - enemy.x, y - enemy.y) <= radius + enemy.r) {
      enemy.slowIn = Math.max(enemy.slowIn, slowDuration * (1 + (fx.duration ?? 0)));
      weaponHit(state, type, enemy, damage);
    }
  }
  state.rings.push({ x, y, radius, color, age: 0 });
}

export function orbitalPosition(state, index, count, type) {
  const angle = state.elapsed * type.angularSpeed + index * Math.PI * 2 / count;
  return { x: state.player.x + Math.cos(angle) * type.orbitRadius, y: state.player.y + Math.sin(angle) * type.orbitRadius };
}

function fireProjectiles(state, type, target, damage, count, volley, baseBatch = true, batchIndex = 0, attack) {
  const player = state.player;
  const fullCount = count + (state.effects.extraShots ?? 0);
  const totalCount = fullCount + (state.effects.relicShots ?? 0);
  if (type.piercing) damage *= 1 + (state.effects.railPower ?? 0);
  const direction = Math.atan2(target.y - player.y, target.x - player.x);
  for (let i = 0; i < totalCount; i++) {
    // 主弹始终对准目标，追加弹从中心向两侧交替展开。
    const offset = Math.ceil(i / 2) * (i % 2 ? -1 : 1);
    // 多重枪管的副弹保持近似平行，避免八格距离时整组副弹偏离瞄准线。
    const spread = i < fullCount ? combatBalance.projectileSpread : 0.015;
    const angle = direction + offset * spread
      + (volley ? ((batchIndex % 3) - 1) * volley.offset : 0);
    state.bullets.push({
      type, x: player.x - Math.sin(direction) * offset * 7, y: player.y + Math.cos(direction) * offset * 7,
      vx: type.speed * Math.cos(angle), vy: type.speed * Math.sin(angle),
      rangeLeft: attackRange(state, volley ? shooterRules.range : projectileRange),
      damage: i < fullCount ? unitDamage(type, damage, i) : damage * 0.25,
      hits: type.piercing || state.effects.pierce || volley?.pierce ? new Set() : null,
      volley, attack: baseBatch && i === 0 ? attack : null, extra: !baseBatch || i > 0
    });
  }
}

function cleave(state, type, target, damage, count, _volley, baseBatch, _index, attack) {
  const { x, y } = state.player;
  const radius = attackRange(state, type.radius) * (1 + (state.effects.pulseArea ?? 0));
  const aim = Math.atan2(target.y - y, target.x - x);
  for (let i = 0; i < count; i++) {
    const angle = aim + i * Math.PI * 2 / count;
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0 || distance(state.player, enemy) > radius + enemy.r) continue;
      const direction = Math.atan2(enemy.y - y, enemy.x - x);
      if (Math.cos(direction - angle) < Math.cos(type.arc / 2)) continue;
      weaponHit(state, type, enemy, unitDamage(type, damage, i));
      if (baseBatch && !i) countGrenadeHit(state, attack, enemy);
    }
    state.rings.push({ x, y, radius, angle, arc: type.arc, age: 0, color: '255, 127, 90' });
  }
}

// 每轮锁定一种形态，同一轮的连发和多弹共享掷点或元素。
function roundType(type, round) {
  if (type.alternate && round % 2 === 0) return { ...type, ...type.alternate };
  if (!type.sides) return type;
  const roll = 1 + Math.floor(Math.random() * type.sides);
  return { ...type, roll, ...(roll === type.sides ? type.jackpot : {}) };
}

const fireByBehavior = { projectile: fireProjectiles, cleave };

export function companionPosition(state, index, count, drone) {
  const angularSpeed = drone ? -1.5 : 3 * (1 + (state.effects.spin ?? 0));
  return orbitalPosition(state, index, count, { angularSpeed, orbitRadius: drone ? 36 : 78 });
}

function basicShot(origin, angle, damage, depth = 0) {
  const type = { visual: 'bullet', speed: 560, hitRadius: 4 };
  return {
    x: origin.x, y: origin.y, type, damage, depth, rangeLeft: projectileRange,
    vx: type.speed * Math.cos(angle), vy: type.speed * Math.sin(angle)
  };
}

function updateCompanions(state, target, delta) {
  const fx = state.effects;
  if (fx.satellites) {
    for (let i = 0; i < fx.satellites; i++) {
      const orb = companionPosition(state, i, fx.satellites, false);
      for (const enemy of state.enemies) {
        if (enemy.hp <= 0 || enemy.orbUntil > state.elapsed || distance(orb, enemy) > enemy.r + 9) continue;
        hit(state, enemy, 2 * (1 + (fx.satellitePower ?? 0)));
        enemy.orbUntil = state.elapsed + 0.35;
      }
    }
  }
  state.droneIn -= delta;
  const drones = droneCount(state);
  if (target && drones && state.droneIn <= 0) {
    for (let i = 0; i < drones; i++) {
      const origin = companionPosition(state, i, drones, true);
      state.bullets.push(basicShot(origin, Math.atan2(target.y - origin.y, target.x - origin.x), 2));
    }
    state.droneIn = 1 / (1 + (fx.droneSpeed ?? 0));
  }
  if (state.volleyReady && target) {
    const angle = Math.atan2(target.y - state.player.y, target.x - state.player.x);
    for (let i = -3; i <= 3; i++) {
      state.bullets.push({ ...basicShot(state.player, angle + i * 0.18, 3), guaranteedCrit: true });
    }
    state.volleyReady = false;
  }
}

export function updateWeapons(state, progress, delta) {
  const player = state.player;
  const fx = state.effects;
  let target = null;
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    if (!target || distance(player, enemy) < distance(player, target)) target = enemy;
  }
  const manual = manualTarget(state);
  const hasEnemy = !!target;
  if (manual) target = manual;
  updateCompanions(state, target, delta);
  const haste = 1 + (state.overdrive > 0 ? fx.afterCast ?? 0 : 0) + (fx.haste ?? 0) + state.relicCount * (fx.relicHaste ?? 0)
    + (fx.rage ?? 0) * (1 - player.hp / player.maxHp);
  const surge = state.surge > 0 ? combatBalance.surge : null;
  const power = (1 + (fx.attack ?? 0) + (fx.power ?? 0) + state.relicCount * (fx.relicPower ?? 0)) * (surge?.damage ?? 1);
  for (const [key, weapon] of Object.entries(state.weapons)) {
    const type = scaledAttack(weapon, weaponTypes[key]);
    const shooter = key === 'rifle' ? state.shooter : null;
    const withinRifleRange = enemy => enemy && distance(player, enemy) <= attackRange(state, shooterRules.range) + (enemy.r ?? 0);
    const inRange = !shooter || manual || withinRifleRange(target);
    const fast = shooter?.overdrive ? 1 + shooterRules.overdriveHaste : 1;
    const interval = type.interval / (haste * (surge?.haste ?? 1) * fast);
    const count = attackCount(weapon);
    const relicDamage = (state.relics.get('ember') ?? 0) * relics.ember.damage;
    const damageMultiplier = weapon.level >= 2 ? 1.25 : 1;
    const damage = (type.damage + relicDamage) * damageMultiplier * power;

    weapon.readyIn = Math.max(0, weapon.readyIn - delta);
    weapon.burstIn -= delta;
    if (shooter?.reload) continue;
    // readyIn 管整轮冷却，burstIn 管轮内连发，count 只影响每批的弹量。
    if (!weapon.pending && !weapon.readyIn && target && inRange) {
      if (!manual && type.behavior === 'cleave' &&
          distance(player, target) > attackRange(state, type.radius) * (1 + (fx.pulseArea ?? 0)) + target.r) continue;
      const heavy = heavyStrike(weapon, ++weapon.rounds);
      weapon.strength = heavy ? (weapon.level === 5 ? 3 : 2.5) : 1;
      weapon.roundType = roundType(type, weapon.rounds);
      if (heavy && weapon.level === 5) weapon.roundType = { ...weapon.roundType, shock: true };
      weapon.batchCount = (type.baseBursts ?? 1) + (fx.bursts ?? 0);
      if (fx.rapid && weapon.rounds % 5 === 0) weapon.batchCount += fx.rapid;
      weapon.batchCount += extraTriggers(fx.repeat);
      weapon.pending = weapon.batchCount;
      weapon.attack = fx.grenade ? { damage, counted: false } : null;
      if (shooter) {
        weapon.volley = shooterVolley(state);
        weapon.autoTarget = manual ? null : target;
      }
      weapon.readyIn = interval;
      if (hasEnemy && fx.chargeR) shorten(state, 'r', fx.chargeR);
      weapon.burstIn = 0;
    }
    if (weapon.pending && weapon.burstIn <= 0) {
      const baseBatch = weapon.batchCount - weapon.pending < (type.baseBursts ?? 1);
      const batchDamage = damage * weapon.strength * (baseBatch ? 1 : 0.7);
      const multiplier = weapon.roundType.roll ? 1 + (weapon.roundType.roll - 1) * 0.3 : 1;
      // 连发一旦开始就打完，目标消失时沿用最后一发的方向。
      if (shooter && !manual && !(weapon.autoTarget?.hp > 0 && withinRifleRange(weapon.autoTarget))) {
        weapon.autoTarget = withinRifleRange(target) ? target : null;
      }
      const aim = (shooter && !manual ? weapon.autoTarget : target) ?? (shooter ? {
        x: player.x + Math.cos(state.scout.angle), y: player.y + Math.sin(state.scout.angle)
      } : null);
      if (aim) {
        const volley = shooter ? weapon.volley : null;
        const index = weapon.batchCount - weapon.pending;
        fireByBehavior[type.behavior](state, weapon.roundType, aim,
          batchDamage * multiplier * (volley?.power ?? 1), count, volley, baseBatch, index, weapon.attack);
        if (shooter && baseBatch) spendRound(state, volley);
        const sprite = state.scout ?? state.meiyan;
        if (sprite && key === state.character.attack) {
          sprite.angle = Math.atan2(aim.y - player.y, aim.x - player.x);
          sprite.shot = sprite.time;
        }
      }
      weapon.pending -= 1;
      const spacing = type.spacing ?? combatBalance.burstSpacing;
      weapon.burstIn = Math.min(spacing * (1 - (fx.burstSpeed ?? 0)) / fast, interval / weapon.batchCount);
    }
  }
}

export function updateProjectiles(state, delta) {
  // 本帧新生成的分裂弹下帧开始移动，防止同一帧递归分裂。
  const fragments = [];
  state.bullets = state.bullets.filter(bullet => {
    const travelTime = Math.min(delta, bullet.rangeLeft / bullet.type.speed);
    bullet.x += bullet.vx * travelTime;
    bullet.y += bullet.vy * travelTime;
    const { type } = bullet;
    const fx = state.effects;
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0 || bullet.hits?.has(enemy) || distance(bullet, enemy) > enemy.r + type.hitRadius) continue;
      const stacks = Math.min(4, bullet.hits?.size ?? 0);
      const damage = bullet.damage * (1 + stacks * ((type.cutting ?? 0) + (fx.cutting ?? 0)));
      if (type.aftershock) {
        state.echoes.push({
          x: bullet.x, y: bullet.y, radius: type.blastRadius * (1 + (fx.area ?? 0)),
          delay: 0.25, damage: damage * type.aftershock * (1 + (fx.blastPower ?? 0))
        });
      }
      if (type.blastRadius) blast(state, type, bullet.x, bullet.y, type.blastRadius, damage);
      else {
        const adjusted = bullet.volley ? shooterImpact(state, enemy, bullet.volley, damage, bullet.extra) : damage;
        weaponHit(state, type, enemy, adjusted, bullet.guaranteedCrit);
      }
      countGrenadeHit(state, bullet.attack, enemy);
      const depth = bullet.depth ?? 0;
      if (fx.split && depth < 1 + (fx.depth ?? 0) && Math.random() < fx.split) {
        const direction = Math.atan2(bullet.vy, bullet.vx);
        for (const angle of [direction - 0.55, direction + 0.55]) {
          const fragment = basicShot(enemy, angle, damage * 0.6, depth + 1);
          fragment.x += Math.cos(angle) * (enemy.r + 5);
          fragment.y += Math.sin(angle) * (enemy.r + 5);
          fragments.push(fragment);
        }
      }
      if (!bullet.hits) return false;
      bullet.hits.add(enemy);
      if (!type.piercing && bullet.hits.size > (fx.pierce ?? 0) + (bullet.volley?.pierce ?? 0)) return false;
    }
    // 子弹可穿越地图边界，按实际飞行距离回收。
    bullet.rangeLeft -= type.speed * delta;
    return bullet.rangeLeft > 0;
  });
  state.bullets.push(...fragments);

  state.rings = state.rings.filter(ring => (ring.age += delta) < 0.34);
}
