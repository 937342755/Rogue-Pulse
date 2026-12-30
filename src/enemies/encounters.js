import { encounterRules as rules } from './rules.js';
import { enemies } from '../core/balance.js';
import { distance } from '../core/math.js';
import { resolveCover } from '../world/terrain.js';

export function guardianArmor(state, enemy) {
  if (enemy.kind === 'boss') return 0;
  return (state.enemies ?? []).some(other => other !== enemy && other.hp > 0
    && other.role === 'guardian' && distance(other, enemy) <= rules.guardian.radius)
    ? rules.guardian.armor : 0;
}

function shootFan(state, enemy, angle) {
  const volley = enemies.eliteVolley;
  const count = enemy.enhanced ? volley.enhancedCount : volley.count;
  for (let i = 0; i < count; i++) {
    const aim = angle + (i - (count - 1) / 2) * volley.angleStep;
    const speed = 155 * enemies.projectileSpeedRate;
    state.hostile.push({ x: enemy.x, y: enemy.y, vx: Math.cos(aim) * speed,
      vy: Math.sin(aim) * speed, damage: 14 * enemy.attack, life: 4 });
  }
}

// 攻击锁定落点后不追踪玩家。前摇、行动、硬直分别记录，普通移动读取 busy。
export function encounterAction(state, enemy, dt, target) {
  const role = enemy.role;
  if (!role) return false;
  enemy.busy = false;
  if (enemy.frozen > 0) {
    enemy.action = null;
    enemy.recovery = Math.max(enemy.recovery ?? 0, 0.5);
    return true;
  }
  if (enemy.recovery > 0) {
    enemy.recovery = Math.max(0, enemy.recovery - dt);
    enemy.busy = true;
    return true;
  }
  enemy.fireIn -= dt;
  const action = enemy.action;
  if (action) {
    enemy.busy = true;
    if (action.time > 0) {
      action.time = Math.max(0, action.time - dt);
      return true;
    }
    if (role === 'fan') {
      shootFan(state, enemy, action.angle);
      enemy.action = null;
      enemy.fireIn = enemies.eliteVolley.interval;
    } else if (role === 'bomber') {
      (state.encounterHazards ??= []).push({ x: action.x, y: action.y,
        radius: rules.bomber.radius, time: rules.bomber.warning, damage: rules.bomber.damage * enemy.attack });
      enemy.action = null;
      enemy.fireIn = rules.bomber.cooldown;
    } else {
      const step = Math.min(dt, action.left) * rules.charge.speed
        * (enemy.slowIn > 0 ? enemies.slowedSpeedMultiplier : 1);
      const before = { x: enemy.x, y: enemy.y };
      enemy.x += Math.cos(action.angle) * step;
      enemy.y += Math.sin(action.angle) * step;
      resolveCover(state.terrain, enemy);
      action.left -= dt;
      // 碰到掩体结束冲锋，墙后可躲避。
      if (action.left <= 0 || distance(before, enemy) < step * 0.4) {
        if (role === 'doubleCharge' && !action.second) {
          enemy.action = { angle: Math.atan2(target.y - enemy.y, target.x - enemy.x),
            time: rules.doubleCharge.secondWarning, left: rules.charge.seconds, second: true };
        } else {
          if (role === 'mimic') {
            // 咬合后沿预警方向吐出三枚黏液弹，不在冲锋中途追踪。
            for (const offset of [-0.45,0,0.45]) {
              const angle = action.angle + offset;
              state.hostile.push({ x:enemy.x, y:enemy.y, vx:135*Math.cos(angle), vy:135*Math.sin(angle),
                damage:8*enemy.attack, life:2.2, slow:{amount:0.25,duration:1.2} });
            }
          }
          enemy.action = null;
          enemy.recovery = rules.doubleCharge.recovery;
          enemy.fireIn = rules.charge.cooldown;
        }
      }
    }
    return true;
  }
  if (role === 'guardian') return true;
  const radius = role === 'bomber' ? rules.bomber.range : rules.charge.range;
  if (enemy.fireIn > 0 || distance(enemy, target) > radius) return true;
  enemy.action = { x: target.x, y: target.y,
    angle: Math.atan2(target.y - enemy.y, target.x - enemy.x),
    time: role === 'fan' ? rules.fan.warning : role === 'bomber' ? 0.4 : rules.charge.warning,
    left: rules.charge.seconds };
  enemy.busy = true;
  return true;
}
