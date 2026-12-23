import { bossHealthRate, dangerArmor } from './danger.js';
import { populateMap } from './map.js';
import { printerInputs, printItem } from './machines.js';
import { resetAim } from './aim.js';
import { stockExchange, autoExchange } from './exchange.js';
import { changeRelic, coreStock, drawRelic, convertGold, remainingStock, creditReward, supplyBudget, raiseMapPrices } from './economy.js';
import { createTerrain, resolveCover } from './terrain.js';
import { campaign, world, earlyMob, earlySkirmish, enemies } from './data/balance.js';
import { rarities, relics } from './data/progression.js';
import { clamp, distance } from './math.js';
import { createShooter } from './shooter.js';
import { healingMultiplier, restoreHealth } from './stats.js';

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
  state.shooter = state.characterId === 'scout' ? createShooter() : null;
  Object.assign(state, {
    danger: state.danger ?? 0, localDanger: 0, dangerTime: 0, floorKills: 0, hasBossKey: false, bossDefeated: false, safeUntil: 0, eliteKills: 0,
    coreStock: rest ? coreStock(state) : [], refreshCost: 1, purchases: { chest: 0, shop: 0 },
    floorGold: 0, rewardRemainder: { gold: 0, xp: 0 },
    relay: null, relaySettledAt: null, phase: rest ? 'rest' : 'explore', floorTime: 0, objects: [], terrain: [], gate: null, enemies: [], hostile: [],
    bullets: [], rings: [], waves: [], summons: [], overdrive: 0, echoes: [], trap: null, boss: null,
    stationary: { ...center, time: 0 }, lightning: null,
    eliteIn: campaign.eliteEvery, ringIn: campaign.ringEvery, spawnIn: enemies.firstSpawn,
    notice: '', noticeTime: 0, volleyReady: false
  });
  Object.assign(state.player, center, { invulnerable: 0, shield: 0, slowIn: 0, slowAmount: 0 });
  for (const weapon of Object.values(state.weapons)) {
    weapon.burstIn = 0;
    weapon.pending = weapon.readyIn = 0;
  }
  const { x, y } = center;
  if (rest) {
    stockExchange(state, x, y);
    state.objects.push({ kind: 'cores', x, y: y - 105 },
      { kind: 'heal', x: x - 245, y: y + 120, price: campaign.healPrice },
      { kind: 'exit', x: x + 245, y: y + 120 }, { kind: 'relic', key: drawRelic(state), x: x - 130, y: y + 38 });
    if (!campaign.relicBuild) state.objects.push({ kind: 'forge', x: x + 230, y });
    return;
  }
  populateMap(state, center);
  state.terrain = createTerrain(state.objects, center);
}

// 玩家决定挑战时机，召唤点在清场后变成营地入口。
export function bossKillsNeeded(state) {
  return campaign.bossUnlockKills[state.floor - 1];
}

export function canSummonBoss(state) {
  return state.hasBossKey && state.floorKills >= bossKillsNeeded(state);
}

export function bossGuideTarget(state) {
  if (state.relay && state.relay.time < state.relay.needed) return state.relay;
  if (state.phase !== 'explore') return;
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
  if (campaign.relicBuild) {
    state.relay = { x: gate.x, y: gate.y, radius: campaign.relayRadius, time: 0,
      needed: campaign.relaySeconds[state.floor - 1] };
  }
  state.lightning = state.trap = null;
  state.boss = {
    kind: 'boss', x: player.x + (player.x > center.x ? -275 : 275), y: player.y,
    r: 30, speed: campaign.bossSpeed[state.floor - 1], hp, maxHp: hp,
    attack: campaign.bossAttack[state.floor - 1], armor: campaign.bossArmor[state.floor - 1] + dangerArmor(state.danger) / 2,
    age: 0, phase: 1, fireIn: 1.2, slowIn: 0, hitIn: 0, skillIn: 2, sequence: 0, hazards: []
  };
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
  state.cores += campaign.cores.boss;
  resetAim(state);
  // 清理战场，保留地面物资，安全期结束后再开始生成敌人。
  Object.assign(state, {
    phase: 'cleared', relay: null, lightning: null, boss: null, trap: null, hostile: [], bullets: [], spawnIn: campaign.aftermath.spawnInterval,
    enemies: [], safeUntil: state.elapsed + campaign.aftermath.safeSeconds, relaySettledAt: state.elapsed,
    rings: [], waves: [], summons: [], overdrive: 0, echoes: [], incoming: 0, notice: `首领已击败 · +${bossGold} 金币 · +${campaign.cores.boss} 星核`, noticeTime: 3
  });
  state.player.invulnerable = 0;
  state.objects.push({ ...state.gate, kind: 'camp' });
}

export function dropLoot(state, enemy) {
  if (enemy.kind === 'boss') return; // 首领奖励由清场逻辑统一结算。
  const elite = enemy.kind === 'elite';
  const aftermath = state.phase === 'cleared';
  const rate = aftermath ? campaign.aftermath.goldRate : earlyMob(state, enemy) ? earlySkirmish.goldRate : campaign.market.goldRate;
  creditReward(state, 'gold', (elite ? 12 : 1) * rate);
  if (elite && !aftermath) {
    state.eliteKills++;
    // 限制每层精英星核总量，避免高危险等级的增援成为拖延首领的最优解。
    if (state.eliteKills <= campaign.cores.eliteLimit) {
      state.cores += campaign.cores.elite;
      state.notice = `精英击败 · +${campaign.cores.elite} 星核 · 本层 ${state.eliteKills}/${campaign.cores.eliteLimit}`;
      state.noticeTime = 1.4;
    }
  }
  const lootChance = (elite ? 1 : 0.036) * (aftermath ? campaign.aftermath.lootRate : 1);
  if (lootChance < 1 && Math.random() >= lootChance) return;
  const kind = elite || Math.random() < 0.35 ? 'relic' : 'potion';
  state.objects.push({ kind, key: drawRelic(state, undefined, { enemyDrop: kind === 'relic' }),
    x: clamp(enemy.x, 20, world.width - 20), y: clamp(enemy.y, 20, world.height - 20) });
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
    case 'cores': return '星核商店';
    case 'scrapper': return '回收机';
    case 'printer': return '打印 · ' + relics[obj.key].name;
    case 'camp': return '进入休息区';
    case 'chest': return '遗物宝箱';
    case 'forge': return '战斗工坊';
    case 'gate': return '召唤首领';
    case 'bossKey': return '信标钥匙';
    case 'exit': return state.floor === campaign.floors.length ? '进入下一周目' : '前往下一层';
    case 'heal': return '治疗站';
    case 'potion': return '回血药';
    default: return relics[obj.key].name;
  }
}

export function interactionHint(state, obj) {
  if (!obj) return '';
  const name = objectName(state, obj);
  if (obj.kind === 'gate') {
    const needed = bossKillsNeeded(state);
    if (!canSummonBoss(state)) return `${state.hasBossKey ? "已持有钥匙" : "需要信标钥匙"} · 击杀 ${Math.min(state.floorKills, needed)} / ${needed}`;
    return '空格 · 启动信标。留在圈内充能并击败首领';
  }
  if (obj.kind === 'cores') return `空格 · 星核商店 · 持有 ${state.cores} 枚 · 结算时余额等额转为成长点`;
  if (obj.kind === 'scrapper') return state.relicCount ? '空格 · 选择遗物免费分解为同品质碎片' : '回收机 · 暂无遗物';
  if (obj.kind === 'printer') {
    const { tier, detail } = relics[obj.key];
    const count = state.shards[tier];
    const action = count ? `空格 · 消耗 1 枚同品质碎片（持有 ${count}）`
      : printerInputs(state, obj).length ? '空格 · 查看可随机置换的同品质遗物' : '缺少同品质碎片或其他同品质遗物';
    return `${rarities[tier].name} · ${name} · ${detail}\n${action}`;
  }
  if (obj.kind === 'exit') return `空格 · ${name} · 每 ${campaign.goldPerXp} 金换 1 经验 · ${state.gold} 金 → ${Math.floor(state.gold / campaign.goldPerXp)} 经验`;
  if (obj.kind === 'shop') {
    const { tier, detail } = relics[obj.key];
    const gold = state.gold < obj.price ? '金币不足' : `空格购买 ${obj.price} 金`;
    return `${rarities[tier].name} · ${name} · ${detail}\n三选一 · ${gold}`;
  }
  if (obj.kind === 'exchange') {
    const item = relics[obj.key];
    if (!remainingStock(obj)) return name + ' · 已售罄';
    return `${name} · ${item.detail}\n空格兑换 · 消耗 ${campaign.upgradeCost[obj.lower]} 份${rarities[obj.lower].name}材料，碎片优先、不足随机消耗遗物 · 剩余 ${remainingStock(obj)} 次`;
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
  return Number((campaign.healAmount * healingMultiplier(state)).toFixed(2));
}

// 使用与实际互动相同的最近物体，避免提示和按键选中不同的道具。
export function groundItemInfo(state, obj) {
  if (obj?.kind === 'relic') {
    const { tier, name, detail } = relics[obj.key];
    return {
      title: `${rarities[tier].name} · ${name}`, color: rarities[tier].color,
      detail: detail.split('。')[0], action: '空格拾取'
    };
  }
  if (obj?.kind === 'potion') {
    return {
      title: '回血药', color: '#82dfa6', detail: `回复 ${healAmount(state)} 点生命`,
      action: state.player.hp >= state.player.maxHp ? '生命已满' : '空格拾取'
    };
  }
  return null;
}

export function interact(state, { nextDifficulty } = {}) {
  const obj = nearestObject(state);
  if (!obj) return;
  if (obj.kind === 'scrapper') return state.relicCount ? obj : undefined;
  if (obj.kind === 'printer') {
    if (state.shards[relics[obj.key].tier]) {
      printItem(state, obj);
      return;
    }
    return printerInputs(state, obj).length ? obj : undefined;
  }
  if (obj.kind === 'exchange') {
    if (remainingStock(obj)) autoExchange(state, obj);
    return;
  }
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
      break;
    default:
      changeRelic(state, obj.key, 1, obj.kind === 'shop' ? '地图商店' : '地面拾取');
      message = '';
  }
  state.gold -= obj.price ?? 0;
  if (obj.group) state.objects = state.objects.filter(item => item.group !== obj.group);
  else if (obj.kind !== 'heal') state.objects.splice(state.objects.indexOf(obj), 1);
  if (obj.kind === 'chest' || obj.kind === 'shop') raiseMapPrices(state, obj.kind);
  if (message) {
    state.notice = message;
    state.noticeTime = 1.4;
  }
}
