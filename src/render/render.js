import { supplyTarget } from '../world/exploration.js';
import { drawHits } from './combatFx.js';
import { drawZeroWeakness } from '../world/zeroView.js';
import { drawEnemySprite } from '../enemies/fogArt.js';
import { drawEncounterEnemy } from '../enemies/encounterView.js';
import { manualTarget } from '../ui/aim.js';
import { drawMeiyan, drawCharm } from '../characters/meiyan/meiyan.js';
import { drawScout, drawScoutHat } from '../characters/scout/scout.js';
import { droneCount, skillPlan } from '../combat/skills.js';
import { viewport } from '../core/balance.js';
import { drawTerrain, drawObjects, drawDanger, drawRadar } from '../world/field.js';
import { companionPosition } from '../combat/weapons.js';
import { magazineCapacity } from '../characters/scout/rules.js';
import { bossGuideTarget } from '../world/expedition.js';
import { pressureHits, vulnerability } from '../characters/scout/shooter.js';

function dot(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function draw(ctx, state) {
  const player = state.player;
  // 所有实体使用地图坐标。只在绘制时平移画布，让镜头始终对准角色。
  ctx.fillStyle = '#080d0c';
  ctx.fillRect(0, 0, viewport.width, viewport.height);
  ctx.save();
  ctx.translate(viewport.width / 2 - player.x, viewport.height / 2 - player.y);
  drawTerrain(ctx, state);
  drawObjects(ctx, state);
  for (const hat of state.shooter?.hats ?? []) {
    ctx.strokeStyle = '#f795b8aa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hat.x, hat.y, hat.radius, 0, 2 * Math.PI);
    ctx.stroke();
    drawScoutHat(ctx, hat.x, hat.y);
    for (let i = 0; i < hat.charge; i++) dot(ctx, hat.x - 6 + i * 6, hat.y - 16, 2, '#ffd581');
  }
  for (const echo of state.echoes) {
    if (echo.decoy) drawScoutHat(ctx, echo.x, echo.y);
  }

  for (const enemy of state.enemies) {
    drawZeroWeakness(ctx, enemy);
    drawEncounterEnemy(ctx, enemy);
    if (enemy.windup) drawRangedWarning(ctx, enemy);
    if (drawEnemySprite(ctx, state, enemy)) {
      if (state.shooter) drawPressure(ctx, state, enemy);
      continue;
    }
    ctx.fillStyle = enemy.hitIn ? '#fff2ca' : enemy.slowIn ? '#90b9f0' : '#ef7767';
    if (enemy.burning > 0) dot(ctx, enemy.x, enemy.y, 12, '#ff8228');
    if (enemy.frozen > 0) ctx.fillStyle = '#bdf6ff';
    if (enemy.critical > 0) ctx.fillStyle = '#ffe24a';
    if (['ranged','bomber'].includes(enemy.kind)) {
      ctx.fillStyle = enemy.kind === 'bomber' ? '#eaaaef' : '#ffa762';
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y - 11);
      ctx.lineTo(enemy.x - 11, enemy.y + 9);
      ctx.lineTo(enemy.x + 11, enemy.y + 9);
      ctx.fill();
    } else if (enemy.kind === 'elite' || enemy.kind === 'boss') {
      drawLegacyLeader(ctx, state, enemy);
      ctx.fillStyle = '#ffe0b5';
      ctx.fillRect(enemy.x - enemy.r, enemy.y - enemy.r - 8, 2 * enemy.r * enemy.hp / enemy.maxHp, 3);
    } else {
      ctx.fillRect(enemy.x - 8, enemy.y - 8, 16, 16);
      if (enemy.reinforced) {
        ctx.fillStyle = '#ffd6a0';
        ctx.fillRect(enemy.x - 5, enemy.y - 5, 10, 3);
      }
    }
    if (state.shooter) drawPressure(ctx, state, enemy);
  }
  for (const bullet of state.bullets) {
    const { visual, color } = bullet.type;
    if (state.meiyan && visual === 'tracer') {
      drawCharm(ctx, bullet.x, bullet.y, false, state.meiyan.time);
    } else if (visual === 'tracer' || visual === 'rocket') {
      ctx.strokeStyle = color ?? '#ffad48';
      ctx.lineWidth = visual === 'rocket' ? 9 : 4;
      ctx.beginPath();
      ctx.moveTo(bullet.x - bullet.vx * 0.026, bullet.y - bullet.vy * 0.026);
      ctx.lineTo(bullet.x, bullet.y);
      ctx.stroke();
      dot(ctx, bullet.x, bullet.y, 3, '#fff5ca');
    } else if (visual === 'dice') {
      ctx.fillStyle = bullet.type.roll === 6 ? '#ffd353' : '#f1f3d1';
      ctx.fillRect(bullet.x - 8, bullet.y - 8, 16, 16);
      ctx.fillStyle = '#101a17';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(bullet.type.roll, bullet.x - 4, bullet.y + 5);
    } else if (visual === 'crystal') {
      dot(ctx, bullet.x, bullet.y, 8, color);
      dot(ctx, bullet.x, bullet.y, 3, '#ffffff');
    } else {
      dot(ctx, bullet.x, bullet.y, 4, '#ffe69e');
    }
  }
  const jadeCount = state.summons.find(squad => squad.key === 'r')?.count ?? 0;
  for (const key of ['satellites', 'drones']) {
    const drone = key === 'drones';
    const count = drone ? droneCount(state) : state.effects[key] ?? 0;
    for (let i = 0; i < count; i++) {
      const point = companionPosition(state, i, count, drone);
      if (drone && state.meiyan) {
        drawCharm(ctx, point.x, point.y, i >= count - jadeCount, state.meiyan.time + i);
        continue;
      }
      dot(ctx, point.x, point.y, drone ? 5 : 9, drone ? '#fff7ae' : '#9dbdfb');
    }
  }
  for (const ring of state.rings) {
    const progress = ring.age / 0.34;
    ctx.strokeStyle = `rgba(${ring.color}, ${1 - progress})`;
    if (ring.width) {
      ctx.beginPath();
      ctx.lineWidth = ring.width * (1 - progress);
      ctx.moveTo(ring.x, ring.y);
      ctx.lineTo(ring.x + Math.cos(ring.angle) * ring.radius, ring.y + Math.sin(ring.angle) * ring.radius);
      ctx.stroke();
      continue;
    }
    ctx.lineWidth = 5 - 3 * progress;
    ctx.beginPath();
    const start = ring.arc ? ring.angle - ring.arc / 2 : 0;
    const end = ring.arc ? ring.angle + ring.arc / 2 : Math.PI * 2;
    if (ring.arc) ctx.moveTo(ring.x, ring.y);
    ctx.arc(ring.x, ring.y, ring.radius * (0.55 + 0.45 * progress), start, end);
    if (ring.arc) {
      ctx.fillStyle = `rgba(${ring.color}, ${0.2 * (1 - progress)})`;
      ctx.fill();
    }
    ctx.stroke();
  }
  drawAim(ctx, state);
  drawHits(ctx, state);
  drawDanger(ctx, state);
  const flash = player.invulnerable && Math.floor(player.invulnerable * 20) % 2;
  if (state.scout || state.meiyan) {
    ctx.save();
    ctx.translate(player.x, player.y);
    if (state.meiyan) drawMeiyan(ctx, state.meiyan, state.aim, flash);
    else drawScout(ctx, state.scout, state.aim, flash);
    ctx.restore();
  } else {
    dot(ctx, player.x, player.y, player.r + 4, state.character.outline);
    dot(ctx, player.x, player.y, player.r, flash ? '#ffffff' : state.character.color);
  }
  if (state.shooter && state.phase !== 'rest') drawAmmoArc(ctx, state);
  drawBossGuide(ctx, state);
  for (const kind of ['chest','shop']) {
    const target = supplyTarget(state, kind);
    if (target) drawBossGuide(ctx,state,target,kind);
  }
  ctx.restore();
  drawRadar(ctx, state);

}

function drawPressure(ctx, state, enemy) {
  const marked = vulnerability(state, enemy) > 0;
  if (!marked && (state.shooter.target !== enemy || !enemy.pressure)) return;
  const offset = enemy.zeroCore ? 85 : enemy.kind === 'boss' ? 56 : enemy.r + (enemy.kind === 'elite' ? 30 : 17);
  const y = enemy.y - offset;
  const justBroke = enemy.pressureFlash > state.elapsed;
  for (let i = 0; i < pressureHits(state); i++) {
    ctx.fillStyle = justBroke ? '#fff8d4' : marked ? '#ffcc74' : i < enemy.pressure ? '#75e5ff' : '#374555';
    ctx.fillRect(enemy.x - 14 + i * 7, y, 5, justBroke ? 5 : 3);
  }
}

function drawRangedWarning(ctx, enemy) {
  const { angle } = enemy.windup;
  ctx.save();
  ctx.strokeStyle = '#ffc27c';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(enemy.x, enemy.y);
  ctx.lineTo(enemy.x + Math.cos(angle) * 190, enemy.y + Math.sin(angle) * 190);
  ctx.stroke();
  ctx.restore();
}

function drawBossGuide(ctx, state, target = bossGuideTarget(state), kind) {
  if (!target) return;
  const dx = target.x - state.player.x;
  const dy = target.y - state.player.y;
  if (Math.hypot(dx, dy) < 55) return;
  ctx.save();
  ctx.translate(state.player.x, state.player.y);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.beginPath();
  if (kind) ctx.translate(kind === 'shop' ? 43 : 19,0);
  ctx.moveTo(61, 0);
  ctx.lineTo(46, -8);
  ctx.lineTo(49, 0);
  ctx.lineTo(46, 8);
  ctx.closePath();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0b1228';
  ctx.fillStyle = kind === 'shop' ? '#52f5ff' : kind === 'chest' ? '#ffcf57' : state.zeroSector || state.hasBossKey ? '#ff9b86' : '#ffd66c';
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

function drawAmmoArc(ctx, state) {
  const { player, shooter } = state;
  const reloading = shooter.reload > 0;
  const progress = reloading ? 1 - shooter.reload / shooter.reloadTotal : shooter.ammo / magazineCapacity(state);
  const start = -Math.PI / 8;
  const end = Math.PI / 8;
  ctx.save();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#1c292d';
  ctx.beginPath();
  ctx.arc(player.x, player.y - 5, 35, start, end);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = reloading ? '#ffd781' : '#59f6ff';
  ctx.beginPath();
  ctx.arc(player.x, player.y - 5, 35, start, start + (end - start) * progress);
  ctx.stroke();
  ctx.restore();
}

function drawAim(ctx, state) {
  const point = manualTarget(state);
  if (!state.preview && !point) return;
  ctx.save();
  const player = state.player;
  if (state.preview) {
    const plan = skillPlan(state, state.preview);
    const color = !plan.valid ? '#ff937f' : state.preview === 'e' ? '#66e3ff' : '#ffca59';
    ctx.strokeStyle = color;
    ctx.fillStyle = color + '22';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    if (plan.width) {
      ctx.save();
      ctx.translate(plan.x, plan.y);
      ctx.rotate(plan.angle);
      ctx.rect(0, -plan.width / 2, plan.radius, plan.width);
      ctx.restore();
    } else {
      ctx.arc(plan.x, plan.y, plan.radius, 0, 2 * Math.PI);
    }
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = color;
    const hint = state.touchPreview
      ? (plan.valid ? '松手施放' : '拖动瞄准')
      : (plan.valid ? '松开施放 · 右键取消' : '无目标 · 按住左键瞄准');
    ctx.fillText(hint, player.x, player.y - (state.scout || state.meiyan ? 56 : 43));
  }
  if (point) {
    const angle = Math.atan2(point.y - player.y, point.x - player.x);
    ctx.strokeStyle = '#cefff3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 10, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.translate(player.x, player.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(21, -6);
    ctx.lineTo(30, 0);
    ctx.lineTo(21, 6);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawLegacyLeader(ctx, state, enemy) {
  dot(ctx, enemy.x, enemy.y, enemy.r, enemy.kind === 'boss' ? '#fa637f' : enemy.enhanced ? '#ffad46' : '#bd80ff');
  dot(ctx, enemy.x, enemy.y, enemy.r * 0.62, '#2e1533');
  dot(ctx, enemy.x, enemy.y, enemy.r * 0.28, '#fff0cb');
  if (enemy.kind === 'boss') {
    // 外圈节点随首领阶段变化，末层核心在变形后增加一圈卫星。
    const count = 2 + state.floor + enemy.phase;
    for (let i = 0; i < count; i++) {
      const angle = enemy.age * enemy.phase + 2 * Math.PI * i / count;
      const radius = state.floor === 6 ? 22 + 3 * (enemy.phase - 1) : 23;
      dot(ctx, enemy.x + radius * Math.cos(angle), enemy.y + radius * Math.sin(angle),
        enemy.phase + 1, enemy.phase === 3 ? '#fff095' : '#ffdcde');
    }
  }
}
