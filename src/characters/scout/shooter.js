import { relics } from '../../items/definitions.js';
import { magazineCapacity, shooterRules as rules } from './rules.js';
import { distance } from '../../core/math.js';
import { areaHit } from '../../combat/effects.js';

export function createShooter(state) {
  return {
    ammo: magazineCapacity(state), reload: 0, reloadTotal: 0, magazine: 0, volley: 0,
    overdrive: 0, extended: 0, locked: false, roll: 0, movement: { x: 1, y: 0 },
    hats: [], target: null, breaks: 0
  };
}

function refill(state) {
  const shooter = state.shooter;
  shooter.ammo = magazineCapacity(state);
  shooter.reload = shooter.reloadTotal = 0;
  shooter.magazine++;
  shooter.volley = 0;
  const rifle = state.weapons.rifle;
  rifle.pending = rifle.readyIn = rifle.burstIn = 0;
}

export function useShooterSkill(state, key) {
  const shooter = state.shooter;
  const sprite = state.scout;
  if (key === 'r') {
    shooter.overdrive = rules.overdriveTime * (1 + (state.effects.skillPower ?? 0));
    shooter.extended = 0;
    refill(state);
    sprite.storm = sprite.time;
    return;
  }
  shooter.roll = rules.rollTime;
  shooter.rollDirection = { ...shooter.movement };
  state.player.invulnerable = Math.max(state.player.invulnerable, rules.rollTime);
  sprite.rollAt = sprite.time;
  const { x, y } = state.player;
  shooter.hats.push({
    x, y, radius: hatRadius(state), expires: state.elapsed + rules.hatTime, reductions: 0, charge: 0
  });
}

export function hatRadius(state) {
  return rules.hatRadius * (1 + (state.effects.skillArea ?? 0));
}

function detonate(state, hat) {
  const ranks = state.talentRanks;
  if (!ranks.hatBlast && !ranks.dualDecoy && !hat.charge) return;
  const damage = (rules.hatDamage + hat.charge) * (1 + (state.effects.attack ?? 0) + (state.effects.skillPower ?? 0));
  // 引线可独立引爆充能，基础爆炸伤害只由爆破帽檐提供。
  if (ranks.hatBlast || hat.charge) {
    const primary = ranks.hatBlast ? damage : hat.charge * (1 + (state.effects.attack ?? 0) + (state.effects.skillPower ?? 0));
    areaHit(state, hat, hat.radius, primary, ranks.recoverBeacon ? () => recoverHat(state, hat) : null, true);
  }
  if (ranks.hatBlast >= 2) {
    state.echoes.push({ x: hat.x, y: hat.y, radius: hat.radius, damage: damage * 0.5, delay: 0.4, skill: true });
  }
  if (ranks.dualDecoy) {
    // 副帽仅作为延时爆炸存在，不会再次派生副帽、嘲讽或回收冷却。
    state.echoes.push({ x: state.player.x, y: state.player.y, radius: hat.radius, damage, delay: 0.8, decoy: true, skill: true });
  }
}

export function updateShooter(state, delta) {
  const shooter = state.shooter;
  shooter.overdrive = Math.max(0, shooter.overdrive - delta);
  // 在移除帽子前结算爆炸，爆炸击杀也能触发回收信号。
  shooter.hats = shooter.hats.filter(hat => {
    if (hat.expires > state.elapsed) return true;
    detonate(state, hat);
    return false;
  });
  if (!shooter.reload) return;
  const speed = shooter.overdrive ? 1 + rules.overdriveReload : 1;
  shooter.reload = Math.max(0, shooter.reload - delta * speed);
  if (shooter.reload <= 1e-8) {
    if (shooter.overdrive && state.talentRanks.extendDrive && shooter.extended < 3) {
      shooter.overdrive += 1.5;
      shooter.extended += 1.5;
    }
    refill(state);
  }
}

export function shooterVolley(state) {
  const shooter = state.shooter;
  const ranks = state.talentRanks;
  const opening = ++shooter.volley === 1 && shooter.magazine > 0;
  const locked = shooter.locked;
  shooter.locked = false;
  return {
    magazine: shooter.magazine, counted: new WeakSet(), offset: 0.055,
    pierce: (shooter.overdrive ? ranks.overPierce ?? 0 : 0)
      + (opening ? ranks.heavyOpening ?? 0 : 0) + (locked ? 1 : 0),
    blast: shooter.overdrive > 0 && ranks.overBlast,
    power: locked ? 1.5 : 1
  };
}

function refundLastRound(state, volley) {
  if (!volley.last || !volley.hit || volley.refunded || !state.talentRanks.lastRound) return;
  volley.refunded = true;
  state.cooldowns.r = Math.max(0, state.cooldowns.r - state.talentRanks.lastRound);
}

export function spendRound(state, volley) {
  const shooter = state.shooter;
  // 每次实际耗弹只判定一次，多弹道和穿透不会额外返还。
  const copies = state.relics.get('ammoReturn');
  if (copies && Math.random() < 1 - (1 - relics.ammoReturn.chance) ** copies) return;
  if (--shooter.ammo > 0) return;
  volley.last = true;
  shooter.reload = shooter.reloadTotal = shooterReloadTime(state);
  refundLastRound(state, volley);
}

export function shooterReloadTime(state) {
  return Math.max(0.35, rules.reload * 0.92 ** (state.relics.get('quickMagazine') ?? 0));
}

// 两种易伤分别计时，同一发只使用较高的倍率。
export function vulnerability(state, enemy) {
  const now = state.elapsed;
  const pressure = enemy.pressureUntil > now ? 0.15 : 0;
  const hat = enemy.hatUntil > now ? enemy.hatBonus : 0;
  return Math.max(pressure, hat);
}

export function pressureHits(state) {
  return rules.pressureHits - (state.talentRanks.pressureMagazine === 2 ? 1 : 0);
}

export function shooterImpact(state, enemy, volley, damage, extra) {
  const shooter = state.shooter;
  const ranks = state.talentRanks;
  const multiplier = 1 + vulnerability(state, enemy);
  if (extra) return damage * multiplier;
  // 每轮只触发一次。穿透同一列敌人不会重复引爆或给同一顶帽子多次充能。
  if (!volley.hit) {
    volley.hit = true;
    if (volley.blast) state.echoes.push({ x: enemy.x, y: enemy.y, radius: 90, damage: damage * 1.8, delay: 0, skill: true });
    refundLastRound(state, volley);
  }
  if (ranks.primeHat) {
    for (const hat of shooter.hats) {
      if (hat.lastVolley === volley || distance(hat, enemy) > hat.radius) continue;
      hat.lastVolley = volley;
      hat.charge = Math.min(3, hat.charge + 1);
    }
  }
  const tracksHits = ranks.pressureMagazine || ranks.aimedStrike || ranks.pressureBurst || ranks.rupture || ranks.lockOn;
  if (!tracksHits || volley.counted.has(enemy)) return damage * multiplier;
  volley.counted.add(enemy);
  shooter.target = enemy;
  enemy.pressureDamage = damage;
  enemy.pressure = (enemy.pressure ?? 0) + 1;
  if (enemy.pressure < pressureHits(state)) return damage * multiplier;
  enemy.pressure = 0;
  shooter.breaks++;
  enemy.pressureFlash = state.elapsed + 0.16;
  enemy.markUntil = state.elapsed + rules.pressureTime;
  if (ranks.pressureMagazine) enemy.pressureUntil = enemy.markUntil;
  if (ranks.lockOn) shooter.locked = true;
  if (ranks.rupture) state.echoes.push({ x: enemy.x, y: enemy.y, radius: 90, damage: damage * 1.5, delay: 0 });
  let bonus = 0;
  if (enemy.strikeMagazine !== volley.magazine) {
    enemy.strikeMagazine = volley.magazine;
    bonus = ranks.aimedStrike ?? 0;
  }
  return damage * (1 + vulnerability(state, enemy)) * (1 + bonus);
}

export function hatTarget(state, enemy) {
  const now = state.elapsed;
  for (const hat of state.shooter.hats) {
    if (hat.expires <= now || distance(hat, enemy) > hat.radius) continue;
    const beacon = state.talentRanks.hatBeacon;
    if (beacon) {
      enemy.hatBonus = 0.10 * beacon;
      enemy.hatUntil = now + 1;
    }
    const tauntUntil = hat.expires - (enemy.kind === 'elite' ? rules.hatTime - rules.eliteTaunt : 0);
    if (enemy.kind !== 'boss' && tauntUntil > now) return hat;
  }
  return state.player;
}

function recoverHat(state, hat) {
  const reduction = Math.min(0.3 * state.talentRanks.recoverBeacon, 1.5 - hat.reductions);
  hat.reductions += reduction;
  state.cooldowns.e = Math.max(0, state.cooldowns.e - reduction);
}

export function shooterKill(state, enemy) {
  if (state.talentRanks.recoverBeacon) {
    const hat = state.shooter.hats.find(zone => distance(enemy, zone) <= zone.radius);
    if (hat) recoverHat(state, hat);
  }
  const burst = state.talentRanks.pressureBurst;
  if (burst && !enemy.fragmentKill && (enemy.pressure || enemy.markUntil > state.elapsed || enemy.pressureUntil > state.elapsed)) {
    state.echoes.push({ x: enemy.x, y: enemy.y, radius: 80, damage: enemy.pressureDamage * 0.7 * burst,
      delay: 0, fragments: true });
  }
}
