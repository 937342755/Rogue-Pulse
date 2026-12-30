import { explore } from './exploration.js';
import { makeEnemy } from '../enemies/threats.js';
import { itemHints } from '../items/itemHints.js';
import { hasZeroSector, populateZeroSector, poweredStations, startPowerStation, zeroGuideTarget } from './zeroSector.js';
import { zeroRules } from './zeroRules.js';
import { createEnvironment } from './environment.js';
import { bossHealthRate, enemyArmor } from './danger.js';
import { eliteRelicChance, lootRules } from '../items/loot.js';
import { populateMap } from './map.js';
import { drawSpecial } from '../items/specialItems.js';
import { ensureRestScrapper, printerInputs, printItem } from '../shops/machines.js';
import { resetAim } from '../ui/aim.js';
import { stockExchange } from '../shops/exchange.js';
import { availableRelics, changeRelic, coreStock, drawRelic, convertGold, creditReward, supplyBudget, raiseMapPrices } from '../shops/economy.js';
import { createTerrain, resolveCover } from './terrain.js';
import { campaign, world, earlyMob, earlySkirmish, enemies } from '../core/balance.js';
import { itemRarities as rarities, relics, talents } from '../items/definitions.js';
import { clamp, distance } from '../core/math.js';
import { createShooter } from '../characters/scout/shooter.js';
import { restoreHealth } from '../combat/stats.js';
import { createGoldShop, ensureGoldShop } from '../shops/goldShop.js';
import { rollCoreReward, coreRefreshCost } from '../shops/starEconomy.js';

const center = { x: world.width / 2, y: world.height / 2 };

// 每层独立布置资源。切换场景只清理战场实体，保留本局装备和属性。
export function enterFloor(state, rest = false) {
  resetAim(state);
  state.meiyan = state.character.sprite === 'meiyan' ? {
    time: 0, stride: 0, moving: false, facing: 1, angle: 0,
    shot: -Infinity, castAt: -Infinity, skill: null
  } : null;
  state.scout = state.character.attack === 'rifle' ? {
    time: 0, stride: 0, moving: false, facing: 1, angle: 0,
    shot: -Infinity, rollAt: -Infinity, storm: -Infinity
  } : null;
  state.shooter = state.characterId === 'scout' ? createShooter(state) : null;
  Object.assign(state, {
    relicToastUntil: 0, explored: new Set(), lastView: null,
    zeroSector: null, encounterVersion: 6, marketVersion: 3, stressUntil: 0, stimulantUntil: 0, shieldReadyAt: state.elapsed + relics.guardBattery.delay,
    danger: state.danger ?? 0, localDanger: 0, dangerTime: 0, floorKills: 0, hasBossKey: false, bossDefeated: false, safeUntil: 0, eliteKills: 0,
    exchangeStock: [], coreStock: rest ? coreStock(state) : [], coreRefreshes: 0, goldShop: rest ? createGoldShop(state) : null, purchases: { chest: 0, shop: 0 },
    floorGold: 0, rewardRemainder: { gold: 0, xp: 0 },
    relay: null, relaySettledAt: null, phase: rest ? 'rest' : 'explore', floorTime: 0, objects: [], terrain: [], gate: null, enemies: [], hostile: [],
    environment: [], encounterHazards: [], bullets: [], rings: [], waves: [], summons: [], overdrive: 0, echoes: [], trap: null, boss: null,
    stationary: { ...center, time: 0 }, lightning: null,
    eliteIn: campaign.eliteEvery, ringIn: campaign.ringEvery, spawnIn: enemies.firstSpawn,
    notice: '', noticeTime: 0, volleyReady: false
  });
  Object.assign(state.player, center, { invulnerable: 0, shield: 0, batteryCharge: 0, slowIn: 0, slowAmount: 0 });
  for (const weapon of Object.values(state.weapons)) {
    weapon.burstIn = 0;
    weapon.pending = weapon.readyIn = 0;
  }
  const { x, y } = center;
  if (rest) {
    ensureGoldShop(state);
    ensureRestScrapper(state);
    stockExchange(state, x, y);
    state.objects.push({ kind: 'cores', x, y: y - 105 },
      { kind: 'heal', x: x - 260, y: y + 20, price: state.healPrice ?? campaign.healPrice },
      { kind: 'exit', x: x + 260, y: y + 20 }, { kind: 'relic', key: drawRelic(state, undefined, { source: 'rest' }), x: x - 130, y: y + 38 });
    if (!campaign.relicBuild) state.objects.push({ kind: 'forge', x: x + 230, y });
    return;
  }
  if (state.floor === 6) populateZeroSector(state);
  else {
    populateMap(state, center);
    state.terrain = createTerrain(state.objects, center);
  }
  explore(state);
  markAmbushChests(state);
  state.environment = createEnvironment(state);
  if (state.zeroSector) state.terrain = state.terrain.filter(rock =>
    state.environment.every(zone => distance(rock, zone) > rock.r + zone.radius + 40));
}

// 从现有箱子中无放回抽取，陷阱标记随地图对象一起存档。
export function markAmbushChests(state) {
  const chests = state.objects.filter(obj => obj.kind === 'chest');
  for (let i=0; i<3 && chests.length; i++) {
    const [chest] = chests.splice(Math.floor(Math.random()*chests.length),1);
    chest.ambush = true;
  }
}

// 玩家决定挑战时机，召唤点在清场后变成营地入口。
export function bossKillsNeeded(state) {
  return campaign.bossUnlockKills[state.floor - 1];
}

export function canSummonBoss(state) {
  if (hasZeroSector(state)) return poweredStations(state) === 3;
  return state.hasBossKey && state.floorKills >= bossKillsNeeded(state);
}

export function bossGuideTarget(state) {
  if (state.relay && state.relay.time < state.relay.needed) return state.relay;
  if (state.phase !== 'explore') return;
  if (hasZeroSector(state)) return zeroGuideTarget(state);
  if (state.hasBossKey) return state.objects.find(obj => obj.kind === 'gate');
  if (state.floorTime >= campaign.keyHintAfter) return state.objects.find(obj => obj.kind === 'bossKey');
}

export function summonBoss(state) {
  if (state.phase !== 'explore') return;
  if (!canSummonBoss(state)) return;
  const gate = state.objects.find(obj => obj.kind === 'gate');
  if (!gate) return;
  state.objects.splice(state.objects.indexOf(gate), 1);
  const player = state.player;
  const hp = Math.round(campaign.bossHealth[state.floor - 1] * state.difficulty.health * bossHealthRate(state.danger));
  state.phase = 'boss';
  state.gate = gate;
  if (campaign.relicBuild && !hasZeroSector(state)) {
    state.relay = { x: gate.x, y: gate.y, radius: campaign.relayRadius, time: 0,
      needed: campaign.relaySeconds[state.floor - 1] };
  }
  state.lightning = state.trap = null;
  state.boss = {
    kind: 'boss', x: player.x + (player.x > center.x ? -275 : 275), y: player.y,
    r: 30, speed: campaign.bossSpeed[state.floor - 1], hp, maxHp: hp,
    attack: campaign.bossAttack[state.floor - 1], armor: enemyArmor('boss', state.floor, state.danger),
    age: 0, phase: 1, fireIn: 1.2, slowIn: 0, hitIn: 0, skillIn: 2, sequence: 0, hazards: []
  };
  if (hasZeroSector(state)) {
    state.boss.zeroCore = true;
    Object.assign(state.boss, zeroRules.center);
    Object.assign(player, { x: gate.x, y: gate.y + 180, invulnerable: 0.5 });
    // 清除探索残留攻击和敌人，中央战只使用首领自身的预警。
    state.enemies = [];
    state.hostile = [];
    state.encounterHazards = [];
    state.bullets = [];
    for (const zone of state.environment) zone.warningAt = null;
  }
  resolveCover(state.terrain, state.boss);
  state.enemies.push(state.boss);
  state.notice = campaign.bosses[state.floor - 1] + ' 来袭';
  state.noticeTime = 2;
}

export function clearFloor(state) {
  if (state.phase !== 'boss') return;
  const bossGold = Math.max(30, supplyBudget(state) - state.floorGold);
  state.gold += bossGold;
  state.floorGold += bossGold;
  const bossCores = rollCoreReward(state,'boss');
  state.cores += bossCores;
  resetAim(state);
  // 清理战场，保留地面物资，安全期结束后再开始生成敌人。
  Object.assign(state, {
    phase: 'cleared', bossDefeated: true, encounterHazards: [], relay: null, lightning: null, boss: null, trap: null, hostile: [], bullets: [], spawnIn: campaign.aftermath.spawnInterval,
    enemies: state.enemies.filter(e => e.role === 'mimic' && e.hp > 0), safeUntil: state.elapsed + campaign.aftermath.safeSeconds, relaySettledAt: state.elapsed,
    rings: [], waves: [], summons: [], overdrive: 0, echoes: [], incoming: 0, notice: `首领已击败 · +${bossGold} 金币 · +${bossCores} 星核`, noticeTime: 3
  });
  state.player.invulnerable = 0;
  // 信标周围已预留地形净空，让掉落物和营地入口可以分别互动。
  const key = drawSpecial('scarlet');
  state.objects.push({ kind: 'relic', key, source: '首领掉落', x: state.gate.x + 78, y: state.gate.y });
  state.objects.push({ ...state.gate, kind: 'camp' });
  state.notice += ' · 信标右侧掉落' + relics[key].name;
}

export function dropLoot(state, enemy) {
  if (enemy.kind === 'boss') return; // 首领奖励由清场逻辑统一结算。
  const elite = enemy.kind === 'elite';
  const aftermath = state.phase === 'cleared';
  const rate = aftermath ? campaign.aftermath.goldRate : earlyMob(state, enemy) ? earlySkirmish.goldRate : campaign.market.goldRate;
  creditReward(state, 'gold', (elite ? 12 : 1) * rate);
  if (elite && !aftermath) {
    state.eliteKills++;
    const cores = rollCoreReward(state,'elite');
    if (cores) {
      state.cores += cores;
      state.notice = `精英击败 · +${cores} 星核`;
      state.noticeTime = 1.4;
    }
  }
  const decay = aftermath ? campaign.aftermath.lootRate : 1;
  // 保留原普通怪遗物净概率。两种奖励同时掉落时错开位置。
  const chance = elite ? eliteRelicChance(state.danger) : lootRules.ordinaryChance * lootRules.ordinaryRelicShare;
  // 宝箱精英独立判定传说，清场后的普通掉落衰减不影响这次判定。
  const mimic = enemy.role === 'mimic';
  const roll = Math.random();
  const goldDrop = mimic && roll < lootRules.mimic.guaranteedGoldChance;
  const relic = mimic ? enemy.guaranteedRelic || roll < lootRules.mimic.chance : roll < chance * decay;
  const x = clamp(enemy.x, 20, world.width - 20);
  const y = clamp(enemy.y, 20, world.height - 20);
  if (relic) state.objects.push({ kind: 'relic', x, y,
    key: drawRelic(state, goldDrop ? availableRelics(state).filter(key => relics[key].tier === 'legendary') : undefined, { source: elite ? 'elite' : 'enemy' }) });
  const potionRate = Math.min(0.15, talents.potionDrop.base + (state.effects.potionDrop ?? 0));
  if (!elite && Math.random() < potionRate * decay) {
    const offset = x > world.width / 2 ? -34 : 34;
    state.objects.push({ kind: 'potion', x: relic ? x + offset : x, y });
  }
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

export function objectName(state, obj) {
  switch (obj.kind) {
    case 'goldShop': return '金币商店';
    case 'cores': return '星核商店';
    case 'scrapper': return '分解机';
    case 'printer': return '打印 · ' + relics[obj.key].name;
    case 'camp': return '进入休息区';
    case 'chest': return '遗物宝箱';
    case 'forge': return '战斗工坊';
    case 'powerStation': return obj.name;
    case 'gate': return hasZeroSector(state) ? '启动零域核心' : '召唤首领';
    case 'bossKey': return '信标钥匙';
    case 'exit': return state.floor === campaign.floors.length ? '进入下一周目' : '前往下一层';
    case 'heal': return '治疗站';
    case 'potion': return '回血药';
    case 'shardShop': return '碎片商店';
    default: return relics[obj.key].name;
  }
}

export function interactionHint(state, obj) {
  if (!obj) return '';
  const name = objectName(state, obj);
  if (obj.kind === 'powerStation') {
    const count = state.enemies.filter(e => e.stationId === obj.id && e.hp > 0).length;
    return obj.status === 'complete' ? obj.name + ' · 已供能'
      : obj.status === 'active' ? '清除守卫 · 剩余 ' + count + ' · 可离开作战'
        : '空格 · 启动' + obj.name + ' · 击败守卫恢复供能';
  }
  if (obj.kind === 'gate') {
    if (hasZeroSector(state)) return canSummonBoss(state) ? '空格 · 启动最终战 · 中央场地封锁'
      : '核心封锁 · 恢复三座供能站 ' + poweredStations(state) + ' / 3';
    const needed = bossKillsNeeded(state);
    if (!canSummonBoss(state)) return `${state.hasBossKey ? "已持有钥匙" : "需要信标钥匙"} · 击杀 ${Math.min(100, Math.floor(state.floorKills * 100 / needed))}%`;
    return '空格 · 启动信标。留在圈内充能并击败首领';
  }
  if (obj.kind === 'cores') return `空格 · 星核商店 · 特殊碎片 ${state.specialShards} · 可先查看深渊商品`;
  if (obj.kind === 'goldShop') return `空格 · 金币商店 · 各槽剩余 ${state.goldShop.stock.map(item => item.remaining).join(' / ')} 次 · ${coreRefreshCost(state,state.goldShop?.refreshes ?? 0)} 星核刷新`;
  if (obj.kind === 'scrapper') return state.relicCount ? '空格 · 分解机 · 按品质收取金币' : '分解机 · 暂无遗物';
  if (obj.kind === 'printer') {
    const { tier } = relics[obj.key];
    const count = state.shards[tier];
    const action = count ? `空格 · 消耗 1 枚同品质碎片（持有 ${count}）`
      : printerInputs(state, obj).length ? '空格 · 查看可随机置换的同品质遗物' : '缺少同品质碎片或其他同品质遗物';
    return `${rarities[tier].name} · ${name} · ${itemHints[obj.key]}\n${action}`;
  }
  if (obj.kind === 'exit') return `空格 · ${name} · 每 ${campaign.goldPerXp} 金换 1 经验 · ${state.gold} 金 → ${Math.floor(state.gold / campaign.goldPerXp)} 经验`;
  if (obj.kind === 'shop') {
    const { tier } = relics[obj.key];
    const gold = state.gold < obj.price ? '金币不足' : `空格购买 ${obj.price} 金`;
    return `${rarities[tier].name} · ${name} · ${itemHints[obj.key]}\n三选一 · ${gold}`;
  }
  if (obj.kind === 'shardShop') return '空格 · 碎片商店 · 查看升阶商品';
  if (obj.price && state.gold < obj.price) return `${name} · 还差 ${obj.price - state.gold} 金币`;
  if (obj.kind === 'chest') return `空格开箱 · ${obj.price} 金币 · 获得一件随机遗物`;
  if (obj.kind === 'camp') return '空格进入休息区 · 离开后无法返回本层';
  if (obj.kind === 'heal' || obj.kind === 'potion') {
    if (state.player.hp >= state.player.maxHp) return '生命已满';
    return `空格 · 回复生命${obj.price ? ' / ' + obj.price + ' 金币' : ''}`;
  }
  if (obj.kind === 'relic') {
    return `空格拾取 · ${rarities[relics[obj.key].tier].name} · ${name} · ${itemHints[obj.key]}`;
  }
  return `空格 · ${name}`;
}


// 使用与实际互动相同的最近物体，避免提示和按键选中不同的道具。
export function groundItemInfo(state, obj) {
  if (obj?.kind === 'relic') {
    const { tier, name } = relics[obj.key];
    return {
      title: `${rarities[tier].name} · ${name}`, color: rarities[tier].color,
      detail: itemHints[obj.key], action: '空格拾取'
    };
  }
  if (obj?.kind === 'potion') {
    return {
      title: '回血药', color: '#82dfa6', detail: '回复生命',
      action: state.player.hp >= state.player.maxHp ? '生命已满' : '空格拾取'
    };
  }
  return null;
}

export function interact(state, { nextDifficulty } = {}) {
  const obj = nearestObject(state);
  if (!obj) return;
  if (obj.kind === 'powerStation') { startPowerStation(state, obj); return; }
  if (obj.kind === 'scrapper') return state.relicCount ? obj : undefined;
  if (obj.kind === 'goldShop') return 'goldShop';
  if (obj.kind === 'printer') {
    if (state.shards[relics[obj.key].tier]) {
      printItem(state, obj);
      return;
    }
    return printerInputs(state, obj).length ? obj : undefined;
  }
  if (obj.kind === 'shardShop' && state.phase === 'rest') return 'shardShop';
  if (state.gold < (obj.price ?? 0)) return;
  const player = state.player;
  let message = objectName(state, obj);
  switch (obj.kind) {
    case 'camp':
      enterFloor(state, true);
      return;
    case 'chest':
      changeRelic(state, obj.key, 1, '宝箱');
      message = '';
      if (obj.ambush) {
        // 一组随机指定一只保底，其余独立判定。随敌人存档，读档不重抽。
        const guaranteed = Math.floor(Math.random()*4);
        for (let i=0; i<4; i++) {
          const angle = Math.PI/4 + i*Math.PI/2;
          const enemy = makeEnemy(state, {
            x: clamp(obj.x+Math.cos(angle)*190,26,world.width-26),
            y: clamp(obj.y+Math.sin(angle)*190,26,world.height-26)
          },'elite');
          enemy.role = 'mimic';
          enemy.guaranteedRelic = i === guaranteed;
          enemy.hp = enemy.maxHp = Math.ceil(enemy.hp*1.6);
          enemy.fireIn = 0.7 + i*0.55;
          state.enemies.push(enemy);
        }
        message = '陷阱箱！躲开冲锋和减速弹';
      }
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
      const gained = convertGold(state);
      enterFloor(state);
      state.notice = `本层结余已转化为 ${gained} 经验`;
      state.noticeTime = 2;
      return;
    case 'cores': return 'cores';
    case 'gate': return summonBoss(state);
    case 'bossKey':
      state.hasBossKey = true;
      message = '已取得信标钥匙 · 跟随箭头前往信标';
      break;
    case 'heal':
    case 'potion':
      if (player.hp >= player.maxHp) return;
      restoreHealth(state, campaign.healAmount);
      message = '已回复生命';
      break;
    default:
      changeRelic(state, obj.key, 1, obj.source ?? (obj.kind === 'shop' ? '地图商店' : '地面拾取'));
      message = '';
  }
  state.gold -= obj.price ?? 0;
  // 按当前报价结算后再更新下次价格，整局共享，地面血药不参与。
  if (obj.kind === 'heal') {
    state.healPrice = obj.price * 2;
    obj.price = state.healPrice;
  }
  if (obj.group) state.objects = state.objects.filter(item => item.group !== obj.group);
  else if (obj.kind !== 'heal') state.objects.splice(state.objects.indexOf(obj), 1);
  if (obj.kind === 'chest' || obj.kind === 'shop') raiseMapPrices(state, obj.kind);
  if (message) {
    state.notice = message;
    state.noticeTime = 1.4;
  }
}
