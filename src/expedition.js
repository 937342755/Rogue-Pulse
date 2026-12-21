import { resetAim } from './aim.js';
import { stockExchange } from './exchange.js';
import { changeRelic, drawRelic, stockShop, refreshShop, remainingStock, purchase } from './economy.js';
import { createTerrain, resolveCover } from './terrain.js';
import { campaign, world, enemies, enemyGrowth } from './data/balance.js';
import { rarities, relics } from './data/progression.js';
import { clamp, distance } from './math.js';

const center = { x: world.width / 2, y: world.height / 2 };
const pick = array => array[Math.floor(Math.random() * array.length)];

// 每层独立布置资源。切换场景只清理战场实体，保留本局装备和属性。
export function enterFloor(state, rest = false) {
  resetAim(state);
  if (!rest) state.recycled = 0;
  Object.assign(state, {
    phase: rest ? 'rest' : 'explore', floorTime: 0, floorKills: 0, objects: [], terrain: [], gate: null, enemies: [], hostile: [],
    bullets: [], gems: [], rings: [], waves: [], overdrive: 0, echoes: [], trap: null, boss: null,
    stationary: { ...center, time: 0 }, lightning: null,
    eliteIn: campaign.eliteEvery, ringIn: campaign.ringEvery, spawnIn: enemies.firstSpawn,
    notice: '', noticeTime: 0, volleyReady: false
  });
  Object.assign(state.player, center, { invulnerable: 0 });
  for (const weapon of Object.values(state.weapons)) {
    weapon.burstIn = 0;
    weapon.pending = weapon.readyIn = 0;
  }
  const { x, y } = center;
  if (rest) {
    stockShop(state, x, y - 90);
    stockExchange(state, x, y);
    state.objects.push({ kind: 'refresh', x: x - 230, y, price: campaign.refreshPrice },
      { kind: 'forge', x: x + 230, y }, { kind: 'heal', x: x - 245, y: y + 120, price: campaign.healPrice },
      { kind: 'exit', x: x + 245, y: y + 120 }, { kind: 'relic', key: drawRelic(state), x: x - 130, y: y + 38 });
    return;
  }
  populateMap(state);
  state.terrain = createTerrain(state.objects, center);
}

// 每格只放一个点位，格内随机偏移。一次性布置整层，避免重叠或重试失败少放宝箱。
function populateMap(state) {
  const { columns, rows, chests } = campaign.sectors;
  const cells = [];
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
        state.objects.push({ ...point, kind: 'chest', price: campaign.chestPrice, key: drawRelic(state) });
      }
    }
  }
  const gate = take(cells.filter(point => distance(point, center) > world.width * 0.32));
  state.objects.push({ ...gate, kind: 'gate' });
  for (let i = 0; i < campaign.potionCount; i++) state.objects.push({ ...take(), kind: 'potion' });
}

export function clearFloor(state) {
  resetAim(state);
  // 保留原地图、掉落和经验，原召唤点变成单向休息区入口。
  Object.assign(state, {
    phase: 'cleared', lightning: null, boss: null, trap: null, enemies: [], hostile: [], bullets: [],
    rings: [], waves: [], overdrive: 0, echoes: [], incoming: 0, notice: '首领已击败 · 可以安全探索', noticeTime: 3
  });
  state.player.invulnerable = 0;
  state.objects.push({ ...state.gate, kind: 'camp' });
}

export function dropLoot(state, enemy) {
  const elite = enemy.kind === 'elite';
  state.gold += elite ? 12 : 1;
  if (!elite && Math.random() >= 0.036) return;
  const kind = elite || Math.random() < 0.35 ? 'relic' : 'potion';
  state.objects.push({ kind, key: drawRelic(state), x: clamp(enemy.x, 20, world.width - 20), y: clamp(enemy.y, 20, world.height - 20) });
}

export function nearestObject(state) {
  let nearest;
  let range = campaign.interactionRange;
  for (const obj of state.objects) {
    const gap = distance(obj, state.player);
    if (gap <= range) {
      nearest = obj;
      range = gap;
    }
  }
  return nearest;
}

export function gateRemaining(state) {
  return Math.max(0, campaign.gateKills[state.floor - 1] - state.floorKills);
}

export function objectName(state, obj) {
  switch (obj.kind) {
    case 'refresh': return '刷新商店';
    case 'camp': return '进入休息区';
    case 'chest': return '遗物宝箱';
    case 'forge': return '战斗工坊';
    case 'gate': return gateRemaining(state) ? '首领未解锁' : '召唤首领';
    case 'exit': return state.floor === campaign.floors.length ? '进入下一周目' : '前往下一层';
    case 'heal': return '治疗站';
    case 'potion': return '回血药';
    default: return relics[obj.key].name;
  }
}

export function interactionHint(state, obj) {
  if (!obj) return '';
  const name = objectName(state, obj);
  if (obj.kind === 'gate' && gateRemaining(state)) return `再击败 ${gateRemaining(state)} 名敌人即可召唤首领`;
  if (obj.kind === 'shop') {
    const { tier, detail } = relics[obj.key];
    if (state.phase === 'rest') {
      const stock = remainingStock(obj);
      const title = `${rarities[tier].name} · ${name} · ${detail}`;
      if (!stock) return title + '\n已售罄 · 刷新保留';
      return title + `\n剩余 ${stock} 次 · 空格兑换 · ${rarities[tier].name}碎片 ${state.shards[tier]}/${campaign.shardCost[tier]}`;
    }
    const gold = state.gold < obj.price ? '金币不足' : `空格购买 ${obj.price} 金`;
    return `${rarities[tier].name} · ${name} · ${detail}\n三选一 · ${gold}`;
  }
  if (obj.kind === 'exchange') {
    const item = relics[obj.key];
    if (!remainingStock(obj)) return name + ' · 已售罄';
    return `${name} · ${item.detail}\n空格选择 ${campaign.upgradeCost} 份${rarities[obj.lower].name}遗物或碎片 · 剩余 ${remainingStock(obj)} 次`;
  }
  if (obj.kind === 'refresh') {
    if (!state.objects.some(item => item.kind === 'shop' && !item.bought)) return '所有商品已锁定';
    if (state.gold >= obj.price) return `空格刷新未购买商品 · ${obj.price} 金币 · 买过的商品保留`;
  }
  if (obj.price && state.gold < obj.price) return `${name} · 还差 ${obj.price - state.gold} 金币`;
  if (obj.kind === 'chest') return `空格开箱 · ${obj.price} 金币 · 获得一件随机遗物`;
  if (obj.kind === 'camp') return '空格进入休息区 · 离开后无法返回本层';
  if (obj.kind === 'heal' || obj.kind === 'potion') {
    if (state.player.hp >= state.player.maxHp) return '生命已满';
    return `空格 · 回复 ${healAmount(state)} 生命${obj.price ? ' / ' + obj.price + ' 金币' : ''}`;
  }
  if (obj.kind === 'relic') {
    return `空格拾取 · ${rarities[relics[obj.key].tier].name} · ${name} · ${relics[obj.key].detail}`;
  }
  return `空格 · ${name}`;
}

function healAmount(state) {
  return Math.round(campaign.healAmount * (1 + (state.effects.healing ?? 0)));
}

export function interact(state, { nextDifficulty } = {}) {
  const obj = nearestObject(state);
  if (!obj) return;
  if (obj.kind === 'shop' && state.phase === 'rest') return purchase(state, obj);
  if (obj.kind === 'exchange') return remainingStock(obj) ? obj : undefined;
  if (state.gold < (obj.price ?? 0)) return;
  const player = state.player;
  let message = objectName(state, obj);
  switch (obj.kind) {
    case 'refresh': return refreshShop(state);
    case 'camp':
      enterFloor(state, true);
      return;
    case 'chest':
      changeRelic(state, obj.key);
      message = `获得${rarities[relics[obj.key].tier].name}遗物 · ${relics[obj.key].name} · ${relics[obj.key].detail}`;
      break;
    case 'forge': return 'forge';
    case 'exit':
      if (state.floor === campaign.floors.length) {
        if (!nextDifficulty) return 'chooseDifficulty';
        state.difficulty = nextDifficulty;
        state.cycleTime = 0;
        state.cycle++;
        state.floor = 1;
      } else state.floor++;
      enterFloor(state);
      return;
    case 'gate': {
      if (gateRemaining(state)) return;
      const hp = Math.ceil(campaign.bossHealth[state.floor - 1] * enemyGrowth(state.cycleTime, enemies.damageDoublingSeconds) * state.difficulty.health);
      state.phase = 'boss';
      state.gate = obj;
      state.lightning = null;
      state.boss = {
        kind: 'boss', x: player.x + (player.x > center.x ? -275 : 275), y: player.y,
        r: 30, speed: 62, hp, maxHp: hp, age: 0, fireIn: 1.2, slowIn: 0, hitIn: 0, slamIn: 3
      };
      resolveCover(state.terrain, state.boss);
      state.enemies.push(state.boss);
      state.trap = null;
      message = campaign.bosses[state.floor - 1] + ' 来袭';
      break;
    }
    case 'heal':
    case 'potion':
      if (player.hp >= player.maxHp) return;
      player.hp = Math.min(player.maxHp, player.hp + healAmount(state));
      break;
    default:
      changeRelic(state, obj.key);
  }
  state.gold -= obj.price ?? 0;
  if (obj.group) state.objects = state.objects.filter(item => item.group !== obj.group);
  else if (obj.kind !== 'heal') state.objects.splice(state.objects.indexOf(obj), 1);
  state.notice = message;
  state.noticeTime = 1.4;
}
