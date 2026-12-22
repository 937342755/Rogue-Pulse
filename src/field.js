import { remainingStock } from './economy.js';
import { campaign, viewport, world } from './data/balance.js';
import { rarities, relics } from './data/progression.js';
import { nearestObject, objectName } from './expedition.js';

const colors = {
  cores: '#89f2ff', scrapper: '#78ffb2', printer: '#db91ff', camp: '#55f6d4', chest: '#ffe581', forge: '#86cfff', gate: '#ff9b86', exit: '#9be8da', shop: '#5bbaff', relic: '#ceabff',
  potion: '#95eda8', heal: '#95eda8'
};
const symbols = { cores: '核', exchange: '升', scrapper: '收', printer: '印', camp: '营', chest: '箱', forge: '锻', gate: '首', exit: '出', shop: '店', relic: '◆', potion: '+', heal: '+' };
const grids = ['#101a17', '#201815', '#101928', '#2a1814', '#241b2b', '#211524'];

export function drawTerrain(ctx, state) {
  const rest = state.phase === 'rest';
  const width = rest ? 650 : world.width;
  const height = rest ? 380 : world.height;
  ctx.save();
  ctx.translate((world.width - width) / 2, (world.height - height) / 2);
  ctx.fillStyle = rest ? '#142823' : grids[state.floor - 1];
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#ffffff0d';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 20; x < width; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
  for (let y = 20; y < height; y += 40) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
  ctx.stroke();
  ctx.strokeStyle = rest ? '#63bda7' : '#c8ad72';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, width - 4, height - 4);
  for (const { x, y, r } of state.terrain) {
    if (Math.abs(x - state.player.x) > viewport.width / 2 + r + 2 || Math.abs(y - state.player.y) > viewport.height / 2 + r + 2) continue;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = '#263a40';
    ctx.fill();
    ctx.strokeStyle = '#5b7980';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r - 7, Math.PI * 1.08, Math.PI * 1.65);
    ctx.strokeStyle = '#9ec6cd';
    ctx.stroke();
  }
  ctx.restore();
}

export function drawObjects(ctx, state) {
  const selected = nearestObject(state);
  ctx.save();
  ctx.textAlign = 'center';
  for (const obj of state.objects) {
    if (Math.abs(obj.x - state.player.x) > viewport.width / 2 + 120 || Math.abs(obj.y - state.player.y) > viewport.height / 2 + 50) continue;
    const color = ['exchange', 'shop', 'relic', 'printer'].includes(obj.kind) ? rarities[relics[obj.key].tier].color : colors[obj.kind];
    const active = obj === selected;
    ctx.fillStyle = active ? color : '#0c1214';
    ctx.strokeStyle = color;
    ctx.lineWidth = active ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(obj.x, obj.y, 16, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = active ? '#0c1214' : color;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(symbols[obj.kind], obj.x, obj.y + 5);
    if (!active && ['potion', 'relic'].includes(obj.kind)) continue;
    let label = objectName(state, obj) + (obj.price ? ' · ' + obj.price + ' 金' : '');
    if (obj.kind === 'exchange') {
      const stock = remainingStock(obj);
      label += stock ? ` · ${rarities[obj.lower].name}×${campaign.upgradeCost[obj.lower]}` : ' · 售罄';
    }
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
    ctx.strokeStyle = '#ff9a6d';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(trap.x, trap.y, trap.radius, trap.gap + Math.PI / 12, trap.gap + 2 * Math.PI - Math.PI / 12);
    ctx.stroke();
  }
  const bolt = state.lightning;
  if (bolt) {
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
  const slam = state.boss?.hp > 0 ? state.boss.slam : null;
  if (slam) {
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(slam.x, slam.y, slam.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#ff404047';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ff7966';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(slam.x, slam.y, slam.radius * (1 - slam.time / 0.95), 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const shot of state.hostile) {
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
    if (obj.kind === 'shop') {
      if (shops.has(obj.group)) continue;
      shops.add(obj.group);
      mark(obj, colors.shop, 6);
      continue;
    }
    const size = ['gate', 'camp'].includes(obj.kind) ? 7 : ['scrapper', 'printer'].includes(obj.kind) ? 5 : obj.kind === 'chest' ? 4 : 3;
    mark(obj, colors[obj.kind], size);
  }
  if (state.relay) mark(state.relay, colors.camp, 7);
  if (state.boss?.hp > 0) mark(state.boss, colors.gate, 7);
  mark(state.player, '#fff', 5);
  ctx.restore();
}
