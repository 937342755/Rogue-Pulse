import test from 'node:test';
import assert from 'node:assert/strict';
import { createRound, update } from '../src/combat/combat.js';
import { experienceNeeded, advanceLevels } from '../src/progression/progression.js';
import { registerHealingKill, updateKillHealing } from '../src/combat/killHealing.js';
import { changeRelic, availableRelics } from '../src/shops/economy.js';
import { migrateRun, saveRun, loadRun } from '../src/core/runSave.js';
import { loadProgress, train } from '../src/core/save.js';
import { hit } from '../src/combat/effects.js';

test('new curve switches exactly at 18 to 19 and handles chained talent choices', () => {
  for (let level = 1; level <= 17; level++) assert.equal(experienceNeeded(level), 10 + (level - 1) * 5);
  assert.deepEqual([18,19,20].map(experienceNeeded), [104,120,137]);
  assert.ok(experienceNeeded(40) > experienceNeeded(30));
  const s = createRound({});
  s.xp = 10000;
  let offered;
  while ((offered = advanceLevels(s))) offered.choices[0].apply();
  assert.ok(s.picks.length > 10);
  assert.ok(s.xp < s.xpNeeded);
});

function quietRound() {
  const s = createRound({});
  s.weapons = {};
  s.terrain = [];
  s.spawnIn = 100;
  s.eliteIn = 100;
  return s;
}
function dead(s, kind = 'grunt', deathSource) {
  return { x: s.player.x + 150, y: s.player.y, kind, hp: 0, r: 10, deathSource };
}

test('elite pays five base XP, early basic enemies retain bonus and aftermath retains decay', () => {
  for (const [floor, phase, kind, expected] of [
    [1,'explore','grunt',1.33], [1,'explore','elite',5], [3,'explore','grunt',1],
    [3,'cleared','elite',2]
  ]) {
    const s = quietRound();
    Object.assign(s, { floor, phase, safeUntil: 0 });
    s.enemies = [dead(s,kind)];
    update(s,{},new Set(),1/60);
    assert.equal(s.xp + s.rewardRemainder.xp / 100, expected);
  }
});

test('healing counts from acquisition, stacks amount, waits cooldown and cannot bank multiple heals', () => {
  const s = createRound({});
  s.kills = 7;
  changeRelic(s,'heart',2);
  s.player.hp = 50;
  registerHealingKill(s);updateKillHealing(s);
  assert.equal(s.player.hp,50);
  for(let i=0;i<7;i++)registerHealingKill(s);
  updateKillHealing(s);
  assert.equal(s.player.hp,54);
  for(let i=0;i<80;i++)registerHealingKill(s);
  assert.equal(s.killHealing.kills,8);
  s.elapsed = 2.99;updateKillHealing(s);assert.equal(s.player.hp,54);
  s.elapsed = 3;updateKillHealing(s);assert.equal(s.player.hp,58);
  s.elapsed = 6;s.player.hp=s.player.maxHp;
  for(let i=0;i<8;i++)registerHealingKill(s);
  updateKillHealing(s);assert.equal(s.killHealing.kills,0);
  s.player.hp=50;s.elapsed=9;updateKillHealing(s);assert.equal(s.player.hp,50);
  changeRelic(s,'heart',-2);changeRelic(s,'heart');
  assert.equal(s.killHealing.kills,0);
});

test('one death settles once and environmental deaths trigger no healing or kill reward', () => {
  const s = quietRound();
  changeRelic(s,'heart');
  const enemy = dead(s);
  s.enemies = [enemy,enemy,...Array.from({length:8},()=>dead(s,'grunt','trap'))];
  update(s,{},new Set(),1/60);
  assert.equal(s.kills,1);
  assert.equal(s.killHealing.kills,1);
  assert.equal(s.xp,1);
});

test('all damage events are unable to lifesteal, while independent healing stays available', () => {
  const s = createRound({});
  s.effects.lifesteal = 100; // 模拟旧或第三方战局效果，不应再影响命中。
  s.player.hp = 30;
  hit(s,{x:s.player.x+100,y:s.player.y,hp:1000,r:10},10);
  assert.equal(s.player.hp,30);
  assert.ok(!availableRelics(s).includes('bloodCell'));
});

const data = new Map();
globalThis.localStorage = { getItem: key=>data.get(key), setItem:(key,v)=>data.set(key,v), removeItem:key=>data.delete(key) };

test('removed training refunds actual legacy and fixed costs once across reloads', () => {
  data.clear();
  localStorage.setItem('ember-arena-progress-v1',JSON.stringify({
    points:7,heroes:{scout:{lifesteal:4,legacyLevels:{lifesteal:2}}}
  }));
  const p=loadProgress();
  assert.equal(p.points,7+3+5+3+3);
  assert.equal(p.heroes.scout.lifesteal,undefined);
  assert.equal(train(p,'scout','lifesteal'),false);
  assert.equal(loadProgress().points,p.points);
});

test('legacy run migration preserves level, XP ratio, copies and unrelated progress idempotently', () => {
  const s=createRound({});
  delete s.progressionVersion;
  s.level=18;s.xpNeeded=32;s.xp=16;
  s.relics=new Map([['bloodCell',2],['armor',1]]);
  s.relicCount=3;s.effects.armor=14;s.effects.lifesteal=.04;
  s.objects=[{kind:'relic',key:'bloodCell'}];
  s.coreStock=[{key:'bloodCell',sold:false}];s.relicHistory=[{key:'bloodCell',amount:2}];
  migrateRun(s);
  assert.equal(s.level,18);assert.equal(s.xpNeeded,104);assert.equal(s.xp,52);
  assert.equal(s.relics.get('armor'),3);assert.equal(s.effects.armor,42);
  assert.equal(s.relicCount,3);assert.equal(s.effects.lifesteal,undefined);
  assert.equal(s.objects[0].key,'armor');
  assert.equal(s.coreStock[0].key,'armor');
  assert.equal(s.relicHistory[0].key,'armor');
  migrateRun(s);assert.equal(s.effects.armor,42);
  saveRun(s);
  assert.equal(loadRun().effects.armor,42);
});
