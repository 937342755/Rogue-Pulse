import { relics } from '../items/definitions.js';
import { viewport, world } from '../core/balance.js';

// 每格 60 世界单位，对应雷达 2×2 像素。存档已有 Set 编解码。
const cell = 60;
const cols = world.width / cell;
const rows = world.height / cell;
export function explore(state) {
  if (state.phase === 'rest') return;
  const {x,y} = state.player;
  const left = Math.floor((x - viewport.width/2)/cell);
  const top = Math.floor((y - viewport.height/2)/cell);
  const origin = top*cols+left;
  if (state.explored && state.lastView === origin) return;
  state.lastView = origin;
  state.explored ??= new Set();
  for (let j=Math.max(0,top); j<Math.min(rows,top+10); j++)
    for (let i=Math.max(0,left); i<Math.min(cols,left+17); i++)
      state.explored.add(j*cols+i);
}

export function discovered(state, point) {
  return state.explored?.has(Math.floor(point.y/cell)*cols + Math.floor(point.x/cell)) ?? false;
}

export function supplyTarget(state, kind) {
  if (!state.bossDefeated || state.phase === 'rest') return;
  let nearest, best = Infinity;
  for (const obj of state.objects) {
    if (obj.kind !== kind) continue;
    const d = (obj.x-state.player.x)**2+(obj.y-state.player.y)**2;
    if (d < best) { nearest = obj; best = d; }
  }
  return nearest;
}

// 探索层按已探索格数缓存，走动时只在揭开新格时更新。
const layers = new WeakMap();
function terrainLayer(state) {
  let layer = layers.get(state.explored);
  if (!layer) {
    const canvas = document.createElement('canvas');
    canvas.width = cols*2;
    canvas.height = rows*2;
    layer = { canvas, count:0 };
    layers.set(state.explored,layer);
  }
  if (layer.count !== state.explored.size) {
    const g = layer.canvas.getContext('2d');
    g.fillStyle = '#17405a';
    for (const n of state.explored) g.fillRect(n%cols*2, Math.floor(n/cols)*2,2,2);
    layer.count = state.explored.size;
  }
  return layer.canvas;
}

export function drawRadar(ctx,state) {
  if (typeof document === 'undefined' || state.phase === 'rest' || !state.explored) return;
  ctx.save();
  ctx.translate(viewport.width-202,9);
  ctx.fillStyle='#05091af5';
  ctx.fillRect(-2,-2,196,132);
  ctx.drawImage(terrainLayer(state),0,0);
  ctx.strokeStyle='#54c4de';
  ctx.strokeRect(-.5,-.5,193,109);
  const shops = new Set();
  const palette = { chest:'#ffcf57', shop:'#52f5ff', gate:'#ff5379', camp:'#74ffc2',
    powerStation:'#ff8356', printer:'#c08bff', scrapper:'#c08bff', potion:'#78ed92', relic:'#ffe9ff' };
  function mark(obj,kind) {
    const x=Math.round(obj.x/30), y=Math.round(obj.y/30);
    ctx.fillStyle=palette[kind];
    if (kind==='shop') {
      ctx.beginPath();ctx.moveTo(x,y-4);ctx.lineTo(x+4,y);ctx.lineTo(x,y+4);ctx.lineTo(x-4,y);ctx.fill();
    } else if (kind==='chest') ctx.fillRect(x-2,y-2,5,4);
    else if (kind==='gate'||kind==='camp'||kind==='powerStation') {
      ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();
    } else ctx.fillRect(x-1,y-1,3,3);
  }
  for (const obj of state.objects) {
    if (!palette[obj.kind]) continue;
    const supply = obj.kind==='shop'||obj.kind==='chest';
    if (!discovered(state,obj) && !(state.bossDefeated && supply)) continue;
    if (obj.kind==='shop') {
      if (shops.has(obj.group)) continue;
      shops.add(obj.group);
    }
    mark(obj,obj.kind);
  }
  if (state.relay) mark(state.relay,'camp');
  if (state.boss?.hp>0) mark(state.boss,'gate');
  for (const obj of state.objects) {
    if (obj.kind!=='relic'||relics[obj.key]?.tier!=='scarlet'||(!state.bossDefeated&&!discovered(state,obj))) continue;
    const r=5+Math.sin(state.elapsed*4);
    ctx.fillStyle='#ff003a';ctx.fillRect(obj.x/30-r,obj.y/30-r,r*2,r*2);
    ctx.fillStyle='#fff1ba';ctx.fillRect(obj.x/30-2,obj.y/30-2,4,4);
  }
  const x=state.player.x/30,y=state.player.y/30;
  ctx.strokeStyle='#ffffff75';ctx.strokeRect(x-16,y-9,32,18);
  ctx.fillStyle='#fff';ctx.fillRect(x-2,y-2,5,5);
  ctx.font='bold 14px sans-serif';ctx.textAlign='left';
  for (const [id,label,left] of [['chest','■箱',1],['shop','◆店',45],['gate','●目标',88],['printer','▪机',155]]) {
    ctx.fillStyle=palette[id];ctx.fillText(label,left,125);
  }
  ctx.restore();
}
