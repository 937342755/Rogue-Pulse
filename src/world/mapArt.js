import { viewport, world } from '../core/balance.js';

const themes = ['moss', 'rust', 'reef', 'basalt', 'crystal', 'reactor'];
export const mapImages = [...themes.flatMap(id => [id, id + '-cover']), 'rest', 'city'];
const embedded = typeof __MAP_PNG__ === 'undefined' ? null : __MAP_PNG__;
const legacy = typeof location !== 'undefined' && new URLSearchParams(location.search).get('mapArt') === 'legacy';
const cache = new Map();

function texture(id) {
  if (legacy || typeof Image === 'undefined' || !id) return null;
  if (!cache.has(id)) {
    const image = new Image();
    image.onerror = () => console.warn('地图素材加载失败，使用原绘制', id);
    image.src = embedded?.[id] ?? './assets/maps/' + id + '.png';
    cache.set(id, image);
  }
  const image = cache.get(id);
  return image.complete && image.naturalWidth ? image : null;
}

// 地面以半块错行拼接。先让左右边缘重叠，再接上下行，只在首次使用时处理。
const repeats = new WeakMap();
function groundRepeat(tile) {
  if (repeats.has(tile)) return repeats.get(tile);
  const edge = 24, step = tile.naturalWidth - edge;
  function surface(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d');
  }
  function fade(ctx, horizontal) {
    const mask = ctx.createLinearGradient(0, 0, horizontal ? edge : 0, horizontal ? 0 : edge);
    mask.addColorStop(0, 'transparent');
    mask.addColorStop(1, 'black');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.globalCompositeOperation = 'source-over';
  }
  const row = surface(step, tile.naturalHeight);
  row.drawImage(tile, 0, 0);
  fade(row, true);
  row.globalCompositeOperation = 'destination-over';
  row.drawImage(tile, -step, 0);
  fade(row, false);
  const repeat = surface(step, step * 2);
  repeat.drawImage(row.canvas, -step / 2, -step);
  repeat.drawImage(row.canvas, step / 2, -step);
  repeat.drawImage(row.canvas, 0, 0);
  repeat.drawImage(row.canvas, -step / 2, step);
  repeat.drawImage(row.canvas, step / 2, step);
  repeats.set(tile, repeat.canvas);
  return repeat.canvas;
}

export function drawGround(ctx, state) {
  const tile = texture(themes[state.floor - 1]);
  if (!tile) return false;
  const repeat = groundRepeat(tile);
  const w = repeat.width * 3, h = repeat.height * 3;
  const { x, y } = state.player;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.beginPath();
  ctx.rect(0, 0, world.width, world.height);
  ctx.clip();
  ctx.globalAlpha = 0.76;
  for (let left = Math.floor((x - viewport.width / 2) / w) * w; left < x + viewport.width / 2; left += w) {
    for (let top = Math.floor((y - viewport.height / 2) / h) * h; top < y + viewport.height / 2; top += h) {
      ctx.drawImage(repeat, left, top, w, h);
    }
  }
  ctx.restore();
  return true;
}

export function coverTexture(floor) {
  const theme = themes[floor - 1];
  return theme && texture(theme + '-cover');
}

export function drawCover(ctx, image, x, y, r) {
  const scale = 2 * r / Math.max(image.naturalWidth, image.naturalHeight);
  const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#090d20';
  ctx.fill();
  ctx.strokeStyle = '#adc4e07a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.drawImage(image, x - w / 2, y - h / 2, w, h);
  ctx.restore();
}

export function drawRest(ctx, player) {
  const city = texture('city');
  const deck = texture('rest');
  if (!deck) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (city) {
    // 远景轻微视差，平台随世界移动。仅绘制休息区，不改变可行走边界。
    const x = (player.x - world.width / 2) * 0.8;
    const y = (player.y - world.height / 2) * 0.8;
    ctx.globalAlpha = 0.5;
    ctx.drawImage(city, Math.round(x - 235), Math.round(y - 125), 1120, 630);
    ctx.globalAlpha = 1;
  }
  // 两道空白地板拼缝吸收高度差，中央圆环和四周店铺保留原比例。
  const slices = [[0, 90, -60, 87], [90, 26, 27, 57], [116, 218, 84, 210],
    [334, 26, 294, 57], [360, 110, 351, 106]];
  for (const [sy, sh, dy, dh] of slices) {
    ctx.drawImage(deck, 0, sy, 836, sh, -77, dy, 804, dh);
  }
  ctx.restore();
  return true;
}
