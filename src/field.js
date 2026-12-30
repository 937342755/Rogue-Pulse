import { drawFx } from './combatFx.js';
import { drawZeroSector } from './zeroView.js';
import { drawGround, drawRest, coverTexture, drawCover } from './mapArt.js';
import { drawEnvironment, drawEncounterHazards } from './encounterView.js';
import { drawBossHazards } from './boss.js';
import { drawItemIcon } from './itemIcons.js';
import { remainingStock } from './economy.js';
import { campaign, viewport, world } from './data/balance.js';
import { itemRarities as rarities, relics } from './data/progression.js';
import { canSummonBoss, nearestObject, objectName } from './expedition.js';

const colors = {
  cores: '#89f2ff', scrapper: '#78ffb2', printer: '#db91ff', camp: '#55f6d4', chest: '#ffe581', forge: '#86cfff', gate: '#ff9b86', exit: '#9be8da', shop: '#5bbaff', relic: '#ceabff',
  powerStation: '#7bdcd8', potion: '#95eda8', heal: '#95eda8', bossKey: '#ffd66c', goldShop: '#ffd36d'
};
const symbols = { powerStation: '能', goldShop: '金', cores: '核', exchange: '升', scrapper: '收', printer: '印', camp: '营', chest: '箱', forge: '锻', gate: '首', bossKey: '钥', exit: '出', shop: '店', relic: '◆', potion: '+', heal: '+' };
const grids = ['#0a1124', '#16102a', '#091d2c', '#221325', '#17132e', '#210c24'];
const gateLocked = (state, obj) => obj.kind === 'gate' && !canSummonBoss(state);

export function drawTerrain(ctx, state) {
  const rest = state.phase === 'rest';
  const width = rest ? 650 : world.width;
  const height = rest ? 380 : world.height;
  ctx.save();
  ctx.translate((world.width - width) / 2, (world.height - height) / 2);
  if (rest && drawRest(ctx, state.player)) {
    ctx.restore();
    return;
  }
  ctx.fillStyle = rest ? '#142823' : grids[state.floor - 1];
  ctx.fillRect(0, 0, width, height);
  const textured = !rest && drawGround(ctx, state);
  ctx.strokeStyle = textured ? '#63caff06' : '#63caff12';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 20; x < width; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
  for (let y = 20; y < height; y += 40) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
  ctx.stroke();
  drawZeroSector(ctx, state);
  drawEnvironment(ctx, state);
  if (!rest) drawMapPulses(ctx, state, width, height);
  ctx.strokeStyle = rest ? '#63bda7' : '#c8ad72';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, width - 4, height - 4);
  const cover = !rest && coverTexture(state.floor);
  for (const { x, y, r } of state.terrain) {
    if (Math.abs(x - state.player.x) > viewport.width / 2 + r + 2 || Math.abs(y - state.player.y) > viewport.height / 2 + r + 2) continue;
    if (cover) {
      drawCover(ctx, cover, x, y, r);
      continue;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = '#1a2945';
    ctx.fill();
    ctx.strokeStyle = '#46668b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r - 7, Math.PI * 1.08, Math.PI * 1.65);
    ctx.strokeStyle = '#9ec6cd';
    ctx.stroke();
  }
  ctx.restore();
}

function drawMapPulses(ctx, state, width, height) {
  const ordered = state.phase === 'cleared';
  const intense = state.phase === 'boss' && !state.bossDefeated;
  const time = state.elapsed;
  const localX = state.player.x - (world.width - width) / 2;
  const localY = state.player.y - (world.height - height) / 2;
  const period = ordered ? 2.8 : intense ? 0.92 : 1.9;
  const start = Math.floor(Math.max(0, localX - viewport.width / 2) / 40) * 40;
  const stop = Math.min(width, localX + viewport.width / 2 + 40);
  const firstRow = Math.floor(Math.max(0, localY - viewport.height / 2) / 40) * 40;
  const lastRow = Math.min(height, localY + viewport.height / 2 + 40);
  ctx.save();
  // 世界坐标固定，镜头移动时光波不会跟着玩家滑动。
  for (let x = Math.floor(start / 440)*440; x <= stop+180; x += 440) {
    for (let y = Math.floor(firstRow / 320)*320; y <= lastRow+180; y += 320) {
      const offset = ordered ? 0 : Math.abs(Math.sin(x*0.013 + y*0.024));
      const t = (time / period + offset) % 1;
      drawFx(ctx, intense ? 'rage' : 'calm', x, y, 72+280*t, Math.sin(t*Math.PI)*(intense ? 0.16 : 0.09));
    }
  }
  ctx.lineWidth = intense ? 2 : 1;
  for (let y = firstRow; y <= lastRow; y += 40) {
    const jitter = ordered ? 0 : 0.55 * Math.sin(y * 0.05 + time * 2.7);
    const phase = ((time / period - y / 560 + jitter) % 1 + 1) % 1;
    const strength = Math.max(0, 1 - Math.abs(phase - 0.5) * 7);
    if (!strength) continue;
    ctx.globalAlpha = strength * (intense ? 0.34 : ordered ? 0.18 : 0.19);
    ctx.strokeStyle = intense ? '#ff65b8' : '#5af2ff';
    ctx.beginPath();
    for (let x = start; x < stop; x += 40) {
      if (!ordered && Math.sin(x * 0.063 + y * 0.11 + time * 5) < -0.1) continue;
      ctx.moveTo(x + 1, y);
      ctx.lineTo(x + 39, y);
    }
    ctx.stroke();
  }
  const age = time - state.relaySettledAt;
  if (ordered && state.relaySettledAt !== null && age < 2.1 && state.gate) {
    ctx.strokeStyle = '#70ffe6';
    for (const delay of [0, 0.18]) {
      const progress = (age - delay) / 1.9;
      if (progress < 0 || progress >= 1) continue;
      ctx.globalAlpha = (1 - progress) * 0.75;
      ctx.lineWidth = 1 + (1 - progress) * 5;
      ctx.beginPath();
      ctx.arc(state.gate.x, state.gate.y, 20 + 1100 * progress, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// 未打开的宝箱和药水也可能携带随机 key，不能据此透露奖励。
export function objectIcon(obj) {
  switch (obj.kind) {
    case 'relic': case 'shop': case 'printer': case 'exchange': return obj.key ? relics[obj.key].icon : null;
    case 'potion': case 'bossKey': case 'chest': case 'heal': case 'scrapper': case 'cores': return obj.kind;
    default: return null;
  }
}

// 只标记已落地的猩红遗物，避免泄露宝箱内容或误标兑换商品。
function isScarletDrop(obj) {
  return obj.kind === 'relic' && relics[obj.key]?.tier === 'scarlet';
}

function drawScarletBeam(ctx, x, y, time) {
  const pulse = (1 + Math.sin(time * 4)) / 2;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.globalCompositeOperation = 'lighter';
  const beam = ctx.createLinearGradient(0, -136, 0, 0);
  beam.addColorStop(0, '#ff003000');
  beam.addColorStop(0.6, '#ff003875');
  beam.addColorStop(1, '#ff234ae0');
  ctx.fillStyle = beam;
  for (const width of [46, 24, 8]) {
    ctx.globalAlpha = (0.65 + pulse * 0.35) * (width === 46 ? 0.45 : 1);
    ctx.fillRect(-width/2, -136, width, 136);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffd9cb';
  ctx.fillRect(-1, -86, 2, 72);
  // 固定轨迹，不占用掉落与战斗的随机数。
  for (let i = 0; i < 14; i++) {
    const t = (time * (0.57 + i % 3 * 0.13) + i * 0.39) % 1;
    const dx = (i % 2 ? 1 : -1) * (13 + i % 5 * 5) * (1 - t * 0.5);
    ctx.globalAlpha = Math.sin(t * Math.PI);
    ctx.fillStyle = i % 3 ? '#ff1748' : '#ffeabe';
    ctx.fillRect(Math.round(dx), -Math.round(t * 115), 3, i % 3 ? 7 : 3);
  }
  ctx.globalAlpha = 0.75 + pulse * 0.25;
  ctx.strokeStyle = '#ff1847';
  ctx.lineWidth = 3;
  ctx.rotate(Math.PI / 4);
  const size = 23 + pulse * 3;
  ctx.strokeRect(-size, -size, size * 2, size * 2);
  ctx.restore();
}

function drawLoot(ctx, obj, state, color, active, icon) {
  const player = state.player;
  const pickup = obj.kind === 'relic' || obj.kind === 'potion';
  const x = obj.x;
  // 脚下物品的图标与名称一起让开人物和血条，交互距离仍取原地图坐标。
  const near = active && Math.abs(x - player.x) < 40;
  const y = near ? player.y - 76 : obj.y;
  const scarlet = isScarletDrop(obj);
  if (scarlet) drawScarletBeam(ctx, x, y, state.elapsed);
  const half = scarlet ? 20 : active ? 18 : 15;
  ctx.fillStyle = '#080c21e8';
  ctx.strokeStyle = color;
  ctx.lineWidth = active ? 2 : 1;
  ctx.fillRect(x - half, y - half, half * 2, half * 2);
  ctx.strokeRect(x - half, y - half, half * 2, half * 2);
  if (!drawItemIcon(ctx, icon, x, y, half * 2)) {
    ctx.fillStyle = color;
    ctx.fillText(symbols[obj.kind], x, y + 5);
  }
  if (!active && pickup) return;
  let label = objectName(state, obj);
  if (obj.kind === 'exchange') {
    label = active ? label + (remainingStock(obj) ? ` · ${rarities[obj.lower].name}×${campaign.upgradeCost[obj.lower]} · 剩余${remainingStock(obj)}次` : ' · 售罄')
      : `${rarities[obj.tier].name}兑换 · ${remainingStock(obj)}次`;
  } else if (obj.price) label += ' · ' + obj.price + ' 金';
  ctx.font = 'bold 13px "Microsoft YaHei",sans-serif';
  const width = ctx.measureText(label).width + 10;
  ctx.fillStyle = '#06091ddd';
  ctx.fillRect(x - width / 2, y + half + 3, width, 19);
  ctx.fillStyle = color;
  ctx.fillText(label, x, y + half + 17);
}

export function drawObjects(ctx, state) {
  const selected = nearestObject(state);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.imageSmoothingEnabled = false;
  for (const obj of state.objects) {
    if (Math.abs(obj.x - state.player.x) > viewport.width / 2 + 120 || Math.abs(obj.y - state.player.y) > viewport.height / 2 + 50) continue;
    const locked = gateLocked(state, obj);
    const color = obj.kind === 'powerStation' ? (obj.status === 'complete' ? '#6bffe1' : obj.status === 'active' ? '#ffd46c' : '#7bdcd8') : locked ? '#88958f' : ['exchange', 'shop', 'relic', 'printer'].includes(obj.kind)
      ? rarities[relics[obj.key]?.tier ?? obj.tier].color : colors[obj.kind];
    const active = obj === selected;
    const icon = objectIcon(obj);
    if (icon) {
      drawLoot(ctx, obj, state, color, active, icon);
      continue;
    }
    ctx.fillStyle = active ? color : '#0c1214';
    ctx.strokeStyle = color;
    ctx.lineWidth = active ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(obj.x, obj.y, 16, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = active ? '#0c1214' : color;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(locked ? '锁' : symbols[obj.kind], obj.x, obj.y + 5);
    let label = objectName(state, obj) + (obj.price ? ' · ' + obj.price + ' 金' : '');
    ctx.font = 'bold 13px sans-serif';
    const width = ctx.measureText(label).width + 12;
    ctx.fillStyle = '#080e0de6';
    ctx.fillRect(obj.x - width / 2, obj.y - 44, width, 21);
    ctx.fillStyle = color;
    ctx.fillText(label, obj.x, obj.y - 29);
  }
  ctx.restore();
}

export function drawDanger(ctx, state) {
  ctx.save();
  const relay = state.relay;
  if (relay) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#70a5b7';
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.arc(relay.x, relay.y, relay.radius, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#70eddf';
    ctx.beginPath();
    ctx.arc(relay.x, relay.y, relay.radius, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * relay.time / relay.needed);
    ctx.stroke();
  }
  const trap = state.trap;
  if (trap) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(trap.x, trap.y);
    ctx.arc(trap.x, trap.y, trap.radius*1.5, trap.gap + Math.PI/12, trap.gap + Math.PI*23/12);
    ctx.clip();
    drawFx(ctx, 'trap'+state.floor, trap.x, trap.y, trap.radius*2.25, 0.48);
    ctx.restore();
    ctx.strokeStyle = '#ff9a6d';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(trap.x, trap.y, trap.radius, trap.gap + Math.PI / 12, trap.gap + 2 * Math.PI - Math.PI / 12);
    ctx.stroke();
  }
  const bolt = state.lightning;
  if (bolt) {
    drawFx(ctx, 'trap'+state.floor, bolt.x, bolt.y, bolt.radius*2.25, 0.63);
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, bolt.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#ff9f2533';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffb646';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, bolt.radius * bolt.time / campaign.lightning.warning, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffe299';
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('落雷 · 离开橙圈', bolt.x, bolt.y - bolt.radius - 10);
  }
  drawEncounterHazards(ctx, state);
  drawBossHazards(ctx, state.boss);
  for (const shot of state.hostile) {
    if (state.floor === 1) {
      ctx.strokeStyle = '#ff397999';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(shot.x - shot.vx * 0.085, shot.y - shot.vy * 0.085);
      ctx.lineTo(shot.x, shot.y);
      ctx.stroke();
    }
    ctx.fillStyle = '#ff4777';
    ctx.strokeStyle = '#ffd4dd';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawRadar(ctx, state) {
  if (state.phase === 'rest') return;
  ctx.save();
  ctx.translate(viewport.width - 146, 14);
  ctx.fillStyle = '#070e12cc';
  ctx.fillRect(0, 0, 132, 74);
  ctx.strokeStyle = '#52625d';
  ctx.strokeRect(0, 0, 132, 74);
  function mark(point, color, size) {
    ctx.fillStyle = color;
    ctx.fillRect(point.x / world.width * 132 - size / 2, point.y / world.height * 74 - size / 2, size, size);
  }
  ctx.strokeStyle = '#ffffff42';
  ctx.strokeRect((state.player.x - viewport.width / 2) / world.width * 132,
    (state.player.y - viewport.height / 2) / world.height * 74,
    viewport.width / world.width * 132, viewport.height / world.height * 74);
  // 一个三选一商店只标记一次，避免缩放后遮住相邻宝箱。
  const shops = new Set();
  for (const obj of state.objects) {
    if (obj.kind === 'bossKey') continue;
    if (obj.kind === 'shop') {
      if (shops.has(obj.group)) continue;
      shops.add(obj.group);
      mark(obj, colors.shop, 6);
      continue;
    }
    const size = ['gate', 'camp'].includes(obj.kind) ? 7 : ['scrapper', 'printer'].includes(obj.kind) ? 5 : obj.kind === 'chest' ? 4 : 3;
    mark(obj, obj.kind === 'powerStation' ? (obj.status === 'complete' ? '#6bffe1' : '#ffd46c') : gateLocked(state, obj) ? '#88958f' : colors[obj.kind], size);
  }
  if (state.relay) mark(state.relay, colors.camp, 7);
  if (state.boss?.hp > 0) mark(state.boss, colors.gate, 7);
  for (const obj of state.objects) {
    if (!isScarletDrop(obj)) continue;
    mark(obj, '#ff003a', 10 + Math.sin(state.elapsed * 4) * 2);
    mark(obj, '#fff1ba', 4);
  }
  mark(state.player, '#fff', 5);
  ctx.restore();
}
