import { coreRefreshCost } from './starEconomy.js';
import { specialPool } from '../items/specialItems.js';
import { campaign, world } from '../core/balance.js';
import { itemRarities, rarities, specialRarities, relics } from '../items/definitions.js';
import { availableRelics, changeRelic, remainingStock } from './economy.js';

const targets = ['rare','epic','legendary','scarlet'];
const lowers = ['common','rare','epic','legendary'];


function choices(state,tier,previous) {
  const pool = tier === 'scarlet' ? specialPool(tier) : availableRelics(state);
  return pool.filter(key => relics[key].tier === tier && key !== previous);
}

function exchangeProduct(state,tier,previous) {
  const pool = choices(state,tier,previous);
  return pool.length ? pool[Math.floor(Math.random()*pool.length)] : null;
}

// 商品只存在于库存，地图仅有一个可互动的商店。
function newSlot(state,tier,index) {
  return {kind:'exchange',tier,lower:lowers[index],key:exchangeProduct(state,tier),bought:0};
}

export function stockExchange(state, x, y) {
  state.exchangeRefreshes = 0;
  state.exchangeStock = targets.map((tier,i)=>newSlot(state,tier,i));
  state.objects.push({kind:'shardShop',x,y:y+110});
}

export function ensureExchange(state) {
  if (state.phase !== 'rest') return false;
  const legacy = state.objects.filter(o=>o.kind==='exchange');
  let changed = legacy.length>0 || !state.exchangeStock;
  if (legacy.length) state.objects = state.objects.filter(o=>o.kind!=='exchange');
  const previous = [...(state.exchangeStock ?? []), ...legacy];
  state.exchangeStock = targets.map((tier,i)=>{
    const slot = previous.find(o=>o.lower===lowers[i]);
    if (!slot) {
      changed = true;
      return newSlot(state,tier,i);
    }
    delete slot.x;
    delete slot.y;
    if (!slot.key || relics[slot.key]?.tier !== tier) {
      slot.key = exchangeProduct(state,tier);
      changed = true;
    }
    if (slot.tier !== tier) {
      slot.tier = tier;
      changed = true;
    }
    slot.bought ??= 0;
    return slot;
  });
  state.exchangeRefreshes ??= 0;
  if (!state.objects.some(o=>o.kind==='shardShop')) {
    state.objects.push({kind:'shardShop',x:world.width/2,y:world.height/2+110});
    changed = true;
  }
  for (const item of state.objects) {
    if (!['heal', 'exit'].includes(item.kind)) continue;
    const x = world.width / 2 + (item.kind === 'heal' ? -260 : 260);
    const y = world.height / 2 + 20;
    if (item.x !== x || item.y !== y) {
      item.x = x;
      item.y = y;
      changed = true;
    }
  }
  return changed;
}

// 交易前核对全部材料，保证不足时不部分扣除，也不会绕过碎片优先规则。
export function exchange(state, item, materials, shards) {
  if (state.phase !== 'rest' || item.kind !== 'exchange' || !item.key || !relics[item.key] || !state.exchangeStock?.includes(item) || remainingStock(item) <= 0) return false;
  const index = lowers.indexOf(item.lower);
  if (index < 0 || targets[index] !== relics[item.key].tier) return false;
  if (shards !== Math.min(campaign.upgradeCost[item.lower],state.shards[item.lower])) return false;
  if (!Number.isInteger(shards) || shards < 0 || shards > state.shards[item.lower]) return false;
  let total = shards;
  for (const [key, count] of materials) {
    if (relics[key]?.tier !== item.lower || !Number.isInteger(count) || count <= 0 || count > (state.relics.get(key) ?? 0)) return false;
    total += count;
  }
  if (total !== campaign.upgradeCost[item.lower]) return false;
  for (const [key, count] of materials) changeRelic(state, key, -count);
  state.shards[item.lower] -= shards;
  changeRelic(state, item.key, 1, '升阶兑换');
  item.bought++;
  return true;
}

// 从实际库存生成付款方案，碎片优先，遗物按件数无放回随机抽取。
export function exchangePayment(state, item) {
  if (!item.key || !relics[item.key] || remainingStock(item)<=0) return null;
  const cost = campaign.upgradeCost[item.lower];
  const shards = Math.min(cost, state.shards[item.lower]);
  const pool = [...state.relics].filter(([key]) => relics[key].tier === item.lower);
  if (pool.reduce((n, [, count]) => n + count, shards) < cost) return null;
  const materials = new Map();
  for (let n = shards; n < cost; n++) {
    let roll = Math.random() * pool.reduce((sum, [, count]) => sum + count, 0);
    const entry = pool.find(([, count]) => (roll -= count) < 0);
    materials.set(entry[0], (materials.get(entry[0]) ?? 0) + 1);
    entry[1]--;
  }
  return { materials, shards };
}

export function autoExchange(state, item) {
  if (!item.key) {
    state.notice = (specialRarities[item.tier]?.name ?? rarities[item.tier]?.name ?? '') + '商品尚未开放';
    state.noticeTime = 3;
    return false;
  }
  const payment = exchangePayment(state, item);
  if (!payment) {
    state.notice = '材料不足 · 需要 ' + campaign.upgradeCost[item.lower] + ' 份' + rarities[item.lower].name + '碎片或遗物';
    state.noticeTime = 3;
    return false;
  }
  if (!exchange(state, item, payment.materials, payment.shards)) return false;
  const spent = [...payment.materials].map(([key, count]) => relics[key].name + ' ×' + count);
  if (payment.shards) spent.unshift(rarities[item.lower].name + '碎片 ×' + payment.shards);
  state.notice = '消耗 ' + spent.join('、') + '\n获得 ' + relics[item.key].name;
  state.noticeTime = 5;
  return true;
}

function refreshable(state) {
  return state.exchangeStock.filter(o => remainingStock(o) > 0
    && choices(state,o.tier,o.key).length);
}

export function refreshExchange(state) {
  if (state.phase !== 'rest') return false;
  const cost = coreRefreshCost(state,state.exchangeRefreshes ?? 0);
  if (state.cores < cost) return false;
  const slots = refreshable(state);
  if (!slots.length) return false;
  for (const slot of slots) slot.key = exchangeProduct(state,slot.tier,slot.key);
  state.cores -= cost;
  state.exchangeRefreshes = (state.exchangeRefreshes ?? 0)+1;
  return true;
}

export function showExchange(state,panel,resume,selected) {
  const products = targets.map(tier => {
    const slot = state.exchangeStock.find(o=>o.tier===tier);
    const key = slot.key;
    const cost = campaign.upgradeCost[slot.lower];
    const shards = Math.min(cost,state.shards[slot.lower]);
    const need = cost-shards;
    const owned = [...state.relics].reduce((n,[id,count]) => relics[id].tier===slot.lower ? n+count : n,0);
    const left = remainingStock(slot);
    const payment = rarities[slot.lower].name + '碎片 ×' + shards
      + (need ? '\n随机' + rarities[slot.lower].name + '遗物 ×' + need : '');
    return {
      icon:key, label:relics[key]?.name ?? '暂无商品', tier:itemRarities[tier], preferred:selected===slot,
      detail:relics[key]?.detail, quota:'可购 ' + left + ' / ' + campaign.shardShop.purchasesPerSlot,
      price:!left ? '次数耗尽' : need>owned ? '缺 ' + (need-owned) + ' 份' + rarities[slot.lower].name + '材料' : payment,
      disabled:!key || !left || need>owned,
      select:()=>{
        if (slot.key !== key || !autoExchange(state,slot)) return;
        // 消耗清单已在商店内展示，离开时不重播旧的地面通知。
        state.noticeTime = 0;
        showExchange(state,panel,resume,slot);
      }
    };
  });
  const cost=coreRefreshCost(state,state.exchangeRefreshes ?? 0);
  panel('exchange','碎片商店','碎片优先 · 不足随机消耗低一档遗物',[
    ...products,
    {label:'刷新商品',detail:cost+' 星核 · 保留次数',disabled:state.cores<cost || !refreshable(state).length,
      select:()=>{ if(refreshExchange(state)) showExchange(state,panel,resume); }},
    {label:'离开',select:resume}
  ]);
}
