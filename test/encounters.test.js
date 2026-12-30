import test from 'node:test';
import assert from 'node:assert/strict';
import { createRound, update } from '../src/combat/combat.js';
import { enterFloor } from '../src/world/expedition.js';
import { makeEnemy, enemyActions } from '../src/enemies/threats.js';
import { encounterAction, guardianArmor } from '../src/enemies/encounters.js';
import { createEnvironment, updateEnvironment, environmentBlast } from '../src/world/environment.js';
import { ordinaryRole, encounterRules, eliteRole } from '../src/enemies/rules.js';
import { damagePlayer, enemyDamageMultiplier } from '../src/combat/stats.js';
import { changeRelic } from '../src/shops/economy.js';
import { saveRun, loadRun } from '../src/core/runSave.js';

test('floor content introduces roles and environment gradually', t => {
  const s = createRound({});
  for (let floor = 1; floor <= 6; floor++) {
    s.floor = floor;
    enterFloor(s);
    const zones = s.environment;
    assert.equal(zones.filter(z => z.kind === 'slow').length, floor === 6 ? 4 : floor >= 3 ? 8 : 0);
    assert.equal(zones.filter(z => z.kind === 'vent').length, floor === 6 ? 4 : floor >= 4 ? 8 : 0);
    assert.equal(ordinaryRole(floor, false, 0), floor >= 4 ? 'bomber' : floor >= 2 ? 'charger' : 'grunt');
    assert.equal(ordinaryRole(floor, false, 0.2), floor >= 4 ? 'charger' : 'grunt');
    for (const zone of zones) {
      assert.ok(s.objects.every(o => Math.hypot(o.x-zone.x,o.y-zone.y) >= zone.radius + 130));
    }
  }
  t.mock.method(Math,'random',()=>0.999);
  assert.equal(eliteRole(1),'fan');
  assert.equal(eliteRole(2),'charger');
  assert.equal(eliteRole(3),'guardian');
  assert.equal(eliteRole(4),'bomber');
  assert.equal(eliteRole(5),'doubleCharge');
});

test('elite fan visibly winds up and fires in its fixed original direction', () => {
  const s = createRound({});
  const e = makeEnemy(s,{x:s.player.x-160,y:s.player.y},'elite');
  e.fireIn=0;
  enemyActions(s,e,0.01);
  assert.equal(s.hostile.length,0);
  assert.equal(e.action.angle,0);
  s.player.y+=150;
  enemyActions(s,e,0.7);
  assert.equal(s.hostile.length,0);
  enemyActions(s,e,0.01);
  assert.equal(s.hostile.length,3);
  assert.equal(s.hostile[1].vy,0);
  assert.equal(e.action,null);
});

test('charge locks aim, has recovery and second charge gives a new warning', () => {
  const s = createRound({});
  const e=makeEnemy(s,{x:s.player.x-200,y:s.player.y},'charger');
  e.role='doubleCharge';e.fireIn=0;
  const originalY=e.y;
  encounterAction(s,e,0.01,s.player);
  assert.ok(e.action.time>=0.7);
  s.player.y+=100;
  encounterAction(s,e,1,s.player);
  assert.equal(e.y,originalY);
  for(let i=0;i<40;i++)encounterAction(s,e,1/60,s.player);
  assert.ok(e.action.second);
  assert.ok(e.action.time>0);
  assert.ok(e.x>s.player.x-200);
  encounterAction(s,e,1,s.player);
  for(let i=0;i<40;i++)encounterAction(s,e,1/60,s.player);
  assert.equal(e.action,null);
  assert.ok(e.recovery>0);
  e.frozen=1;
  encounterAction(s,e,0.01,s.player);
  assert.equal(e.action,null);
});

test('guardian armor is local, nonstacking, excludes bosses and disappears on death', () => {
  const s=createRound({});
  const mob={kind:'grunt',hp:10,armor:0,r:10,...s.player};
  const a={kind:'elite',role:'guardian',hp:10,x:mob.x+100,y:mob.y};
  const b={...a};
  s.enemies=[mob,a,b];
  assert.equal(guardianArmor(s,mob),15);
  assert.equal(enemyDamageMultiplier(s,mob),100/115);
  a.hp=b.hp=0;
  assert.equal(guardianArmor(s,mob),0);
  a.hp=10;
  mob.kind='boss';
  assert.equal(guardianArmor(s,mob),0);
});

test('bombers lock a bomb landing point and explosion has a second readable countdown', () => {
  const s=createRound({});
  const e=makeEnemy(s,{x:s.player.x+100,y:s.player.y},'bomber');
  e.fireIn=0;
  encounterAction(s,e,0.01,s.player);
  const x=s.player.x;
  s.player.x+=130;
  encounterAction(s,e,0.5,s.player);
  encounterAction(s,e,0.01,s.player);
  const [bomb]=s.encounterHazards;
  assert.equal(bomb.x,x);
  assert.equal(bomb.time,1.25);
  updateEnvironment(s,1);
  assert.equal(s.encounterHazards.length,1);
  updateEnvironment(s,0.3);
  assert.equal(s.encounterHazards.length,0);
});

test('environment ignores armor and penetration, gives no player rewards, respects immunity', () => {
  const s=createRound({});
  s.objects=[];s.terrain=[];s.environment=[];s.spawnIn=100;s.stationary.time=-100;
  const origin={x:s.player.x,y:s.player.y};
  const enemy={...origin,kind:'elite',hp:10,maxHp:10,r:10,armor:9999,speed:0};
  s.enemies=[enemy];
  changeRelic(s,'heart');
  s.effects.armor=9999;s.effects.armorPenetration=9999;s.effects.guard=0.99;
  s.player.hp=50;
  environmentBlast(s,{...origin,radius:60,damage:12});
  assert.equal(s.player.hp,38);
  assert.equal(enemy.hp,-2);
  assert.equal(enemy.deathSource,'environment');
  environmentBlast(s,{...origin,radius:60,damage:12});
  assert.equal(s.player.hp,38);
  update(s,{},new Set(),0.01);
  assert.equal(s.kills,0);assert.equal(s.xp,0);assert.equal(s.gold,0);assert.equal(s.cores,0);
  assert.equal(s.killHealing.kills,0);assert.equal(s.objects.length,0);
});

test('vents warn once, stop in cleared and rest scenes, movement zones slow both sides', () => {
  const s=createRound({});
  const zone={...s.player,kind:'vent',radius:65,readyAt:0};
  s.environment=[zone];
  s.player.hp=50;
  updateEnvironment(s,0.1);
  assert.equal(s.player.hp,50);
  assert.equal(zone.warningAt,1.4);
  s.elapsed=1.5;updateEnvironment(s,0.1);
  assert.equal(s.player.hp,38);
  assert.equal(zone.warningAt,null);
  for(const phase of ['rest','cleared']){
    s.phase=phase;s.player.invulnerable=0;s.elapsed=20;
    updateEnvironment(s,2);
    assert.equal(s.player.hp,38);
  }
  s.phase='explore';
  s.environment=[{...zone,kind:'slow'}];
  s.enemies=[{...s.player,hp:1,r:10}];
  updateEnvironment(s,0.1);
  assert.equal(s.player.slowAmount,0.2);
  assert.equal(s.enemies[0].environmentSlow,0.8);
});

test('legacy saves acquire missing floor environment once, keep warnings and clear rest state', () => {
  const data=new Map();
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const s=createRound({});s.floor=4;enterFloor(s);
  delete s.encounterVersion;delete s.environment;delete s.encounterHazards;
  s.enemies=[makeEnemy(s,{x:0,y:0},'elite')];delete s.enemies[0].role;
  saveRun(s);
  const a=loadRun(),b=loadRun();
  assert.deepEqual(a.environment,b.environment);
  assert.equal(a.environment.length,16);
  assert.ok(a.enemies[0].role);
  a.encounterHazards.push({x:1,y:2,time:1,damage:10,radius:5});
  saveRun(a);
  assert.deepEqual(loadRun().encounterHazards,a.encounterHazards);
  enterFloor(a,true);
  assert.equal(a.environment.length,0);
  assert.equal(a.encounterHazards.length,0);
});
