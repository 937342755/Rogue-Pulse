import test from 'node:test';
import assert from 'node:assert/strict';
import { createRound } from '../src/combat/combat.js';
import { enterFloor, interact } from '../src/world/expedition.js';
import { createGoldShop, ensureGoldShop, buyGoldProduct, refreshGoldShop, showGoldShop } from '../src/shops/goldShop.js';
import { saveRun, loadRun } from '../src/core/runSave.js';
import { relics } from '../src/items/definitions.js';
import { campaign } from '../src/core/balance.js';

function rest() {
  const s=createRound({});
  enterFloor(s,true);
  s.gold=1000;s.cores=10;
  s.goldShop.stock.forEach(item => { item.limit=3; item.remaining=3; });
  return s;
}

test('three slots sample independently with fixed odds on every floor, even with luck', t=>{
  const s=createRound({});
  s.effects.luck=100;
  let roll=0,calls=0;
  t.mock.method(Math,'random',()=>calls++%2===0?roll:0);
  for(let floor=1;floor<=6;floor++){
    s.floor=floor;
    const count={common:0,rare:0,epic:0,legendary:0};
    for(let i=0;i<1000;i++){
      roll=(i+.5)/1000;calls=0;
      const shop=createGoldShop(s);
      assert.equal(shop.stock.length,3);
      assert.ok(shop.stock.every(item=>item.key===shop.stock[0].key)); // 没有排除重复道具或重复品质。
      count[relics[shop.stock[0].key].tier]++;
    }
    assert.deepEqual(count,{common:750,rare:210,epic:35,legendary:5});
  }
});

test('independent quality rolls allow three different quality slots in one stock',t=>{
  const s=createRound({});
  const rolls=[0,0,.8,0,.999,0,0,.5,.999];
  t.mock.method(Math,'random',()=>rolls.shift());
  assert.deepEqual(createGoldShop(s).stock.map(i=>relics[i.key].tier),['common','rare','legendary']);
});

test('purchases use gold once and only consume the chosen slot quota',()=>{
  const s=rest();
  const [first,second,third]=s.goldShop.stock;
  const cores=s.cores,gold=s.gold;
  assert.ok(buyGoldProduct(s,first));
  assert.equal(s.gold,gold-first.price);
  assert.equal(s.cores,cores);
  assert.deepEqual(s.goldShop.stock.map(i=>i.remaining),[2,3,3]);
  assert.equal(s.relicCount,1);
  assert.equal(first.sold,false);
  assert.equal(second.sold,false);
  assert.ok(buyGoldProduct(s,first));
  assert.ok(buyGoldProduct(s,second));
  assert.ok(buyGoldProduct(s,third));
  assert.deepEqual(s.goldShop.stock.map(i=>i.remaining),[1,2,2]);
  assert.equal(s.relicCount,4);
  assert.ok(refreshGoldShop(s));
  assert.equal(s.cores,cores-1);
});

test('refresh changes available products without resetting quota or spending gold',()=>{
  const s=rest();
  const first=s.goldShop.stock[0],stale=s.goldShop.stock[1];
  buyGoldProduct(s,first);
  const gold=s.gold;
  for(let i=0;i<3;i++){
    assert.ok(refreshGoldShop(s));
    assert.notEqual(s.goldShop.stock[0],first);
    assert.equal(first.sold,false);
    assert.equal(s.goldShop.stock[0].sold,false);
    assert.deepEqual(s.goldShop.stock.map(i=>i.remaining),[2,3,3]);
    assert.equal(s.gold,gold);
  }
  assert.equal(s.cores,6);
  assert.equal(buyGoldProduct(s,stale),false);
});

test('insufficient currencies, non-rest phases and foreign item references leave state untouched',()=>{
  const s=rest();
  s.gold=0;s.cores=0;
  const before=JSON.stringify(s.goldShop);
  assert.equal(buyGoldProduct(s,s.goldShop.stock[0]),false);
  assert.equal(refreshGoldShop(s),false);
  assert.equal(JSON.stringify(s.goldShop),before);
  s.gold=1000;s.cores=10;s.phase='explore';
  assert.equal(buyGoldProduct(s,s.goldShop.stock[0]),false);
  assert.equal(refreshGoldShop(s),false);
  s.phase='rest';
  assert.equal(buyGoldProduct(s,{...s.goldShop.stock[0]}),false);
  assert.equal(s.gold,1000);
  assert.equal(s.cores,10);
});

test('open, leave and re-open preserve stock and budget, a new floor receives a fresh shop',()=>{
  const s=rest();
  buyGoldProduct(s,s.goldShop.stock[0]);
  let options,left=false;
  const panel=(_mode,_title,_info,opts)=>{options=opts;};
  const shop=s.goldShop;
  showGoldShop(s,panel,()=>{left=true;});
  options.at(-1).select();
  assert.ok(left);
  showGoldShop(s,panel,()=>{});
  assert.equal(s.goldShop,shop);
  assert.equal(shop.stock[0].remaining,2);
  assert.equal(options[0].disabled,false);
  const obj=s.objects.find(o=>o.kind==='goldShop');
  Object.assign(s.player,{x:obj.x,y:obj.y});
  assert.equal(interact(s),'goldShop');
  assert.equal(shop.stock[0].remaining,2);
  s.floor++;
  enterFloor(s);
  assert.equal(s.goldShop,null);
  assert.ok(!s.objects.some(o=>o.kind==='goldShop'));
  enterFloor(s,true);
  assert.ok(s.goldShop.stock.every(item=>item.remaining>=3&&item.remaining<=6));
  assert.ok(s.goldShop.stock.every(item=>!item.sold));
  assert.equal(s.goldShop.stock[0].price,Math.round(campaign.shopPrice*(1+campaign.priceGrowth)));
});

test('save reload preserves sold slots, remaining purchases, gold and cores without rerolling',()=>{
  const data=new Map();
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const s=rest();
  buyGoldProduct(s,s.goldShop.stock[0]);refreshGoldShop(s);
  saveRun(s);
  const loaded=loadRun();
  assert.deepEqual(loaded.goldShop,s.goldShop);
  assert.equal(loaded.gold,s.gold);
  assert.equal(loaded.cores,s.cores);
  assert.equal(loaded.objects.filter(o=>o.kind==='goldShop').length,1);
  assert.equal(ensureGoldShop(loaded),false);
  assert.deepEqual(loadRun().goldShop,s.goldShop);
});

test('legacy rest saves receive one persistent shop and never duplicate the entrance',()=>{
  const data=new Map();
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const s=rest();
  delete s.goldShop;
  s.objects=s.objects.filter(o=>o.kind!=='goldShop');
  saveRun(s);
  const first=loadRun();
  assert.ok(first.goldShop.stock.every(item=>item.remaining>=3&&item.remaining<=6));
  assert.equal(first.objects.filter(o=>o.kind==='goldShop').length,1);
  assert.deepEqual(loadRun().goldShop,first.goldShop);
});

test('slot limits independently cover three to six and refresh never rerolls them',t=>{
  const s=createRound({});
  const rolls=[0,0,0,0,0,0,0,.5,.999];
  t.mock.method(Math,'random',()=>rolls.shift() ?? .25);
  s.phase='rest';s.cores=20;
  s.goldShop=createGoldShop(s);
  assert.deepEqual(s.goldShop.stock.map(i=>i.remaining),[3,5,6]);
  refreshGoldShop(s);
  assert.deepEqual(s.goldShop.stock.map(i=>i.remaining),[3,5,6]);
});

test('exhausted slots never refresh and all exhausted prevents refresh payment',()=>{
  const s=rest();s.gold=5000;s.cores=100;
  for(let n=0;n<3;n++){
    assert.ok(buyGoldProduct(s,s.goldShop.stock[0]));
    if(n<2)assert.ok(refreshGoldShop(s));
  }
  const exhausted=s.goldShop.stock[0];
  assert.equal(exhausted.remaining,0);
  assert.ok(refreshGoldShop(s));
  assert.equal(s.goldShop.stock[0],exhausted);
  assert.equal(buyGoldProduct(s,exhausted),false);
  assert.deepEqual(s.goldShop.stock.slice(1).map(i=>i.remaining),[3,3]);
  for(let n=0;n<3;n++){
    for(const item of s.goldShop.stock.slice(1))assert.ok(buyGoldProduct(s,item));
    if(n<2)assert.ok(refreshGoldShop(s));
  }
  const cores=s.cores;
  assert.equal(refreshGoldShop(s),false);
  assert.equal(s.cores,cores);
});

test('old total-budget saves migrate each slot once and preserve known purchases',()=>{
  const data=new Map();
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const s=rest();
  for(const item of s.goldShop.stock){delete item.remaining;delete item.limit;}
  s.goldShop.stock[1].sold=true;s.goldShop.purchasesLeft=2;
  saveRun(s);
  const loaded=loadRun();
  assert.equal('purchasesLeft' in loaded.goldShop,false);
  assert.equal(loaded.goldShop.stock[1].remaining,loaded.goldShop.stock[1].limit-1);
  assert.equal(loaded.goldShop.stock[1].sold,false);
  assert.deepEqual(loadRun().goldShop,loaded.goldShop);
});

test('buy three identical items, refresh a six-use slot, then buy its three remaining uses',()=>{
  const s=rest();
  const slot=s.goldShop.stock[1];
  slot.remaining=slot.limit=6;
  for(let i=0;i<3;i++) assert.ok(buyGoldProduct(s,slot));
  assert.equal(s.relics.get(slot.key),3);
  assert.equal(s.gold,1000-3*slot.price);
  assert.ok(refreshGoldShop(s));
  const next=s.goldShop.stock[1];
  assert.notEqual(slot.key,next.key);
  assert.equal(next.limit,6);
  assert.equal(next.remaining,3);
  for(let i=0;i<3;i++) assert.ok(buyGoldProduct(s,next));
  assert.equal(next.sold,true);
  assert.equal(buyGoldProduct(s,next),false);
  assert.deepEqual(s.goldShop.stock.map(o=>o.remaining),[3,0,3]);
});

test('healing doubles the next quote only on success and carries it through saves and floors', () => {
  const data = new Map();
  globalThis.localStorage = {getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v)};
  const station = state => state.objects.find(obj => obj.kind === 'heal');
  const s = rest();
  const obj = station(s);
  const base = campaign.healPrice;
  Object.assign(s.player, {x:obj.x, y:obj.y, hp:s.player.maxHp});
  interact(s);
  assert.equal(s.gold, 1000);
  s.player.hp = 1;
  s.gold = base - 1;
  interact(s);
  assert.equal(s.player.hp, 1);
  assert.equal(obj.price, base);
  s.gold = 1000;
  interact(s);
  assert.equal(obj.price, base * 2);
  interact(s);
  assert.equal(s.gold, 1000 - base * 3);
  assert.equal(obj.price, base * 4);
  saveRun(s);
  const loaded = loadRun();
  assert.equal(station(loaded).price, base * 4);
  loaded.floor++;
  enterFloor(loaded, false);
  enterFloor(loaded, true);
  assert.equal(station(loaded).price, base * 4);
  assert.equal(station(rest()).price, base);
});
