import { zeroRules, onZeroRoad, inZeroArena } from './zeroRules.js';
import { encounterRules as rules } from '../enemies/rules.js';
import { world, combatBalance } from '../core/balance.js';
import { distance } from '../core/math.js';
import { applyPlayerSlow, damagePlayer } from '../combat/stats.js';

export function createEnvironment(state) {
  const zones = [];
  function place(kind, count, radius) {
    for (let n = 0; n < 800 && zones.filter(z => z.kind === kind).length < count; n++) {
      const zone = { kind, x: 180 + Math.random() * (world.width - 360),
        y: 180 + Math.random() * (world.height - 360), radius, readyAt: state.elapsed + 2 + n % 5 };
      if (state.zeroSector) {
        const district = zeroRules.districts.find(d => d.id === (kind === 'slow' ? 'cooling' : 'storage'));
        zone.x = district.x + (Math.random() - 0.5) * 1400;
        zone.y = district.y + (Math.random() - 0.5) * 1300;
        if (onZeroRoad(zone, radius + 30) || inZeroArena(zone, radius + 40)) continue;
      }
      if (distance(zone, state.player) < radius + 300) continue;
      if (state.objects.some(o => distance(zone, o) < radius + 130)) continue;
      if (!state.zeroSector && state.terrain.some(o => distance(zone, o) < radius + o.r + 40)) continue;
      if (zones.some(o => distance(zone, o) < radius + o.radius + 120)) continue;
      zones.push(zone);
    }
  }
  if (state.floor >= 3) place('slow', state.zeroSector ? 4 : rules.slow.count, rules.slow.radius);
  if (state.floor >= 4) place('vent', state.zeroSector ? 4 : rules.vent.count, rules.vent.radius);
  return zones;
}

export function environmentBlast(state, hazard) {
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0 || distance(enemy, hazard) > hazard.radius + enemy.r) continue;
    // 独立环境伤害，不读取护甲、穿甲或玩家增伤。
    enemy.hp -= hazard.damage;
    enemy.hitIn = 0.12;
    if (enemy.hp <= 0) enemy.deathSource = 'environment';
  }
  const player = state.player;
  if (!player.invulnerable && distance(player, hazard) <= hazard.radius + player.r) {
    damagePlayer(state, hazard.damage);
    if (!player.hp && state.effects.revive) {
      state.effects.revive--;
      player.hp = Math.ceil(player.maxHp / 2);
    }
    player.invulnerable = combatBalance.hitProtection;
  }
  state.rings.push({ ...hazard, color: '255, 102, 86', age: 0 });
}

export function updateEnvironment(state, dt) {
  if (!['explore', 'boss'].includes(state.phase) || (state.zeroSector && state.phase === 'boss')) return;
  for (const zone of state.environment ?? []) {
    if (zone.kind === 'slow') {
      if (distance(zone, state.player) < zone.radius + state.player.r) applyPlayerSlow(state, rules.slow.amount, 0.15);
      for (const enemy of state.enemies) {
        if (enemy.hp > 0 && distance(zone, enemy) < zone.radius + enemy.r) {
          enemy.environmentSlow = 0.8;
        }
      }
      continue;
    }
    if (zone.warningAt != null && state.elapsed >= zone.warningAt) {
      environmentBlast(state, { ...zone, damage: rules.vent.damage });
      zone.warningAt = null;
      zone.readyAt = state.elapsed + rules.vent.interval;
    } else if (zone.warningAt == null && state.elapsed >= zone.readyAt) {
      zone.warningAt = state.elapsed + rules.vent.warning;
    }
  }
  state.encounterHazards = (state.encounterHazards ?? []).filter(hazard => {
    hazard.time -= dt;
    if (hazard.time > 0) return true;
    environmentBlast(state, hazard);
    return false;
  });
}
