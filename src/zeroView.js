import { zeroRules } from './data/zeroSector.js';

export function drawZeroSector(ctx, state) {
  if (!state.zeroSector || state.phase === 'rest') return;
  const c = zeroRules.center;
  ctx.save();
  // 只画建筑地面和供电道路，不建立额外碰撞墙。
  ctx.fillStyle = '#26314d88';
  ctx.fillRect(c.x - 130, 400, 260, zeroRules.spawn.y - 400);
  ctx.fillRect(850, c.y - 130, 4060, 260);
  for (const d of zeroRules.districts) {
    ctx.fillStyle = d.color + '28';
    ctx.fillRect(d.x - 720, d.y - 440, 1440, 880);
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(d.x - 720, d.y - 440, 1440, 880);
    ctx.fillStyle = '#b3c3db';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.name, d.x, d.y - 390);
    const station = state.zeroSector.stations.find(s => s.id === d.id);
    ctx.strokeStyle = station.status === 'complete' ? '#6bffe1' : '#77829d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(d.x,d.y);
    ctx.lineTo(c.x,c.y);
    ctx.stroke();
  }
  const settled = state.phase === 'cleared';
  ctx.fillStyle = settled ? '#0b2828' : '#1b1734';
  ctx.strokeStyle = settled ? '#68ffe0' : state.phase === 'boss' ? '#ff7bab' : '#8983b9';
  ctx.lineWidth = state.phase === 'boss' ? 5 : 3;
  ctx.beginPath();
  ctx.arc(c.x,c.y,zeroRules.arenaRadius,0,Math.PI*2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = settled ? '#407b7655' : '#77759a44';
  ctx.lineWidth = 2;
  for (const radius of [100, 260, 420]) {
    ctx.beginPath();
    ctx.arc(c.x,c.y,radius,0,Math.PI*2);
    ctx.stroke();
  }
  for (let i=0;i<12;i++) {
    const angle=i*Math.PI/6;
    ctx.beginPath();
    ctx.moveTo(c.x+Math.cos(angle)*300,c.y+Math.sin(angle)*300);
    ctx.lineTo(c.x+Math.cos(angle)*470,c.y+Math.sin(angle)*470);
    ctx.stroke();
  }
  ctx.fillStyle = '#b7c6dc';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(settled ? '零域已平复' : '中央核心', c.x, c.y - 420);
  ctx.restore();
}

export function drawZeroWeakness(ctx, boss) {
  if (!boss?.zeroCore || boss.hp <= 0) return;
  const weak = boss.weakUntil > boss.age;
  ctx.save();
  ctx.translate(boss.x,boss.y);
  ctx.strokeStyle = weak ? '#6bffe0' : '#b1a1c9';
  ctx.lineWidth = 5;
  const opening = weak ? 0.35 : 0;
  for (let i=0;i<4;i++) {
    ctx.beginPath();
    ctx.arc(0,0,weak?55:43,i*Math.PI/2+opening,(i+1)*Math.PI/2-opening);
    ctx.stroke();
  }
  ctx.font='bold 13px sans-serif';
  ctx.textAlign='center';
  ctx.fillStyle=weak?'#6bffe0':'#d4c9e6';
  ctx.fillText(weak?'弱点 · 承伤 +30%':'装甲闭合',0,-68);
  ctx.restore();
}
