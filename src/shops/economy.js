import { drawSpecial } from '../items/specialItems.js';
import { healingMultiplier } from '../combat/stats.js';
import { stagePrice } from '../world/danger.js';
import { campaign } from '../core/balance.js';
import { relics } from '../items/definitions.js';
import { magazineCapacity } from '../characters/scout/rules.js';
import { qualityWeights } from '../items/loot.js';
import { coreRefreshCost } from './starEconomy.js';

const relicKeys = Object.keys(relics);

export function relicPool(characterId, held) {
  return relicKeys.filter(key => {
    const { scope, characters, retired, requires } = relics[key];
    if (retired || (requires && held && !held.has(requires))) return false;
    return scope === 'universal' || (scope === 'character' && characters.includes(characterId));
  });
}

export function availableRelics(state) {
  return relicPool(state.characterId, state.relics);
}

// 休息区和商店会暂停战斗时钟，短暂提示只使用真实时间，不写进存档。
const receipts = new WeakMap();
export function restReceipt(state) {
  const last = receipts.get(state);
  return state.phase === 'rest' && last?.until > performance.now() ? last : null;
}

export function changeRelic(state, key, amount = 1, source = '获得遗物') {
  if (amount < 0 && relics[key]?.tier === 'abyss') return false;
  const count = (state.relics.get(key) ?? 0) + amount;
  if (count < 0) return;
  if (count) state.relics.set(key, count);
  else state.relics.delete(key);
  state.relicCount += amount;
  if (key === 'grenade' && !count) state.grenadeHits = 0;
  if (key === 'heart' && (!count || count === amount)) state.killHealing = { kills: 0, readyAt: 0 };
  for (const [stat, value] of Object.entries(relics[key].effects ?? {})) {
    if (stat === 'maxHealth') {
      const player = state.player;
      const change = Math.max(1, player.maxHp + value * amount) - player.maxHp;
      player.maxHp += change;
      if (player.hp > 0) player.hp = Math.max(1, Math.min(player.maxHp, player.hp + change));
      continue;
    }
    state.effects[stat] = Math.round(((state.effects[stat] ?? 0) + value * amount) * 1e6) / 1e6;
  }
  if (key === 'extendedMag' && state.shooter) {
    state.shooter.ammo = Math.min(state.shooter.ammo, magazineCapacity(state));
  }
  if (key === 'guardBattery') {
    if (count === amount) state.shieldReadyAt = state.elapsed + relics[key].delay;
    if (amount < 0) {
      // 只撤回电池产生的剩余护盾，其他来源的护盾保留。
      const player = state.player;
      const removed = Math.min(player.batteryCharge ?? 0, -amount * relics[key].effects.batteryShield * healingMultiplier(state));
      player.shield -= removed;
      player.batteryCharge = (player.batteryCharge ?? 0) - removed;
    }
  }
  if (!count && key === 'stressBeacon') state.stressUntil = 0;
  if (!count && key === 'stimulant') state.stimulantUntil = 0;
  if (amount > 0) {
    state.relicHistory.unshift({ key, amount, source });
    state.relicHistory.length = Math.min(state.relicHistory.length, 6);
    state.relicSequence++;
    if (state.phase === 'rest') {
      const prev = restReceipt(state);
      const added = prev?.key === key && prev.source === source ? prev.added + amount : amount;
      receipts.set(state,{key,source,added,until:performance.now()+4000});
    } else state.relicToastUntil = state.elapsed + 5;
  }
}

// 先读取该来源、该层的品质表，再在对应品质内等概率选具体道具。
// 限定品质或移除已售商品时，只对剩余可用品质重新归一化。
export function drawRelic(state, pool = availableRelics(state), { source = 'chest', useLuck = true } = {}) {
  const weights = qualityWeights(source, state.floor);
  if (!pool.length) throw new Error('道具池为空 ' + source);
  const tiers = Object.entries(weights).filter(([tier]) => pool.some(key => relics[key].tier === tier));
  const weighted = tiers.map(([tier, weight]) => {
    const lucky = tier === 'epic' || tier === 'legendary';
    return [tier, weight * (lucky && useLuck ? 1 + (state.effects.luck ?? 0) : 1)];
  });
  let roll = Math.random() * weighted.reduce((sum, [, weight]) => sum + weight, 0);
  const [tier] = weighted.find(([, weight]) => (roll -= weight) < 0) ?? weighted.at(-1);
  const options = pool.filter(key => relics[key].tier === tier);
  const key = options[Math.floor(Math.random() * options.length)];
  return key;
}

// 同组共用标识，地图购买一件后仅清空这一组。
export function stockShop(state, x, y) {
  const pool = availableRelics(state);
  const group = {};
  for (const [dx, dy] of [[0, -55], [-112, 45], [112, 45]]) {
    const key = drawRelic(state, pool, { source: 'mapShop' });
    pool.splice(pool.indexOf(key), 1);
    state.objects.push({
      kind: 'shop', key, group, x: x + dx, y: y + dy,
      price: stagePrice(state, campaign.shopPrice)
    });
  }
}

export function remainingStock(item) {
  if (item.kind === 'exchange') return Math.max(0,campaign.shardShop.purchasesPerSlot - item.bought);
  return campaign.purchaseLimits[relics[item.key].tier] - item.bought;
}

// 星核商店只刷新未购买的位置，避免同一批货重复出现。
function coreProducts(state, count) {
  return Array.from({ length: count }, () => ({
    key: drawSpecial('abyss'), tier: 'abyss', cost: campaign.cores.specialCost, sold: false
  }));
}

export function coreStock(state) {
  return coreProducts(state, campaign.cores.slots);
}

export function ensureCoreShop(state) {
  state.specialShards ??= 0;
  if (state.phase !== 'rest') return false;
  if (state.marketVersion === 3) {
    // 保留已兑换格，仅填充第三阶段遗留的空商品。
    let changed = false;
    if (state.coreStock.length > campaign.cores.slots) {
      // 优先留下已兑换格，防止缩减槽位后额外恢复购买机会。
      state.coreStock = [...state.coreStock.filter(slot => slot.sold),
        ...state.coreStock.filter(slot => !slot.sold)].slice(0, campaign.cores.slots);
      changed = true;
    }
    for (const slot of state.coreStock) {
      if (!slot.sold && !slot.key) {
        slot.key = drawSpecial('abyss');
        changed = true;
      }
    }
    return changed;
  }
  const previous = state.coreStock ?? [];
  state.coreStock = coreStock(state).map((item, index) => previous[index]?.sold
    ? { ...item, sold: true, legacyKey: previous[index].key }
    : item);
  state.coreRefreshes ??= state.refreshCost ? Math.max(0, Math.round(Math.log2(state.refreshCost))) : 0;
  delete state.refreshCost;
  return true;
}

export function refreshShop(state) {
  const cost = coreRefreshCost(state,state.coreRefreshes ?? 0);
  if (state.phase !== 'rest' || state.cores < cost) return false;
  const slots = state.coreStock.filter(item => !item.sold);
  if (!slots.length) return false;
  const fresh = coreProducts(state, slots.length);
  if (!fresh.length) return false;
  state.cores -= cost;
  state.coreRefreshes = (state.coreRefreshes ?? 0) + 1;
  state.coreStock = state.coreStock.map(item => item.sold ? item : fresh.shift());
  return true;
}

export function convertGold(state) {
  const xp = Math.floor(state.gold / campaign.goldPerXp);
  state.gold = 0;
  state.xp += xp;
  return xp;
}

export function buyWithCores(state, item) {
  if (state.phase !== 'rest' || !state.coreStock.includes(item) || item.sold || !item.key
      || relics[item.key]?.tier !== 'abyss' || relics[item.key]?.universal !== true
      || (state.specialShards ?? 0) < campaign.cores.specialCost) return false;
  state.specialShards -= campaign.cores.specialCost;
  item.sold = true;
  changeRelic(state, item.key, 1, '星核商店');
  return true;
}

// 只在整局结束时兑换，跨层、跨周目均保留余额。
export function settleCores(state, progress) {
  const reward = state.cores;
  state.cores = 0;
  progress.points += reward;
  return reward;
}

export function mapPrice(state, kind, count = state.purchases[kind]) {
  const base = stagePrice(state, kind === 'chest' ? campaign.chestPrice : campaign.shopPrice);
  return base + Math.min(count * campaign.market.priceStep[kind], Math.floor(base * campaign.market.priceCap));
}

export function raiseMapPrices(state, kind) {
  state.purchases[kind]++;
  const price = mapPrice(state, kind);
  for (const item of state.objects) {
    if (item.kind === kind) item.price = price;
  }
}

// 按实际成交阶梯估算补给线，各类购买点都取至少八成。商店以整组三选一计数。
export function supplyBudget(state) {
  const { columns, rows, chests } = campaign.sectors;
  const shops = columns * rows;
  let budget = 0;
  for (const [kind, count] of [['chest', shops * chests], ['shop', shops]]) {
    const target = Math.ceil(count * campaign.market.coverage);
    for (let i = 0; i < target; i++) budget += mapPrice(state, kind, i);
  }
  return budget;
}

// 保留不足一金币或经验的零头，让低收益阶段的击杀逐步入账。
export function creditReward(state, currency, hundredths) {
  const total = state.rewardRemainder[currency] + hundredths;
  const earned = Math.floor(total / 100);
  state.rewardRemainder[currency] = total % 100;
  state[currency] += earned;
  if (currency === 'gold') state.floorGold += earned;
}
