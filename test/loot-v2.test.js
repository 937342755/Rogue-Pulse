import { bossKillsNeeded } from '../src/world/expedition.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { qualityBySource, qualityWeights, validateQualityTables, eliteRelicChance } from '../src/items/loot.js';
import { createRound } from '../src/combat/combat.js';
import { drawRelic } from '../src/shops/economy.js';
import { dropLoot, enterFloor, summonBoss } from '../src/world/expedition.js';
import { enemyArmor, dangerArmor, advanceDanger } from '../src/world/danger.js';
import { makeEnemy } from '../src/enemies/threats.js';
import { enemyDamageMultiplier } from '../src/combat/stats.js';
import { relics } from '../src/items/definitions.js';
import { campaign } from '../src/core/balance.js';
import { hit, areaHit, updateEffects } from '../src/combat/effects.js';
import { saveRun, loadRun } from '../src/core/runSave.js';

test('each source has six independent normalized quality tables and invalid data is rejected', () => {
  assert.doesNotThrow(()=>validateQualityTables());
  assert.throws(()=>validateQualityTables({ elite:[{}] }));
  for(const rows of Object.values(qualityBySource)){
    assert.equal(rows.length,6);
    for(const row of rows) assert.equal(Object.values(row).reduce((a,b)=>a+b,0),100);
  }
  const copy=structuredClone(qualityBySource);
  copy.elite[0].rare=-1;
  assert.throws(()=>validateQualityTables(copy));
  assert.throws(()=>qualityWeights('typo',1));
  assert.throws(()=>qualityWeights('elite',0));
  assert.notEqual(qualityBySource.chest,qualityBySource.elite);
  assert.notEqual(qualityBySource.chest[0],qualityBySource.mapShop[0]);
  assert.notEqual(qualityBySource.chest[0],qualityBySource.chest[1]);
});

test('elite relic chance scales independently of the fixed core drop chance', t => {
  for(const [danger, chance] of [[0,.1],[10,.14],[20,.18],[30,.22],[40,.26],[50,.3],[100,.3]]){
    assert.ok(Math.abs(eliteRelicChance(danger)-chance)<1e-12);
    const s=createRound({});
    s.danger=danger;s.objects=[];
    const enemy={kind:'elite',...s.player};
    let roll=0, calls=0;
    t.mock.method(Math,'random',()=>{calls++;return calls===2?roll:.99;});
    let drops=0;
    for(let i=0;i<1000;i++){
      roll=(i+.5)/1000;calls=0;
      const before=s.objects.length;
      dropLoot(s,enemy);
      if(s.objects.length>before)drops++;
      else assert.equal(calls,2); // 星核与遗物各一次判定，未掉落不抽品质。
    }
    assert.equal(drops,Math.round(chance*1000));
    assert.equal(s.cores,0);
    assert.equal(s.eliteKills,1000);
    t.mock.restoreAll();
  }
});

test('successful elite drop quality follows floor only, while failed drop consumes one roll', t => {
  for(let floor=1;floor<=6;floor++){
    for(const danger of [0,50]){
      const s=createRound({});s.floor=floor;s.danger=danger;s.objects=[];
      let rolls=[.99,0,.999,0];
      t.mock.method(Math,'random',()=>rolls.shift());
      dropLoot(s,{kind:'elite',...s.player});
      assert.equal(relics[s.objects[0].key].tier,'legendary');
      assert.equal(rolls.length,0);
      s.objects=[];rolls=[.99,.9];
      dropLoot(s,{kind:'elite',...s.player});
      assert.equal(s.objects.length,0);
      assert.equal(rolls.length,0);
      t.mock.restoreAll();
    }
  }
});

test('source selection is wired independently and floor quality frequencies match configured percent', t => {
  const s=createRound({});
  let rolls=[];
  t.mock.method(Math,'random',()=>rolls.shift());
  for(let floor=1;floor<=6;floor++){
    s.floor=floor;
    const counts={common:0,rare:0,epic:0,legendary:0};
    for(let i=0;i<1000;i++){
      rolls=[(i+.5)/1000,0];
      counts[relics[drawRelic(s,undefined,{source:'elite'})].tier]++;
    }
    for(const [tier, chance] of Object.entries(qualityWeights('elite',floor)))assert.equal(counts[tier],chance*10);
  }
  s.floor=1;
  const row=qualityBySource.elite[0];
  qualityBySource.elite[0]={common:0,rare:100,epic:0,legendary:0};
  try{
    rolls=[0,0];assert.equal(relics[drawRelic(s,undefined,{source:'elite'})].tier,'rare');
    rolls=[0,0];assert.equal(relics[drawRelic(s,undefined,{source:'chest'})].tier,'common');
  }finally{qualityBySource.elite[0]=row;}
});

test('aftermath keeps the existing loot decay, ordinary drops and boss reward path', t => {
  const s=createRound({});s.phase='cleared';s.danger=50;s.objects=[];
  let rolls=[.119,0,0];
  t.mock.method(Math,'random',()=>rolls.shift());
  dropLoot(s,{kind:'elite',...s.player});
  assert.equal(s.objects.length,1);
  rolls=[.12];dropLoot(s,{kind:'elite',...s.player});assert.equal(s.objects.length,1);
  const calls=rolls.length;
  dropLoot(s,{kind:'boss',...s.player});assert.equal(rolls.length,calls);
});

function bossState(floor,danger){
  const s=createRound({});s.floor=floor;s.danger=danger;enterFloor(s);
  s.floorKills = bossKillsNeeded(s);s.hasBossKey=true;s.effects.crit=0;
  if(s.zeroSector)s.zeroSector.stations.forEach(o=>{o.status='complete'});
  summonBoss(s);
  return s;
}

test('boss armor exceeds ordinary enemies at every layer and danger, without raising ordinary armor', () => {
  for(let floor=1;floor<=6;floor++){
    for(const danger of [0,10,30,50,60,100]){
      const s=bossState(floor,danger);
      const ordinary=makeEnemy(s,s.player,'grunt');
      assert.equal(ordinary.armor,dangerArmor(danger));
      assert.equal(s.boss.armor,campaign.bossArmor[floor-1]+dangerArmor(danger));
      assert.ok(s.boss.armor>ordinary.armor);
      const base=enemyDamageMultiplier(s,s.boss);
      assert.ok(base>=.5); // 无穿甲仍保留至少一半原始伤害。
      s.effects.armorPenetration=20;
      const pierced=enemyDamageMultiplier(s,s.boss);
      assert.ok(pierced>base && pierced<=1);
      assert.ok(pierced/base<=1.21); // 20穿甲有收益，同时避免成为唯一解。
      s.effects.armorPenetration=1000;
      assert.equal(enemyDamageMultiplier(s,s.boss),1);
    }
  }
});

test('direct, area and damage over time share the armor formula and danger rise preserves health fraction', () => {
  const s=bossState(6,49);
  const boss=s.boss;
  boss.hp=boss.maxHp*.6;
  advanceDanger(s,60);
  assert.ok(Math.abs(boss.hp/boss.maxHp-.6)<1e-12);
  assert.equal(boss.armor,enemyArmor('boss',6,50));
  s.effects.armorPenetration=20;
  const fraction=enemyDamageMultiplier(s,boss);
  for(const mode of ['hit','area','burn']){
    boss.hp=10000;boss.maxHp=10000;
    if(mode==='hit')hit(s,boss,100);
    if(mode==='area')areaHit(s,boss,30,100);
    if(mode==='burn'){s.effects.burn=100;boss.burning=1;updateEffects(s,1);}
    assert.ok(Math.abs(boss.hp-(10000-100*fraction))<1e-5);
  }
});

test('loading old enemy armor reapplies current rules without changing health or object identity', () => {
  const data=new Map();
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const s=bossState(3,50);
  const boss=s.boss;
  boss.armor=35;boss.hp=123;
  const ordinary=makeEnemy(s,s.player,'grunt');
  s.enemies.push(ordinary);
  const held=[...s.relics],objects=structuredClone(s.objects);
  saveRun(s);
  const loaded=loadRun();
  assert.equal(loaded.boss.armor,70);
  assert.equal(loaded.boss.hp,123);
  assert.ok(loaded.enemies.includes(loaded.boss));
  assert.equal(loaded.enemies.at(-1).armor,50);
  assert.deepEqual([...loaded.relics],held);
  assert.deepEqual(loaded.objects,objects);
});
