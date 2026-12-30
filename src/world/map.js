import { campaign, world } from '../core/balance.js';
import { stagePrice } from './danger.js';
import { availableRelics, drawRelic, stockShop } from '../shops/economy.js';
import { distance } from '../core/math.js';

const pick = array => array[Math.floor(Math.random() * array.length)];

// 每格只放一个点位，格内随机偏移。一次性布置整层，避免重叠或重试失败少放宝箱。
export function populateMap(state, center) {
  const { columns, rows, chests } = campaign.sectors;
  const cells = [];
  const printerPool = availableRelics(state);
  const width = world.width / (columns * 4);
  const height = world.height / (rows * 4);
  function take(pool = cells) {
    const point = pick(pool);
    cells.splice(cells.indexOf(point), 1);
    return point;
  }
  // 每个区域内部再划分 4×4 格，商店、宝箱和其他资源不共用格子。
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const sector = [];
      for (let i = 0; i < 16; i++) {
        const point = {
          x: (col * 4 + i % 4 + 0.5) * width + Math.random() * 160 - 80,
          y: (row * 4 + Math.floor(i / 4) + 0.5) * height + Math.random() * 120 - 60
        };
        sector.push(point);
        cells.push(point);
      }
      // 中部上下两个区域各留一格给早期宝箱。
      const near = sector.filter(point => distance(point, center) <= 480);
      const market = take(sector.filter(point => distance(point, center) > 480));
      stockShop(state, market.x, market.y);
      sector.splice(sector.indexOf(market), 1);
      for (let i = 0; i < chests; i++) {
        const pool = i === 0 && near.length ? near : sector.filter(cell => !near.includes(cell));
        const point = take(pool);
        sector.splice(sector.indexOf(point), 1);
        state.objects.push({ ...point, kind: 'chest', price: stagePrice(state, campaign.chestPrice), key: drawRelic(state, undefined, { source: 'chest' }) });
      }
      // 每区随机一个打印机，交错放置回收机，避免机器集中在一角。
      const printer = take(sector);
      sector.splice(sector.indexOf(printer), 1);
      if (!printerPool.length) printerPool.push(...availableRelics(state));
      const key = drawRelic(state, printerPool, { source: 'printer' });
      printerPool.splice(printerPool.indexOf(key), 1);
      state.objects.push({ ...printer, kind: 'printer', key });
      if ((row + col + state.floor) % 2 === 0) state.objects.push({ ...take(sector), kind: 'scrapper' });
    }
  }
  const gate = take(cells.filter(point => distance(point, center) > world.width * 0.32));
  state.objects.push({ ...gate, kind: 'gate' });
  const keyCells = cells.filter(point => distance(point, center) > 700 && distance(point, gate) > 900);
  state.objects.push({ ...take(keyCells.length ? keyCells : cells), kind: 'bossKey' });
  for (let i = 0; i < campaign.potionCount; i++) state.objects.push({ ...take(), kind: 'potion' });
}
