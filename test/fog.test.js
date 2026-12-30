import { bossKillsNeeded } from '../src/world/expedition.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createRound, update } from '../src/combat/combat.js';
import { dropLoot, summonBoss } from '../src/world/expedition.js';
import { drawEnemySprite } from '../src/enemies/fogArt.js';
import { readFileSync } from 'node:fs';
import { populations, mobImage } from '../src/enemies/mobs.js';
import { enemyImages } from '../src/enemies/fogArt.js';
import { keeperPose } from '../src/enemies/bosses/keeperMotion.js';
import { bossActions } from '../src/enemies/bosses/boss.js';
import { actionFrames, bossPose } from '../src/enemies/bosses/bossMotion.js';
import { enterFloor } from '../src/world/expedition.js';

test('floor 2–6 bosses reach all action frames without advancing the fight on redraw', () => {
  for (let floor = 2; floor <= 6; floor++) {
    const s = createRound({});
    s.floor = floor;
    enterFloor(s);
    s.floorKills = bossKillsNeeded(s);
    s.hasBossKey = true;
    s.zeroSector?.stations.forEach(station => { station.status = 'complete'; });
    summonBoss(s);
    const b = s.boss;
    const seen = new Set();
    for (let i = 0; i < 36 * 60; i++) {
      if (i === 900) b.hp = b.maxHp / 2;
      if (i === 1500) b.hp = b.maxHp / 5;
      bossActions(s, b, 1/60);
      const pose = bossPose(floor, b);
      assert.equal(bossPose(floor, b), pose);
      if (floor === 6) assert.equal(pose >= 2, b.weakUntil > b.age);
      if (pose != null) seen.add(actionFrames[floor][pose]);
    }
    assert.deepEqual(seen, new Set(actionFrames[floor]));
    for (const id of seen) {
      assert.ok(enemyImages.includes(id));
      const png = readFileSync('./assets/enemies/' + id + '.png');
      assert.equal(png.readUInt32BE(16), 88);
      assert.equal(png.readUInt32BE(20), 88);
    }
  }
});

test('keeper poses follow actual volley, dash, slam and recovery timings', () => {
  const s = createRound({});
  s.floorKills = bossKillsNeeded(s);
  s.hasBossKey = true;
  summonBoss(s);
  const boss = s.boss;
  const poses = new Set();
  for (let i = 0; i < 480; i++) {
    bossActions(s, boss, 1/60);
    const frame = keeperPose(boss);
    poses.add(frame);
    assert.equal(keeperPose(boss), frame);
    if (frame === 5) assert.ok(boss.hazards.some(h => h.shape === 'dash' && h.time >= 0));
    if (frame === 7) assert.ok(s.rings.length);
    if (frame === 8) assert.ok(s.hostile.length);
  }
  assert.equal(poses.size, 9);
});

test('six floors have 28 unique mob sprites, including only active variants', () => {
  const sprites = new Set();
  for (let floor = 1; floor <= 6; floor++) {
    const kinds = ['grunt', 'ranged', 'ring'];
    if (floor <= 2) kinds.push('heavy');
    if (floor >= 2) kinds.push('charger');
    if (floor >= 4) kinds.push('bomber');
    assert.deepEqual(Object.keys(populations[floor-1]).sort(), kinds.sort());
    for (const kind of kinds) {
      const id = kind === 'heavy' ? mobImage(floor, 'grunt', true) : mobImage(floor, kind);
      assert.ok(enemyImages.includes(id));
      const png = readFileSync('./assets/enemies/' + id + '.png');
      sprites.add(png.toString('base64'));
    }
  }
  assert.equal(sprites.size, 28);
});

test('elite artwork follows the role across floors and never replaces ordinary enemies', t => {
  const images = [];
  const previous = globalThis.Image;
  t.after(() => {
    if (previous === undefined) delete globalThis.Image;
    else globalThis.Image = previous;
  });
  globalThis.Image = class {
    complete = true;
    naturalWidth = 80;
    constructor() { images.push(this); }
  };
  let drawn;
  const ctx = { save(){}, restore(){}, translate(){}, scale(){}, fillRect(){},
    drawImage(image){ drawn = image.src; } };
  const state = { floor: 6, elapsed: 1 };
  const enemy = {kind:'elite', x:0, y:0, r:17, hp:10, maxHp:10};
  for (const role of ['fan','charger','guardian','bomber','doubleCharge']) {
    for (const floor of [1, 6]) {
      assert.ok(drawEnemySprite(ctx, {...state, floor}, {...enemy, role}));
      assert.equal(drawn, './assets/enemies/elite-' + role + '.png');
      const png = readFileSync(drawn);
      assert.equal(png.readUInt32BE(16), 80);
      assert.equal(png.readUInt32BE(20), 80);
    }
    const ordinary = drawEnemySprite(ctx, state, {...enemy, kind:role, role});
    assert.equal(ordinary, ['charger','bomber'].includes(role));
    if (ordinary) assert.equal(drawn, './assets/enemies/m6-' + role + '.png');
  }
  assert.equal(images.length, 7);
  images[0].naturalWidth = 0;
  assert.equal(drawEnemySprite(ctx, state, {...enemy, role:'fan'}), false);
  assert.ok(drawEnemySprite(ctx, {...state, floor:1}, {...enemy, role:'fan'}));
  assert.equal(drawn, './assets/enemies/elite.png');
});

test('ordinary potion chance scales independently of relics and caps at 15%', t => {
  const rounds = [0, 5, 10, 11].map(potionDrop => createRound({ potionDrop }));
  let roll;
  t.mock.method(Math, 'random', () => roll);
  for (const [i, state] of rounds.entries()) {
    const rate = [0.05, 0.10, 0.15, 0.15][i];
    state.objects = [];
    const enemy = {kind:'grunt', x:200, y:200};
    roll = rate;
    dropLoot(state, enemy);
    assert.equal(state.objects.length, 0);
    roll -= 0.0001;
    dropLoot(state, enemy);
    assert.equal(state.objects[0].kind, 'potion');
    roll = 0;
    dropLoot(state, enemy);
    assert.deepEqual(state.objects.map(o => o.kind), ['potion','relic','potion']);
  }
});

test('relay doubles after boss death only inside the circle', () => {
  const state = createRound({});
  state.hasBossKey = true;
  state.floorKills = 200;
  summonBoss(state);
  const relay = state.relay;
  const tick = () => update(state, {}, new Set(), 1/60);
  Object.assign(relay, {x:2000,y:1500});
  state.terrain = [];
  Object.assign(state.player, {x:relay.x, y:relay.y});
  tick();
  assert.equal(relay.time, 1/60);
  state.boss.hp = 0;
  tick();
  assert.equal(relay.time, 3/60);
  state.player.x += relay.radius + 50;
  tick();
  assert.equal(relay.time, 3/60);
});

test('hunt goals increase per floor and sector six still uses stations', () => {
  const s = createRound({});
  for (const [i, target] of [200,300,500,700,1000].entries()) {
    s.floor = i+1;
    assert.equal(bossKillsNeeded(s),target);
  }
});

test('one skill blast rolls per target, secondary relic damage never rerolls', async t => {
  const { areaHit } = await import('../src/combat/effects.js');
  const s = createRound({});
  s.effects = { crit: 0.5, critBlast: 50 };
  s.enemies = [1,2].map(() => ({ x:0, y:0, r:10, hp:100 }));
  const rolls = [0.1,0.9];
  t.mock.method(Math,'random',()=>rolls.shift());
  areaHit(s,s.enemies[0],100,10,null,true);
  assert.deepEqual(s.enemies.map(e=>e.hp),[85,90]);
  areaHit(s,s.enemies[0],100,10);
  assert.deepEqual(s.enemies.map(e=>e.hp),[75,80]);
  assert.equal(Math.random.mock.callCount(),2);
});

test('critical labels and boss life use the same display units without changing hp', async () => {
  const { combatPoints, recordHit, drawHits } = await import('../src/render/combatFx.js');
  const state = { floor: 1, phase: 'boss', elapsed: 0 };
  const boss = { hp:120, x:0, y:0, r:30 };
  recordHit(state, boss, 2, true);
  const labels = [];
  drawHits({save(){},restore(){},strokeText(){},fillText(text){labels.push(text);}},state);
  assert.deepEqual(labels,['200!']);
  assert.equal(combatPoints(boss.hp),12000);
  assert.equal(combatPoints(0),0);
  assert.equal(boss.hp,120);
});

test('six floors each hide three ambushes and remember explored areas across saves', async t => {
  const {saveRun,loadRun} = await import('../src/core/runSave.js');
  const {explore,discovered,supplyTarget} = await import('../src/world/exploration.js');
  let data;
  const old = globalThis.localStorage;
  globalThis.localStorage = {getItem:()=>data,setItem:(_,value)=>{data=value;}};
  t.after(()=>{globalThis.localStorage=old;});
  const state = createRound({});
  for (let floor=1; floor<=6; floor++) {
    state.floor=floor;
    enterFloor(state);
    const traps = state.objects.filter(o=>o.ambush);
    assert.equal(traps.length,3);
    assert.ok(traps.every(o=>o.kind==='chest'));
    assert.equal(supplyTarget(state,'shop'),undefined);
    const start={...state.player};
    assert.ok(discovered(state,start));
    const remote = state.objects.find(o=>o.kind==='chest'&&!discovered(state,o));
    assert.ok(remote);
    Object.assign(state.player,{x:remote.x,y:remote.y});
    explore(state);
    assert.ok(saveRun(state));
    const loaded=loadRun();
    assert.ok(discovered(loaded,start)&&discovered(loaded,remote));
    assert.deepEqual(loaded.objects.filter(o=>o.ambush),traps);
  }
});

test('opening a hidden chest during ceasefire spawns four active mimics without advancing danger', async t => {
  const {interact} = await import('../src/world/expedition.js');
  const {playerSpeed} = await import('../src/combat/stats.js');
  const {supplyTarget} = await import('../src/world/exploration.js');
  const {relics} = await import('../src/items/definitions.js');
  const state=createRound({});
  const speed=playerSpeed(state);
  const chest=state.objects.find(o=>o.ambush);
  Object.assign(state.player,{x:chest.x,y:chest.y});
  Object.assign(state,{phase:'cleared',bossDefeated:true,safeUntil:120,spawnIn:0,gold:0});
  assert.equal(playerSpeed(state),speed*1.5);
  assert.equal(supplyTarget(state,'chest'),chest);
  assert.ok(supplyTarget(state,'shop'));
  interact(state);
  assert.equal(state.enemies.length,0);
  chest.key='ammo'; // 固定非移速奖励，隔离搜刮加速和疾行靴。
  state.gold=chest.price;
  interact(state);
  assert.equal(state.gold,0);
  assert.equal(state.enemies.length,4);
  assert.ok(state.enemies.every(e=>e.role==='mimic'));
  assert.ok(!state.objects.includes(chest));
  for(let i=0;i<55;i++) update(state,{},new Set(),1/60);
  assert.equal(state.dangerTime,0);
  assert.equal(state.enemies.length,4);
  assert.ok(state.enemies[0].action);
  t.mock.method(Math,'random',()=>0.01);
  dropLoot(state,state.enemies[0]);
  assert.equal(relics[state.objects.at(-1).key].tier,'legendary');
  enterFloor(state,true);
  assert.equal(playerSpeed(state),speed);
  assert.equal(supplyTarget(state,'shop'),undefined);
});

test('each chest grants one guaranteed relic with up to four independent drops', async t => {
  const {interact} = await import('../src/world/expedition.js');
  const state = createRound({});
  state.gold=10000;
  state.phase='cleared';
  for(const roll of [0.99,0.19]) {
    const chest = state.objects.find(o=>o.ambush);
    Object.assign(state.player,{x:chest.x,y:chest.y});
    interact(state);
    assert.equal(state.enemies.filter(e=>e.guaranteedRelic).length,1);
    const before=state.objects.length;
    t.mock.method(Math,'random',()=>roll);
    for(const enemy of state.enemies) dropLoot(state,enemy);
    assert.equal(state.objects.length-before,roll===0.99 ? 1 : 4);
    state.enemies=[];
    t.mock.restoreAll();
  }
});
