import { rarities, relics } from './data/progression.js';

export const purposes = { attack: '攻击', survival: '生存', mobility: '机动', tactics: '战术' };
export const supplyIcons = ['cores', 'specialShard', 'chest', 'potion', 'heal', 'xp', 'exchange', 'scrapper', 'printer', 'bossKey'];
export const itemIconIds = [
  ...Object.values(relics).map(item => item.icon), ...supplyIcons,
  ...Object.keys(rarities).map(tier => tier + 'Shard')
];

// 单机版由构建脚本嵌入同一批 PNG。网页版路径相对于 index.html，兼容子目录部署。
const embedded = typeof __ITEM_PNG__ === 'undefined' ? null : __ITEM_PNG__;
const sources = new Map(itemIconIds.map(id => [id, embedded ? embedded[id] : './assets/items/' + id + '.png']));
const images = new Map();

export function iconSource(id) {
  const source = sources.get(id);
  if (!source) throw new Error('未映射的道具图标 ' + id);
  return source;
}

function cachedImage(id) {
  if (!images.has(id)) {
    const image = new Image(40, 40);
    image.className = 'item-icon';
    image.alt = '';
    image.draggable = false;
    image.onerror = () => console.error('道具图标加载失败', id);
    image.src = iconSource(id);
    images.set(id, image);
  }
  return images.get(id);
}

export function preloadItems() {
  for (const id of itemIconIds) cachedImage(id);
}

export function iconElement(id) {
  return cachedImage(id).cloneNode(false);
}

export function drawItemIcon(ctx, id, x, y, size) {
  // 帧循环只读缓存。无图形环境或预加载尚未完成时，地图保留原来的交互标记。
  const image = images.get(id);
  if (!image) iconSource(id); // 未注册的 ID 必须报错
  if (!image?.complete || !image.naturalWidth) return false;
  ctx.drawImage(image, Math.round(x - size / 2), Math.round(y - size / 2), size, size);
  return true;
}
