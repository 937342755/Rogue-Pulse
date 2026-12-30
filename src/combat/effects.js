import { distance } from '../core/math.js';
import { recordHit } from '../render/combatFx.js';
import { critChance, critMultiplier, enemyDamageMultiplier } from './stats.js';

function hurt(state, enemy, damage, critical = false) {
  recordHit(state, enemy, damage, critical);
  enemy.hp = Math.round((enemy.hp - damage) * 1e6) / 1e6;
  enemy.hitIn = 0.12;
}

// 技能范围伤害逐目标判暴击，遗物派生爆炸不会再次触发连锁。
export function areaHit(state, center, radius, damage, onKill, skill = false) {
  const chance = skill ? critChance(state) : 0;
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0 || distance(center, enemy) > radius + enemy.r) continue;
    const critical = chance > 0 && Math.random() < chance;
    if (critical) enemy.critical = 0.15;
    hurt(state, enemy, damage * (critical ? critMultiplier(state) : 1) * enemyDamageMultiplier(state, enemy), critical);
    if (enemy.hp <= 0) onKill?.(enemy);
  }
  state.rings.push({ x: center.x, y: center.y, radius, color: '255, 181, 85', age: 0 });
}

export function hit(state, enemy, damage, guaranteedCrit = false) {
  const fx = state.effects;
  const near = distance(state.player, enemy) <= 150;
  damage *= near ? 1 + (fx.close ?? 0) : 1 - (fx.rangedPenalty ?? 0);
  if (fx.focus) {
    damage *= 1 + (enemy.stacks ?? 0) * fx.focus;
    enemy.stacks = Math.min(5, (enemy.stacks ?? 0) + 1);
  }
  if (fx.shatter && (enemy.slowIn || enemy.frozen)) damage *= 1 + fx.shatter;
  const crit = critChance(state);
  const critical = guaranteedCrit || (crit > 0 && Math.random() < crit);
  if (critical) {
    damage *= critMultiplier(state);
    enemy.critical = 0.15;
    if (fx.critBlast) areaHit(state, enemy, fx.critBlast, damage * 0.5);
    if (!guaranteedCrit && fx.volley && ++state.crits >= fx.volley) {
      state.crits = 0;
      state.volleyReady = true;
    }
  }
  const actualDamage = damage * enemyDamageMultiplier(state, enemy);
  hurt(state, enemy, actualDamage, critical);
  if (fx.surprise && Math.random() < fx.surprise) areaHit(state, enemy, 85, damage);
  const duration = 1 + (fx.duration ?? 0);
  if (fx.burn) enemy.burning = 2 * duration;
  if (fx.freezeAll || (fx.freeze && enemy.slowIn)) enemy.frozen = (fx.freeze ?? fx.freezeAll) * duration;
  const slow = Math.max(fx.frost ?? 0, enemy.burning ? fx.chillBurn ?? 0 : 0);
  enemy.slowIn = Math.max(enemy.slowIn, slow * duration);
  if (enemy.burning && enemy.slowIn) {
    if (fx.reaction) hurt(state, enemy, fx.reaction * enemyDamageMultiplier(state, enemy));
    if (fx.meltdown) areaHit(state, enemy, fx.meltdown, 5);
  }
}

export function updateEffects(state, delta) {
  for (const enemy of state.enemies) {
    if (enemy.critical > 0) enemy.critical -= delta;
    if (enemy.frozen > 0) enemy.frozen -= delta;
    if (enemy.burning > 0) {
      enemy.hp -= (state.effects.burn ?? 1) * Math.min(delta, enemy.burning) * enemyDamageMultiplier(state, enemy);
      enemy.burning -= delta;
    }
  }
  state.echoes = state.echoes.filter(echo => {
    echo.delay -= delta;
    if (echo.delay > 0) return true;
    areaHit(state, echo, echo.radius, echo.damage, echo.fragments ? enemy => { enemy.fragmentKill = true; } : null, echo.skill);
    return false;
  });
}
