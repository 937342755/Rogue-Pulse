import { drawFx } from '../render/combatFx.js';
import { encounterRules as rules } from './rules.js';
import { viewport } from '../core/balance.js';

const names = { mimic: '噬金箱', fan: '压制', charger: '冲锋', guardian: '护卫', bomber: '投弹', doubleCharge: '双冲' };

export function drawEncounterEnemy(ctx, enemy) {
  const role = enemy.role;
  if (!role && !enemy.stationId) return;
  ctx.save();
  if (role === 'guardian') {
    ctx.strokeStyle = '#73ffdbaa';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, rules.guardian.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = enemy.enhanced ? '#ffd46c' : '#e6f2ff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText((enemy.stationId ? '守卫' : '') + (names[role] ?? ''), enemy.x, enemy.y - (role === 'mimic' ? 51 : enemy.r + 13));
  const action = enemy.action;
  if (action && action.time > 0) {
    ctx.strokeStyle = action.second ? '#ff88bb' : '#ffd46c';
    ctx.lineWidth = role === 'fan' ? 2 : 4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    if (role === 'bomber') {
      ctx.arc(action.x, action.y, rules.bomber.radius, 0, Math.PI * 2);
    } else if (role === 'fan') {
      ctx.arc(enemy.x, enemy.y, 150, action.angle - 0.7, action.angle + 0.7);
      ctx.lineTo(enemy.x, enemy.y);
      ctx.closePath();
    } else {
      ctx.moveTo(enemy.x, enemy.y);
      ctx.lineTo(enemy.x + Math.cos(action.angle) * rules.charge.speed * rules.charge.seconds,
        enemy.y + Math.sin(action.angle) * rules.charge.speed * rules.charge.seconds);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawEnvironment(ctx, state) {
  ctx.save();
  for (const zone of state.environment ?? []) {
    if (Math.abs(zone.x - state.player.x) > viewport.width / 2 + zone.radius ||
        Math.abs(zone.y - state.player.y) > viewport.height / 2 + zone.radius) continue;
    const slow = zone.kind === 'slow';
    const active = ['boss','explore'].includes(state.phase);
    const pulse = 0.48 + 0.1*Math.sin(state.elapsed*4);
    drawFx(ctx, 'trap'+state.floor, zone.x, zone.y, zone.radius*2.25,
      !active ? 0.16 : zone.warningAt != null ? 0.95 : pulse);
    ctx.strokeStyle = slow ? '#6aafb5' : '#bc7470';
    ctx.fillStyle = slow ? '#4cebd413' : '#ff695014';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (active && zone.warningAt != null) {
      const ratio = Math.max(0, (zone.warningAt - state.elapsed) / rules.vent.warning);
      ctx.strokeStyle = '#ffd074';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, zone.radius * ratio, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#dae7f0';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(!active ? '已停用' : slow ? '减速地带' : '爆破井', zone.x, zone.y + 4);
  }
  ctx.restore();
}

export function drawEncounterHazards(ctx, state) {
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffca6b';
  ctx.fillStyle = '#ff6a4b22';
  for (const hazard of state.encounterHazards ?? []) {
    ctx.beginPath();
    ctx.arc(hazard.x, hazard.y, hazard.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hazard.x, hazard.y, hazard.radius * Math.max(0, hazard.time / rules.bomber.warning), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
