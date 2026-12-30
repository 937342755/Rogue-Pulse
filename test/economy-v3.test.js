import test from 'node:test';
import assert from 'node:assert/strict';
import { campaign, difficulties } from '../src/core/balance.js';
import { createRound } from '../src/combat/combat.js';
import { enterFloor, dropLoot, clearFloor, interact } from '../src/world/expedition.js';
import { expectedCores, rollCoreReward, coreRefreshCost } from '../src/shops/starEconomy.js';
import { createGoldShop, refreshGoldShop } from '../src/shops/goldShop.js';
import { restReceipt, coreStock, refreshShop, buyWithCores, changeRelic, remainingStock } from '../src/shops/economy.js';
import { exchangePayment, autoExchange, refreshExchange } from '../src/shops/exchange.js';
import { relics } from '../src/items/definitions.js';
import { saveRun, loadRun } from '../src/core/runSave.js';
import { loadProgress, train, refundTraining, saveProgress } from '../src/core/save.js';

test('core yields use layer, danger and difficulty with legacy difficulty fallback',()=>{
  const s=createRound({});
  assert.deepEqual(campaign.cores.elite,[1,1,2,2,3,3]);
  assert.deepEqual(campaign.cores.boss,[5,7,9,11,13,15]);
  s.floor=3;s.danger=20;s.difficulty=difficulties.hard;
  assert.ok(Math.abs(expectedCores(s,'elite')-3.64)<1e-9);
  assert.ok(Math.abs(expectedCores(s,'boss')-16.38)<1e-9);
  s.difficulty={name:'困难'};
  assert.ok(Math.abs(expectedCores(s,'boss')-16.38)<1e-9);
});

test('elite core chance stays exactly thirty percent at all danger levels and rarity rolls are independent',t=>{
  const s=createRound({});
  for(const danger of [0,50,100]){
    s.danger=danger;
    let roll=0;
    t.mock.method(Math,'random',()=>roll);
    let drops=0;
    for(let i=0;i<1000;i++){roll=(i+.5)/1000;if(rollCoreReward(s,'elite'))drops++;}
    assert.equal(drops,300);
    t.mock.restoreAll();
  }
  s.danger=0;s.objects=[];
  // 星核成功、遗物失败。
  let rolls=[0,.99];
  t.mock.method(Math,'random',()=>rolls.shift());
  dropLoot(s,{kind:'elite',...s.player});
  assert.equal(s.cores,1);assert.equal(s.objects.length,0);
  // 星核失败、遗物成功。
  rolls=[.99,0,0,0];
  dropLoot(s,{kind:'elite',...s.player});
  assert.equal(s.cores,1);assert.equal(s.objects.length,1);
});

test('fractional reward uses stochastic rounding and boss always drops; clear reward cannot repeat',t=>{
  const s=createRound({});
  s.floor=3;s.danger=20;s.difficulty=difficulties.hard;
  let roll=0;
  t.mock.method(Math,'random',()=>roll);
  let total=0;
  for(let i=0;i<1000;i++){roll=(i+.5)/1000;total+=rollCoreReward(s,'boss');}
  assert.equal(total,16380);
  for(const difficulty of Object.values(difficulties)){
    s.difficulty=difficulty;
    assert.ok(rollCoreReward(s,'boss')>=1);
  }
  s.phase='boss';s.gate={x:s.player.x,y:s.player.y};s.danger=0;s.floor=1;s.difficulty=difficulties.normal;
  clearFloor(s);
  assert.equal(s.cores,5);
  clearFloor(s);
  assert.equal(s.cores,5);
});

test('refresh price increases every two attempts and restock resets price without erasing balance',()=>{
  const s=createRound({});
  for(let floor=1;floor<=6;floor++){
    s.floor=floor;
    assert.deepEqual([0,1,2,3,4,5].map(n=>coreRefreshCost(s,n)),[floor,floor,floor+1,floor+1,floor+2,floor+2]);
  }
  s.floor=3;enterFloor(s,true);s.cores=30;
  for(let i=0;i<3;i++)assert.ok(refreshGoldShop(s));
  assert.equal(s.cores,20); // 3+3+4
  s.floor=4;enterFloor(s,true);
  assert.equal(coreRefreshCost(s,s.goldShop.refreshes),4);
  assert.equal(s.cores,20);
});

test('four shard slots have three independent uses, fixed three-material cost and no automatic reroll',()=>{
  const s=createRound({});enterFloor(s,true);
  const slots=s.exchangeStock;
  assert.deepEqual(slots.map(o=>o.tier),['rare','epic','legendary','scarlet']);
  assert.ok(slots.every(o=>remainingStock(o)===3));
  const [blue,purple]=slots;
  s.shards.common=9;s.shards.rare=3;
  for(let i=0;i<3;i++)assert.ok(autoExchange(s,blue));
  assert.equal(remainingStock(blue),0);
  assert.equal(remainingStock(purple),3);
  const inventory=[...s.relics];
  assert.equal(autoExchange(s,blue),false);
  assert.deepEqual([...s.relics],inventory);
  assert.ok(autoExchange(s,purple));
  assert.equal(remainingStock(purple),2);
});

test('shard payment prioritizes fragments, consumes random copies and trades legendary shards for scarlet',t=>{
  const s=createRound({});enterFloor(s,true);
  const blue=s.exchangeStock.find(o=>o.lower==='common');
  const scarlet=s.exchangeStock.find(o=>o.tier==='scarlet');
  s.shards.common=1;
  changeRelic(s,'ammo',2);
  t.mock.method(Math,'random',()=>0);
  assert.equal(exchangePayment(s,blue).materials.get('ammo'),2);
  assert.ok(autoExchange(s,blue));
  assert.equal(s.shards.common,0);assert.equal(s.relics.has('ammo'),false);
  s.shards.legendary=9;
  assert.ok(autoExchange(s,scarlet));
  assert.equal(s.shards.legendary,6);
  assert.equal(s.relics.get(scarlet.key),1);
});

test('abyss store uses special fragments, locks redeemed slots and refreshes only the remainder',()=>{
  const s=createRound({});s.phase='rest';s.floor=3;s.cores=30;s.specialShards=2;s.coreRefreshes=0;
  s.coreStock=coreStock(s);
  assert.ok(s.coreStock.every(o=>o.tier==='abyss'));
  const first=s.coreStock[0];
  assert.ok(buyWithCores(s,first));
  assert.equal(s.cores,30);assert.equal(s.specialShards,1);
  assert.equal(buyWithCores(s,first),false);
  assert.ok(refreshShop(s));assert.equal(s.cores,27);
  assert.equal(s.coreStock[0],first);
  assert.equal(first.sold,true);
  assert.ok(buyWithCores(s,s.coreStock[1]));
  assert.equal(s.specialShards,0);
  assert.equal(buyWithCores(s,s.coreStock[2]),false);
});

test('legacy rest markets migrate once and preserve spent slots across reloads',()=>{
  const data=new Map();
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const s=createRound({});enterFloor(s,true);
  delete s.marketVersion;delete s.specialShards;delete s.coreRefreshes;
  s.refreshCost=4;
  s.coreStock=[{key:'ammo',sold:true},...Array.from({length:4},()=>({key:'gear',sold:false}))];
  s.exchangeStock=s.exchangeStock.filter(o=>o.tier!=='scarlet');
  const blue=s.exchangeStock.find(o=>o.tier==='rare');blue.bought=2;
  saveRun(s);
  const loaded=loadRun();
  assert.equal(loaded.marketVersion,3);
  assert.equal(loaded.coreRefreshes,2);
  assert.equal(loaded.coreStock[0].sold,true);
  assert.ok(loaded.coreStock.slice(1).every(o=>relics[o.key].tier==='abyss'));
  assert.equal(loaded.specialShards,0);
  assert.equal(loaded.exchangeStock.length,4);
  assert.equal(remainingStock(loaded.exchangeStock.find(o=>o.tier==='rare')),1);
  assert.deepEqual(loadRun().coreStock,loaded.coreStock);
  assert.equal(loadRun().exchangeStock.length,4);
});

test('new training costs six and refunds the actual mixed old and new investments after reload',()=>{
  const data=new Map();
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  localStorage.setItem('ember-arena-progress-v1',JSON.stringify({
    points:30,heroes:{scout:{health:3,legacyLevels:{health:2}}}
  }));
  const progress=loadProgress();
  assert.deepEqual(progress.heroes.scout.trainingCosts.health,[3,5,3]);
  assert.ok(train(progress,'scout','health'));
  assert.equal(progress.points,24);
  assert.deepEqual(progress.heroes.scout.trainingCosts.health,[3,5,3,6]);
  saveProgress(progress);
  const restored=loadProgress();
  for(let i=0;i<4;i++)assert.ok(refundTraining(restored,'scout','health'));
  assert.equal(restored.points,41);
  assert.equal(restored.heroes.scout.health,0);
  saveProgress(restored);
  assert.equal(loadProgress().points,41);
});

test('shard refresh changes only active slots, preserves tiers, charges cores and survives reload',()=>{
  const s=createRound({});enterFloor(s,true);
  const slots=s.exchangeStock;
  slots[0].bought=3;
  slots[1].bought=2;
  const before=slots.map(o=>o.key);
  s.cores=0;
  assert.equal(refreshExchange(s),false);
  s.cores=12;
  assert.ok(refreshExchange(s));
  assert.equal(s.cores,11);
  assert.equal(slots[0].key,before[0]);
  for(let i=1;i<4;i++){
    assert.notEqual(slots[i].key,before[i]);
    assert.equal(relics[slots[i].key].tier,slots[i].tier);
  }
  assert.deepEqual(slots.map(remainingStock),[0,1,3,3]);
  const data=new Map();
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  saveRun(s);
  const loaded=loadRun();
  assert.equal(loaded.exchangeRefreshes,1);
  assert.deepEqual(loaded.exchangeStock,slots);
  for(const slot of slots)slot.bought=3;
  assert.equal(refreshExchange(s),false);
  assert.equal(s.cores,11);
});

test('rest receipts count repeated gains and expire without advancing the battle clock',t=>{
  const s=createRound({});
  enterFloor(s,true);
  let now=1000;
  t.mock.method(performance,'now',()=>now);
  const elapsed=s.elapsed;
  changeRelic(s,'ammo');
  now+=1200;
  changeRelic(s,'ammo');
  assert.equal(restReceipt(s).added,2);
  now+=4100;
  assert.equal(restReceipt(s),null);
  assert.equal(s.elapsed,elapsed);
  changeRelic(s,'ammo');
  assert.equal(restReceipt(s).added,1);
});

test('legacy ground offers become one entrance and keep stock across reloads',()=>{
  const data=new Map();
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const s=createRound({});
  enterFloor(s,true);
  s.exchangeRefreshes=4;
  s.exchangeStock.forEach((o,i)=>{o.bought=i;});
  const old=structuredClone(s.exchangeStock);
  s.objects=s.objects.filter(o=>o.kind!=='shardShop');
  s.objects.push(...old.map((o,i)=>({...o,x:2700+i*120,y:1730})));
  delete s.exchangeStock;
  saveRun(s);
  for (let i=0;i<2;i++){
    const restored=loadRun();
    assert.deepEqual(restored.exchangeStock,old);
    assert.equal(restored.exchangeRefreshes,4);
    assert.equal(restored.objects.filter(o=>o.kind==='shardShop').length,1);
    assert.ok(!restored.objects.some(o=>o.kind==='exchange'));
    const shop=restored.objects.find(o=>o.kind==='shardShop');
    Object.assign(restored.player,{x:shop.x,y:shop.y});
    assert.equal(interact(restored),'shardShop');
  }
});
