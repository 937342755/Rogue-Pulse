import test from 'node:test';
import assert from 'node:assert/strict';
import { createRound, update } from '../src/combat/combat.js';
import { enterFloor, interact, canSummonBoss, bossGuideTarget, summonBoss } from '../src/world/expedition.js';
import { startPowerStation, updatePowerStations, poweredStations, confineZeroBattle } from '../src/world/zeroSector.js';
import { zeroRules } from '../src/world/zeroRules.js';
import { world, difficulties } from '../src/core/balance.js';
import { bossActions } from '../src/enemies/bosses/boss.js';
import { enemyDamageMultiplier } from '../src/combat/stats.js';
import { hit, areaHit, updateEffects } from '../src/combat/effects.js';
import { saveRun, loadRun } from '../src/core/runSave.js';

function zero() {
  const s = createRound({});
  s.floor = 6;enterFloor(s);
  return s;
}
function at(s,o) { Object.assign(s.player,{x:o.x,y:o.y}); }
function boot(s) {
  for (const station of s.zeroSector.stations) {
    if (station.status === 'complete') continue;
    at(s,station);assert.ok(startPowerStation(s,station));
    s.enemies.filter(e=>e.stationId===station.id).forEach(e=>{e.hp=0});
    updatePowerStations(s);
  }
  at(s,s.objects.find(o=>o.kind==='gate'));interact(s);
}
function storage() {
  const data=new Map();
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
}

test('zero sector keeps full supply counts with three stations and no key or kill gate',()=>{
  const s=zero();
  assert.equal(s.objects.filter(o=>o.kind==='chest').length,18);
  const shops=s.objects.filter(o=>o.kind==='shop');
  assert.equal(shops.length,18);
  assert.equal(new Set(shops.map(o=>o.group)).size,6);
  for(const [kind,count] of [['powerStation',3],['printer',6],['scrapper',3],['potion',10],['gate',1],['bossKey',0]]) {
    assert.equal(s.objects.filter(o=>o.kind===kind).length,count);
  }
  assert.deepEqual({x:s.player.x,y:s.player.y},zeroRules.spawn);
  s.floorKills=999;s.hasBossKey=true;
  assert.equal(canSummonBoss(s),false);
  summonBoss(s);
  assert.equal(s.phase,'explore');
});

test('roads and core arena stay clear across twenty procedural map seeds',t=>{
  for(let seed=1;seed<=20;seed++){
    let random=seed;
    t.mock.method(Math,'random',()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/2**32));
    const s=zero();
    const paths=[[zeroRules.spawn,zeroRules.center],...zeroRules.districts.map(d=>[zeroRules.center,d])];
    for(const [a,b] of paths) {
      const steps=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/20);
      for(let i=0;i<=steps;i++){
        const p={x:a.x+(b.x-a.x)*i/steps,y:a.y+(b.y-a.y)*i/steps};
        assert.ok(s.terrain.every(r=>Math.hypot(p.x-r.x,p.y-r.y)>r.r+s.player.r));
      }
    }
    assert.ok(s.terrain.every(r=>Math.hypot(r.x-zeroRules.center.x,r.y-zeroRules.center.y)>500+r.r));
    assert.equal(s.environment.length,8);
    t.mock.restoreAll();
  }
});

test('stations can be completed in any order, activation is idempotent and guides find living guards',()=>{
  const s=zero();
  const order=[...s.zeroSector.stations].reverse();
  for(const station of order) {
    assert.equal(startPowerStation(s,station),false);
    at(s,station);
    interact(s);
    assert.equal(station.status,'active');
    assert.equal(s.enemies.filter(e=>e.stationId===station.id).length,6);
    assert.equal(startPowerStation(s,station),false);
    assert.equal(s.enemies.filter(e=>e.stationId===station.id).length,6);
    s.player.x+=600;
    assert.ok(bossGuideTarget(s).stationId);
    const guards=s.enemies.filter(e=>e.stationId===station.id);
    guards.slice(1).forEach(e=>{e.hp=0});
    updatePowerStations(s);
    assert.equal(station.status,'active');
    guards[0].hp=0;updatePowerStations(s);
    assert.equal(station.status,'complete');
  }
  assert.equal(poweredStations(s),3);
  assert.equal(s.floorKills,0);
  assert.equal(s.hasBossKey,false);
  assert.ok(canSummonBoss(s));
  assert.equal(bossGuideTarget(s).kind,'gate');
});

test('starting core clears exploration threats and confines only the live final battle',()=>{
  const s=zero();boot(s);
  assert.equal(s.phase,'boss');
  assert.equal(s.relay,null);
  assert.equal(s.enemies.length,1);
  assert.equal(s.enemies[0],s.boss);
  assert.ok(s.boss.zeroCore);
  assert.equal(s.encounterHazards.length,0);
  s.player.x=0;confineZeroBattle(s);
  assert.ok(Math.hypot(s.player.x-zeroRules.center.x,s.player.y-zeroRules.center.y)<=500-s.player.r+1e-6);
  s.spawnIn=s.eliteIn=0;s.stationary.time=100;
  s.environment=[{kind:'vent',...s.player,radius:100,warningAt:0,readyAt:0}];
  const hp=s.player.hp;
  update(s,{},new Set(),0.1);
  assert.equal(s.enemies.length,1);
  assert.equal(s.lightning,null);
  assert.equal(s.trap,null);
  assert.equal(s.player.hp,hp);
});

test('core opens for four seconds after three warned attacks and repeats with no fire during weakness',()=>{
  const s=zero();boot(s);
  const boss=s.boss;
  s.effects.crit=0;
  let weakStart;
  for(let i=0;i<1800;i++){
    bossActions(s,boss,1/60);
    if(boss.weakUntil>boss.age){weakStart=boss.age;break;}
  }
  assert.ok(weakStart>0);
  assert.equal(boss.coreAttacks,3);
  assert.equal(boss.hazards.length,0);
  assert.equal(s.hostile.filter(shot=>shot.boss).length,0);
  const end=boss.weakUntil;
  for(let i=0;i<180;i++)bossActions(s,boss,1/60);
  assert.equal(boss.weakUntil,end);
  assert.equal(boss.hazards.length,0);
  for(let i=0;i<120;i++)bossActions(s,boss,1/60);
  assert.equal(boss.weakUntil,0);
  assert.ok(boss.coreAttacks<3);
});

test('weakness gives exactly thirty percent more direct, area and burn damage at all penetration levels',()=>{
  const s=zero();boot(s);s.effects.crit=0;
  for(const armor of [35,95])for(const pen of [0,20,1000]) {
    const boss=s.boss;boss.armor=armor;s.effects.armorPenetration=pen;
    boss.age=10;boss.weakUntil=0;
    const base=enemyDamageMultiplier(s,boss);
    boss.weakUntil=14;
    assert.ok(Math.abs(enemyDamageMultiplier(s,boss)/base-1.3)<1e-12);
    for(const mode of ['hit','area','burn']) {
      boss.hp=10000;boss.maxHp=10000;
      const damage=100*base*1.3;
      if(mode==='hit')hit(s,boss,100);
      if(mode==='area')areaHit(s,boss,20,100);
      if(mode==='burn'){s.effects.burn=100;boss.burning=1;updateEffects(s,1);}
      assert.ok(Math.abs(10000-boss.hp-damage)<1e-5);
    }
  }
});

test('mid-station and weak-phase saves retain references, guards, deadlines and map placement',()=>{
  storage();
  const s=zero();const station=s.zeroSector.stations[1];
  at(s,station);startPowerStation(s,station);
  saveRun(s);
  const a=loadRun(),b=loadRun();
  assert.deepEqual(a.zeroSector,b.zeroSector);
  assert.equal(a.zeroSector.stations[1],a.objects.find(o=>o.kind==='powerStation'&&o.id===station.id));
  assert.equal(a.enemies.filter(e=>e.stationId===station.id).length,6);
  assert.deepEqual(a.terrain,b.terrain);
  a.enemies=[];updatePowerStations(a);
  boot(a);
  a.boss.age=12;a.boss.weakUntil=16;
  const multiplier=enemyDamageMultiplier(a,a.boss);
  saveRun(a);
  const restored=loadRun();
  assert.equal(restored.boss,restored.enemies[0]);
  assert.equal(restored.boss.age,12);
  assert.equal(restored.boss.weakUntil,16);
  assert.equal(enemyDamageMultiplier(restored,restored.boss),multiplier);
});

test('a legacy sixth-floor save keeps its existing unlock and map until the next visit',()=>{
  storage();
  const s=zero();delete s.zeroSector;
  s.floorKills=200;s.hasBossKey=true;
  saveRun(s);
  const restored=loadRun();
  assert.equal(restored.zeroSector,undefined);
  assert.ok(canSummonBoss(restored));
  assert.deepEqual(restored.objects,s.objects);
});

test('final clear grants once, preserves supply, releases arena and carries progress into chosen next cycle',()=>{
  const s=zero();boot(s);
  const supplies=s.objects.filter(o=>o.kind==='chest'||o.kind==='shop');
  s.boss.hp=0;
  update(s,{},new Set(),1/60);
  assert.equal(s.phase,'cleared');
  assert.ok(s.safeUntil-s.elapsed>=119.9);
  assert.equal(s.objects.filter(o=>o.source==='首领掉落').length,1);
  const cores=s.cores,gold=s.gold;
  update(s,{},new Set(),1/60);
  assert.equal(s.cores,cores);assert.equal(s.gold,gold);
  assert.deepEqual(s.objects.filter(o=>o.kind==='chest'||o.kind==='shop'),supplies);
  s.player.x=100;confineZeroBattle(s);assert.equal(s.player.x,100);
  at(s,s.objects.find(o=>o.kind==='camp'));interact(s);
  assert.equal(s.phase,'rest');
  at(s,s.objects.find(o=>o.kind==='exit'));
  assert.equal(interact(s),'chooseDifficulty');
  interact(s,{nextDifficulty:difficulties.hard});
  assert.equal(s.floor,1);assert.equal(s.cycle,2);assert.equal(s.zeroSector,null);
  assert.equal(s.difficulty.name,'困难');
  assert.equal(s.cores,cores);
});
