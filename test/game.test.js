import { advanceDanger } from '../src/danger.js';
import { scoutPose } from '../src/scout.js';
import { parts, palette } from '../src/data/scout.js';
import { printItem, recycle } from '../src/machines.js';
import { aimOffset, manualTarget, resetAim } from '../src/aim.js';
import { cast, skillPlan, updateSkills } from '../src/skills.js';
import { kits } from '../src/data/skills.js';
import { exchange, showExchange } from '../src/exchange.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createRound, spawnPosition, update } from '../src/combat.js';
import { buyWithCores, changeRelic, drawRelic, refreshShop, settleCores, supplyBudget } from '../src/economy.js';
import { dropLoot, enterFloor, interact } from '../src/expedition.js';
import { relics } from '../src/data/progression.js';
import { enemyActions, makeEnemy, updateHostile } from '../src/threats.js';
import { catalogEntries } from '../src/catalog.js';
import { campaign, difficulties, viewport, world } from '../src/data/balance.js';
import { draw } from '../src/render.js';
import { characters } from '../src/data/characters.js';
import { weaponTypes } from '../src/data/weapons.js';
import { forgeOptions, upgradeSkill, upgradeWeapon } from '../src/forge.js';
import { characterOffer, advanceLevels } from '../src/progression.js';
import { awaken, train, loadProgress, saveProgress } from '../src/save.js';
import { createWeapon, updateWeapons } from '../src/weapons.js';

const progress = { health: 0, damage: 0, speed: 0, points: 0, best: 0 };
const step = 1 / 60;
const noKeys = new Set();
test('scout poses follow movement, actual fire and repeated skill waves', () => {
  const state = createRound(progress);
  state.terrain = [];
  const sprite = state.scout;
  update(state, progress, new Set(['KeyA']), 0.05);
  assert.equal(scoutPose(sprite).facing, -1);
  assert.ok(sprite.stride > 0);
  assert.equal(cast(state, 'e'), false);
  assert.equal(sprite.pierce, -Infinity);
  state.aim = { x: 80, y: 0 };
  update(state, progress, noKeys, step);
  assert.equal(sprite.shot, sprite.time);
  assert.equal(sprite.stride, 0);
  assert.equal(cast(state, 'e'), true);
  assert.equal(scoutPose(sprite, { x: -10, y: 0 }).angle, 0);
  assert.equal(cast(state, 'r'), true);
  sprite.time += 0.41;
  updateSkills(state, 0.41);
  assert.equal(sprite.storm, sprite.time);
  enterFloor(state, true);
  assert.equal(state.scout.storm, -Infinity);
  update(state, progress, new Set(['KeyW']), step);
  assert.ok(state.scout.moving);
  assert.equal(createRound(progress, 'engineer').scout, null);
});

test('scout pixel layers use rectangular rows and known colors', () => {
  for (const rows of Object.values(parts)) {
    for (const row of rows) {
      assert.equal(row.length, rows[0].length);
      for (const pixel of row) assert.ok(pixel === '.' || palette[pixel]);
    }
  }
});
const enemyAt = (x, y, hp = 25) => ({ x, y, hp, r: 10, speed: 0, hitIn: 0, slowIn: 0 });

function approach(state, kind) {
  const obj = state.objects.find(item => item.kind === kind);
  state.player.x = obj.x;
  state.player.y = obj.y;
  return obj;
}

test('catalog covers all relics, attacks and active skills and printer exchange ratios', () => {
  assert.equal(catalogEntries('signature').length, 3);
  assert.equal(catalogEntries('skills').length, 6);
  const names = new Set();
  for (const category of ['common','rare','epic','legendary']) {
    const items = catalogEntries(category);
    assert.ok(items.length);
    for (const entry of items) {
      assert.equal(entry.tier, category);
      assert.ok(entry.source.includes('1:1'));
      names.add(entry.name);
    }
  }
  assert.equal(names.size, catalogEntries('all').length);
});

test('choosing relaxed after nightmare resets the time scaling and retains gear', () => {
  const state = createRound(progress, 'scout', difficulties.nightmare);
  state.floor = 6;
  state.elapsed = state.cycleTime = 360;
  changeRelic(state, 'gear');
  enterFloor(state, true);
  approach(state, 'exit');
  interact(state, { nextDifficulty: difficulties.relaxed });
  assert.equal(state.elapsed, 360);
  assert.equal(state.cycleTime, 0);
  assert.equal(state.relics.get('gear'), 1);
  assert.equal(state.difficulty, difficulties.relaxed);
  assert.equal(makeEnemy(state, state.player, 'grunt').hp, 1);
});

test('six bosses, safe rest areas and a player-selected second cycle', () => {
  const state = createRound(progress);
  assert.equal(campaign.floors.length, 6);
  for (let floor = 1; floor <= campaign.floors.length; floor++) {
    assert.equal(state.floor, floor);
    const fixtures = state.objects.filter(item => ['chest', 'shop'].includes(item.kind));
    const gate = approach(state, 'gate');
    interact(state);
    assert.equal(state.phase, 'boss');
    state.boss.fireIn = 0;
    update(state, progress, noKeys, step);
    assert.ok(state.hostile.length > 0);
    state.boss.hp = 0;
    update(state, progress, noKeys, step);
    assert.equal(state.phase, 'boss');
    const charge = state.relay.time;
    state.player.x = gate.x < world.width / 2 ? world.width - 100 : 100;
    update(state, progress, noKeys, step);
    assert.equal(state.relay.time, charge);
    state.player.x = gate.x;
    state.player.y = gate.y;
    state.relay.time = state.relay.needed - step / 2;
    update(state, progress, noKeys, step);
    assert.equal(state.phase, 'cleared');
    assert.equal(state.hostile.length, 0);
    const time = state.cycleTime;
    const xp = state.xp;
    assert.ok(state.floorGold >= supplyBudget(state));
    update(state, progress, noKeys, 2);
    assert.equal(state.xp, xp);
    assert.ok(Math.abs(state.cycleTime - time - 0.8) < 1e-8);
    assert.ok(state.enemies.length > 0);
    assert.deepEqual(state.objects.filter(item => ['chest', 'shop'].includes(item.kind)), fixtures);
    const camp = approach(state, 'camp');
    assert.equal(camp.x, gate.x);
    interact(state);
    assert.equal(state.phase, 'rest');
    const elapsed = state.elapsed;
    update(state, progress, noKeys, 60);
    assert.equal(state.elapsed, elapsed);
    state.player.hp = 40;
    approach(state, 'heal');
    const gold = state.gold;
    interact(state);
    assert.equal(state.player.hp, 65);
    assert.equal(state.gold, gold - 10);
    approach(state, 'exit');
    if (floor === campaign.floors.length) {
      assert.equal(interact(state), 'chooseDifficulty');
      assert.equal(state.phase, 'rest');
      interact(state, { nextDifficulty: difficulties.hard });
    } else interact(state);
  }
  assert.equal(state.cycle, 2);
  assert.equal(state.cycleTime, 0);
  assert.equal(state.difficulty, difficulties.hard);
  assert.equal(state.floor, 1);
  assert.ok(makeEnemy(state, state.player, 'grunt').hp > 1);
});

test('the final boss adds a half-health volley and an unavoidable enrage pulse', () => {
  const state = createRound(progress);
  state.floor = 6;
  enterFloor(state);
  approach(state, 'gate');
  interact(state);
  const boss = state.boss;
  const check = campaign.bossChecks[6];
  assert.equal(boss.maxHp, 4800);
  boss.fireIn = 0;
  enemyActions(state, boss, step);
  const openingVolley = state.hostile.length;
  boss.hp = boss.maxHp * 0.49;
  boss.fireIn = 0;
  enemyActions(state, boss, step);
  assert.equal(state.hostile.length - openingVolley, openingVolley + 2);
  boss.age = check.seconds;
  boss.pulseIn = step / 2;
  const health = state.player.hp;
  update(state, progress, noKeys, step);
  assert.equal(state.incoming, check.pulseDamage);
  assert.equal(state.player.hp, health - check.pulseDamage);
  assert.ok(boss.bossPower > check.power);
});

test('free recycler and reusable printer preserve tier, prioritize scrap and require consent for random input', () => {
  const state = createRound(progress);
  const machine = approach(state, 'scrapper');
  changeRelic(state, 'gear', 3);
  changeRelic(state, 'barrel');
  assert.ok(recycle(state, machine, 'gear'));
  assert.ok(recycle(state, machine, 'barrel'));
  assert.equal(state.shards.legendary, 1);
  assert.equal(state.shards.common, 1);
  const printer = approach(state, 'printer');
  printer.key = 'ammo';
  assert.equal(recycle(state, machine, 'gear'), false);
  interact(state);
  assert.equal(state.shards.common, 0);
  assert.equal(state.relics.get('gear'), 2);
  assert.equal(interact(state), printer);
  assert.equal(printItem(state, printer), false);
  assert.ok(printItem(state, printer, true));
  assert.ok(printItem(state, printer, true));
  assert.equal(printItem(state, printer, true), false);
  assert.equal(state.effects.haste, 0.15);
  assert.equal(state.effects.power, 0.15);
  assert.equal(state.shards.legendary, 1);
  assert.equal(state.cores, 0);
  assert.equal(state.gold, 0);
});

test('ground pickup requires interaction and gold purchase consumes one group', () => {
  const state = createRound(progress);
  state.objects.push({ kind: 'relic', key: 'gear', x: state.player.x, y: state.player.y });
  const obj = approach(state, 'relic');
  update(state, progress, noKeys, step);
  assert.equal(state.relicCount, 0);
  interact(state);
  assert.equal(state.relics.get(obj.key), 1);
  const shop = approach(state, 'shop');
  interact(state);
  assert.equal(state.relicCount, 1);
  state.gold = shop.price;
  interact(state);
  assert.equal(state.gold, 0);
  assert.equal(state.relicCount, 2);
  assert.ok(!state.objects.some(item => item.group === shop.group));
  assert.equal(state.objects.filter(item => item.kind === 'shop').length, 15);
});

test('trap warns before spawning and elites drop loot', () => {
  const state = createRound(progress);
  state.spawnIn = state.ringIn = state.eliteIn = 0;
  update(state, progress, noKeys, step);
  assert.ok(state.trap);
  const elite = state.enemies.find(enemy => enemy.kind === 'elite');
  const before = state.objects.length;
  elite.hp = 0;
  state.trap.time = 0;
  update(state, progress, noKeys, step);
  assert.equal(state.objects.length, before + 1);
  const loot = approach(state, 'relic');
  const gold = state.gold;
  interact(state);
  assert.equal(state.gold, gold);
  assert.equal(state.relics.get(loot.key), 1);
  assert.equal(state.enemies.filter(enemy => enemy.kind === 'ring').length, 23);
});

test('each character draws two distinct choices and can mix talents across levels', () => {
  for (const id of Object.keys(characters)) {
    for (let combination = 0; combination < 8; combination++) {
      const state = createRound(progress, id);
      assert.equal(characterOffer(state), undefined);
      for (const [row, level] of [5, 15, 30].entries()) {
        state.level = level - 1;
        state.xp = state.xpNeeded;
        const talent = advanceLevels(state, { relicBuild: false });
        assert.equal(talent.choices.length, 2);
        assert.notEqual(talent.choices[0].label, talent.choices[1].label);
        assert.equal(characterOffer(state), talent);
        assert.equal(advanceLevels(state), talent);
        const choice = talent.choices[Math.floor(combination / 2 ** row) % 2];
        choice.apply();
        choice.apply();
        assert.equal(characterOffer(state), undefined);
        assert.equal(state.relicCount, 0);
        assert.equal(state.xp, 0);
        assert.equal(state.level, level);
      }
      assert.equal(state.picks.length, 3);
      state.enemies.push(enemyAt(state.player.x + 80, state.player.y, 1000));
      for (let frame = 0; frame < 90; frame++) update(state, progress, noKeys, step);
      assert.ok(Number.isFinite(state.enemies[0].hp), id);
    }
    assert.equal(createRound(progress, id).picks.length, 0);
  }
});

test('each hero has one exclusive basic attack and no secondary pickups', () => {
  const starters = Object.values(characters).map(hero => hero.attack);
  assert.equal(new Set(starters).size, 6);
  assert.deepEqual(starters.sort(), Object.keys(weaponTypes).sort());
  for (const id of Object.keys(characters)) {
    const state = createRound(progress, id);
    assert.deepEqual(Object.keys(state.weapons), [characters[id].attack]);
    assert.ok(!state.objects.some(o => o.kind === 'weapon'));
  }
});

test('starter weapons apply their signature attacks', t => {
  function attack(id) {
    const state = createRound(progress, id);
    const { x, y } = state.player;
    state.enemies = [enemyAt(x + 60, y), enemyAt(x + 100, y), enemyAt(x - 120, y)];
    state.effects.crit = 0;
    state.spawnIn = 10;
    update(state, progress, noKeys, step);
    return state;
  }
  const shooter = attack('scout');
  assert.equal(shooter.weapons.rifle.pending, 2);
  const bomber = attack('bomber');
  const engineer = attack('engineer');
  for (let i = 0; i < 12; i++) {
    update(bomber, progress, noKeys, step);
    update(engineer, progress, noKeys, step);
  }
  assert.equal(bomber.echoes.length, 1);
  assert.ok(engineer.enemies[1].hp < 25);
  const mage = attack('mage');
  assert.equal(mage.bullets[0].type.slowDuration, 2);
  mage.weapons.prism.readyIn = 0;
  updateWeapons(mage, progress, step);
  assert.equal(mage.bullets.at(-1).type.slowDuration, 0);
  const warrior = attack('berserker');
  assert.ok(warrior.enemies[0].hp < 25);
  assert.equal(warrior.enemies[2].hp, 25);
  t.mock.method(Math, 'random', () => 0.99);
  const gambler = attack('gambler');
  assert.equal(gambler.bullets[0].type.roll, 6);
  assert.ok(gambler.bullets[0].type.blastRadius > 0);
});

test('shooter can combine rapid fire, splitting and critical volley when all three talents appear', t => {
  const state = createRound(progress);
  for (const [index, level] of [5, 15, 30].entries()) {
    state.level = level;
    t.mock.method(Math, 'random', () => index / 4);
    characterOffer(state).choices[0].apply();
  }
  assert.equal(state.effects.crit, 0.25);
  assert.equal(state.effects.split, 0.4);
  state.enemies.push(enemyAt(state.player.x + 80, state.player.y));
  updateWeapons(state, progress, step);
  assert.equal(state.weapons.rifle.pending, 3);
  assert.equal(state.weapons.rifle.readyIn, weaponTypes.rifle.interval / (1.15 * 1.3));
  assert.equal(createRound(progress).effects.bursts, undefined);
});

test('ordinary levels advance without raising health or healing', () => {
  const state = createRound(progress);
  const { x, y } = state.player;
  assert.deepEqual(Object.keys(state.weapons), ['rifle']);
  update(state, progress, new Set(['KeyD']), step);
  assert.ok(state.player.x > x);
  state.spawnIn = 1000;
  state.enemies.push(enemyAt(x + 50, y, 1));
  for (let i = 0; i < 15; i++) update(state, progress, noKeys, step);
  assert.equal(state.kills, 1);

  assert.equal(state.xp, 1);
  state.player.hp = 60;
  state.enemies = Array.from({ length: 9 }, () => enemyAt(x + 400, y, 0));
  update(state, progress, noKeys, step);
  assert.equal(advanceLevels(state), undefined);
  assert.equal(state.level, 2);
  assert.equal(state.player.maxHp, 101);
  assert.equal(state.player.hp, 60);
  assert.equal(state.weapons.rifle.level, 1);
  assert.equal(state.relicCount, 0);
});

test('a large experience award stops exactly at each talent level', () => {
  const state = createRound(progress);
  state.xp = 1200;
  for (const level of [5, 15, 30]) {
    const talent = advanceLevels(state, { relicBuild: false });
    assert.equal(state.level, level);
    talent.choices[0].apply();
  }
  assert.equal(advanceLevels(state), undefined);
  assert.equal(state.picks.length, 3);
  assert.equal(state.relicCount, 0);
  assert.ok(state.xp < state.xpNeeded);
});

test('forge charges once per level, requires rest and locks the selected evolution', () => {
  const state = createRound(progress);
  const weapon = state.weapons.rifle;
  state.gold = 125;
  assert.equal(upgradeWeapon(state, 'rifle', null), false);
  enterFloor(state, true);
  assert.ok(!state.objects.some(item => item.kind === 'forge'));
  assert.ok(upgradeWeapon(state, 'rifle', null));
  assert.equal(forgeOptions(weapon).length, 2);
  assert.ok(upgradeWeapon(state, 'rifle', 'spread'));
  assert.equal(upgradeWeapon(state, 'rifle', 'heavy'), false);
  assert.ok(upgradeWeapon(state, 'rifle', 'spread'));
  state.gold--;
  assert.equal(upgradeWeapon(state, 'rifle', 'spread'), false);
  state.gold++;
  assert.ok(upgradeWeapon(state, 'rifle', 'spread'));
  assert.equal(weapon.level, 5);
  assert.equal(state.gold, 0);
  assert.deepEqual(forgeOptions(weapon), []);
  enterFloor(state);
  assert.equal(weapon.branch, 'spread');
  state.enemies = [enemyAt(state.player.x + 45, state.player.y)];
  updateWeapons(state, progress, step);
  assert.deepEqual(state.bullets.map(bullet => bullet.damage), [1.875, 1.875, 1.875, 1.875]);
});

test('awakened heavy attacks hit harder every other round and shock nearby enemies', () => {
  const state = createRound(progress);
  state.effects.crit = 0;
  state.weapons = { rifle: { ...createWeapon(), level: 5, branch: 'heavy' } };
  const { x, y } = state.player;
  state.enemies = [enemyAt(x + 40, y), enemyAt(x + 40, y + 50)];
  state.spawnIn = 99;
  for (let i = 0; i < 65; i++) update(state, progress, noKeys, step);
  assert.ok(state.enemies[0].hp < 20);
  assert.ok(state.enemies[1].hp < 25);
});

test('basic attack damage comes from the build rather than character level', t => {
  const state = createRound(progress);
  state.level = 11;
  state.weapons = { rifle: createWeapon() };
  changeRelic(state, 'barrel');
  changeRelic(state, 'repeater', 4);
  t.mock.method(Math, 'random', () => 0.99);
  state.enemies = [enemyAt(state.player.x + 120, state.player.y)];
  updateWeapons(state, progress, step);
  assert.deepEqual(state.bullets.map(bullet => bullet.damage), [1, 0.25]);
  for (let i = 0; i < 3; i++) updateWeapons(state, progress, 0.1);
  assert.equal(state.bullets.length, 8);
  assert.equal(state.bullets[6].damage, 0.7);
});

test('camera stays centered at the corner and all four spawn directions remain open', () => {
  const state = createRound(progress);
  const player = state.player;
  assert.equal(player.x, world.width / 2);
  player.x = player.y = player.r;
  update(state, progress, new Set(['KeyA', 'KeyW']), step);
  assert.equal(player.x, player.r);
  assert.equal(player.y, player.r);
  let translation;
  const ctx = new Proxy({
    measureText(text) { return { width: text.length * 13 }; },
    translate(x, y) { translation ??= { x, y }; }
  }, { get: (target, key) => target[key] ?? (() => {}) });
  draw(ctx, state);
  assert.equal(player.x + translation.x, viewport.width / 2);
  assert.equal(player.y + translation.y, viewport.height / 2);
  const positions = [0, 1, 2, 3].map(edge => {
    const rolls = [edge / 4, 0.5];
    return spawnPosition(player, 10, () => rolls.shift());
  });
  assert.ok(positions[0].x < player.x - viewport.width / 2);
  assert.ok(positions[1].x > player.x + viewport.width / 2);
  assert.ok(positions[2].y < player.y - viewport.height / 2);
  assert.ok(positions[3].y > player.y + viewport.height / 2);
});

test('enemies can attack through the boundary and bullets can kill outside it', () => {
  const state = createRound(progress);
  state.spawnIn = 100;
  state.player.x = state.player.r;
  state.weapons = {};
  const attacker = enemyAt(-30, state.player.y);
  attacker.speed = 90;
  state.enemies = [attacker];
  for (let i = 0; i < 25; i++) update(state, progress, noKeys, step);
  assert.ok(attacker.x > 0);
  assert.ok(state.player.hp < state.player.maxHp);
  state.enemies = [enemyAt(-100, state.player.y + 160, 1)];
  state.weapons.rifle = createWeapon();
  for (let i = 0; i < 30; i++) update(state, progress, noKeys, step);
  assert.equal(state.kills, 1);
  assert.equal(state.xp, 1);
});

test('continues to spawn stronger enemies beyond three minutes', () => {
  const state = createRound(progress);
  state.elapsed = 199;
  state.cycleTime = 199;
  state.spawnIn = 0;
  update(state, progress, noKeys, step);
  assert.ok(state.elapsed > 199);
  assert.ok(state.enemies[0].hp > 1);
});

test('new characters and weapons can use existing behaviors through configuration', () => {
  characters.test = { ...characters.scout, maxHp: 125, attack: 'testPulse' };
  weaponTypes.testPulse = { ...weaponTypes.axe, damage: 5, radius: 150 };
  try {
    const state = createRound(progress, 'test');
    state.effects.crit = 0;
    assert.equal(state.player.hp, 125);
    assert.deepEqual(Object.keys(state.weapons), ['testPulse']);
    const target = enemyAt(state.player.x + 140, state.player.y);
    state.enemies = [target];
    updateWeapons(state, progress, step);
    assert.equal(target.hp, 20);
    assert.equal(state.rings[0].radius, 150);
  } finally {
    delete characters.test;
    delete weaponTypes.testPulse;
  }
});

test('restores permanent upgrades on a fresh round and tolerates invalid saves', () => {
  const stored = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value) }
  });
  try {
    assert.equal(loadProgress().heroes.scout.health, 0);
    assert.equal(saveProgress({ ...progress, health: 1, points: 4, best: 199 }), true);
    const restored = loadProgress();
    assert.equal(restored.points, 4);
    assert.equal(restored.best, 199);
    assert.equal(createRound(restored).player.hp, 110);
    assert.equal(restored.heroes.mage.health, 1);
    restored.points = 30;
    assert.ok(train(restored, 'mage', 'health'));
    assert.equal(restored.heroes.scout.health, 1);
    assert.equal(restored.heroes.mage.health, 2);
    assert.ok(awaken(restored, 'mage', 1));
    assert.ok(awaken(restored, 'mage', 2));
    assert.equal(restored.points, 1);
    assert.equal(awaken(restored, 'mage', 0), false);
    assert.ok(awaken(restored, 'mage', 1));
    saveProgress(restored);
    assert.deepEqual(loadProgress(), restored);
    assert.equal(createRound(loadProgress(), 'mage').effects.longFreeze, 1);
    for (const key of stored.keys()) stored.set(key, '{');
    assert.equal(loadProgress().heroes.scout.health, 0);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

test('map fixtures stay put, chests cost gold once and map shops use triangles', () => {
  const state = createRound(progress);
  const chests = state.objects.filter(item => item.kind === 'chest');
  assert.equal(chests.length, 18);
  const chest = approach(state, 'chest');
  state.gold = chest.price - 1;
  interact(state);
  assert.equal(state.relicCount, 0);
  assert.ok(state.objects.includes(chest));
  state.gold++;
  interact(state);
  interact(state);
  assert.equal(state.gold, 0);
  assert.equal(state.relics.get(chest.key), 1);
  for (let n = 0; n < 600; n++) update(state, progress, noKeys, step);
  assert.deepEqual(state.objects.filter(item => item.kind === 'chest'), chests.slice(1));
  {
    const shops = state.objects.filter(item => item.kind === 'shop');
    assert.equal(shops.length, 18);
    const group = shops.filter(item => item.group === shops[0].group);
    assert.equal(group.length, 3);
    assert.equal(new Set(group.map(o => o.key)).size, 3);
    const [top, left, right] = group;
    assert.ok(top.y < left.y && left.y === right.y && left.x < top.x && top.x < right.x);
  }
});

test('first floor rarity curve is independent of item counts', t => {
  const state = createRound(progress, 'scout');
  let roll;
  t.mock.method(Math, 'random', () => roll);
  const counts = {};
  for (let i = 0; i < 1000; i++) {
    roll = (i + 0.5) / 1000;
    const tier = relics[drawRelic(state)].tier;
    counts[tier] = (counts[tier] ?? 0) + 1;
  }
  assert.deepEqual(counts, { common: 750, rare: 210, epic: 35, legendary: 5 });
});

test('cover protects against crossing shots and keeps the player outside', () => {
  const state = createRound(progress);
  assert.ok(state.terrain.length);
  const { x, y, r } = state.player;
  state.terrain = [{ x: x + r + 40, y, r: 40 }];
  state.hostile = [{ x: x + 150, y, vx: -150, vy: 0, life: 3, damage: 20 }];
  state.incoming = 0;
  updateHostile(state, 1);
  assert.equal(state.hostile.length, 0);
  assert.equal(state.incoming, 0);
  update(state, progress, new Set(['KeyD']), step);
  assert.equal(state.player.x, x);
});

test('lightning locks onto the old position and leaves enough time to walk away', () => {
  for (const dodge of [false, true]) {
    const state = createRound(progress);
    state.spawnIn = 30;
    for (let i = 0; i < 365; i++) update(state, progress, noKeys, step);
    assert.ok(state.lightning);
    assert.equal(state.player.hp, state.player.maxHp);
    const keys = dodge ? new Set(['KeyD']) : noKeys;
    for (let i = 0; i < 90; i++) update(state, progress, keys, step);
    assert.equal(state.lightning, null);
    assert.equal(state.player.hp, state.player.maxHp - (dodge ? 0 : 25));
  }
});

test('upgrade stalls use tiered costs and any mix of matching materials', () => {
  for (const [lower, key, tier] of [['common', 'gear', 'rare'], ['rare', 'armor', 'epic'], ['epic', 'charge', 'legendary']]) {
    const cost = campaign.upgradeCost[lower];
    for (let count = 0; count <= cost; count++) {
      const state = createRound(progress);
      enterFloor(state, true);
      const item = state.objects.find(obj => obj.kind === 'exchange' && obj.lower === lower);
      assert.equal(relics[item.key].tier, tier);
      state.shards[lower] = cost - count;
      changeRelic(state, key, count);
      changeRelic(state, 'barrel', 6);
      assert.equal(exchange(state, item, new Map([['barrel', 6]]), 0), false);
      assert.equal(exchange(state, item, new Map([[key, 7]]), 0), false);
      assert.equal(exchange(state, item, new Map(), cost - 1), false);
      assert.equal(state.relicCount, count + 6);
      const selection = new Map(count ? [[key, count]] : []);
      assert.ok(exchange(state, item, selection, cost - count));
      assert.equal(item.bought, 1);
      assert.equal(state.shards[lower], 0);
      assert.equal(state.relics.has(key), false);
      assert.equal(state.relicCount, 7);
      assert.equal(state.gold, 0);
    }
  }
});

test('exchange menu changes nothing until confirmation', () => {
  const state = createRound(progress);
  enterFloor(state, true);
  const item = approach(state, 'exchange');
  assert.equal(interact(state), item);
  changeRelic(state, 'gear');
  changeRelic(state, 'ammo');
  state.shards.common = 1;
  let options;
  showExchange(state, item, (mode, title, description, entries) => { options = entries; }, () => {});
  for (const i of [0, 1, 2]) options[i].select();
  assert.equal(state.relicCount, 2);
  assert.equal(state.shards.common, 1);
  options.find(o => o.label === '确认兑换').select();
  assert.equal(state.shards.common, 0);
  assert.equal(state.relicCount, 1);
  assert.equal(state.effects.haste, 0.15);
  assert.equal(state.effects.power, 0);
});

test('each sector has one independent shop and three chests, with early loot near spawn', () => {
  for (let round = 0; round < 20; round++) {
    const state = createRound(progress);
    const nearby = state.objects.filter(obj => Math.hypot(obj.x - state.player.x, obj.y - state.player.y) <= 480);
    assert.ok(!state.objects.some(obj => obj.kind === 'weapon'));
    assert.ok(nearby.some(obj => obj.kind === 'chest'));
    assert.equal(state.objects.filter(obj => obj.kind === 'scrapper').length, 3);
    assert.equal(new Set(state.objects.filter(obj => obj.kind === 'printer').map(obj => obj.key)).size, 6);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const objects = state.objects.filter(o => Math.floor(o.x * 3 / world.width) === col && Math.floor(o.y * 2 / world.height) === row);
        assert.equal(objects.filter(o => o.kind === 'chest').length, 3);
        assert.equal(new Set(objects.filter(o => o.kind === 'shop').map(o => o.group)).size, 1);
      }
    }
  }
});

test('enemy health doubles every three fighting minutes and growth pauses in rest', () => {
  const state = createRound(progress);
  for (const time of [0, 180, 360]) {
    state.cycleTime = time;
    assert.equal(makeEnemy(state, state.player, 'elite').hp, 20 * 2 ** (time / 180));
  }
  state.level = 5;
  characterOffer(state).choices[0].apply();
  assert.equal(state.surge, 12);
  enterFloor(state, true);
  update(state, progress, noKeys, 60);
  assert.equal(state.surge, 12);
  assert.equal(state.cycleTime, 360);
  enterFloor(state);
  update(state, progress, noKeys, 1);
  assert.equal(state.surge, 11);
});

test('all twelve active abilities deal damage and enforce phase and cooldown checks', () => {
  for (const id of Object.keys(characters)) {
    for (const key of ['e', 'r']) {
      const state = createRound(progress, id);
      const enemy = enemyAt(state.player.x + 60, state.player.y, 500);
      state.enemies = [enemy];
      assert.ok(cast(state, key));
      assert.equal(cast(state, key), false);
      assert.equal(state.cooldowns[key], kits[id][key].cd);
      updateSkills(state, 4);
      assert.equal(state.waves.length, 0);
      assert.ok(enemy.hp < 500, id + key);
      updateSkills(state, 30);
      assert.equal(state.cooldowns[key], 0);
      enterFloor(state, true);
      assert.equal(cast(state, key), false);
      state.phase = 'cleared';
      state.enemies = [enemyAt(state.player.x + 60, state.player.y, 500)];
      assert.equal(cast(state, key), true);
    }
  }
});

test('all awakening options can be equipped separately, traits never leak to other characters', () => {
  for (const id of Object.keys(characters)) {
    const save = loadProgress();
    save.points = 36;
    for (let i = 0; i < 3; i++) {
      assert.ok(awaken(save, id, i));
      const state = createRound(save, id);
      assert.equal(state.trait, kits[id].traits[i]);
      assert.equal(createRound(save, id === 'mage' ? 'scout' : 'mage').trait, undefined);
      state.enemies = [enemyAt(state.player.x + 90, state.player.y, 1000)];
      cast(state, 'r');
      cast(state, 'e');
      for (let frame = 0; frame < 20; frame++) update(state, save, noKeys, step);
      assert.ok(Number.isFinite(state.enemies[0].hp));
    }
  }
});

test('skill forge, cooldown relics and direct damage lifesteal work together', () => {
  const save = loadProgress();
  save.points = 18;
  for (const key of ['health', 'speed', 'haste', 'damage', 'lifesteal', 'defense']) assert.ok(train(save, 'scout', key));
  const state = createRound(save);
  assert.equal(state.effects.defense, 0.03);
  assert.equal(state.effects.haste, 0.2);
  assert.equal(state.effects.speed, 0.05);
  assert.equal(state.player.hp, 110);
  assert.equal(cast(state, 'e'), false);
  assert.equal(state.cooldowns.e, 0);
  enterFloor(state, true);
  state.gold = 110;
  for (let i = 0; i < 3; i++) assert.ok(upgradeSkill(state, 'e'));
  assert.equal(upgradeSkill(state, 'e'), false);
  assert.equal(state.gold, 0);
  assert.equal(state.skillLevels.r, 1);
  enterFloor(state);
  changeRelic(state, 'coolant');
  state.enemies = [enemyAt(state.player.x + 60, state.player.y, 100)];
  state.player.hp = 60;
  cast(state, 'e');
  assert.equal(state.cooldowns.e, 5 / (1 + 0.1 + 3 * 0.15));
  assert.ok(state.player.hp > 60);
  assert.ok(state.enemies[0].hp < 71);
});

test('manual basic attacks use canvas scale, track the camera and revert between shots', () => {
  const s = createRound(progress);
  s.aim = aimOffset({ left: 80, top: 10, width: 480, height: 270 }, 440, 145);
  assert.deepEqual(s.aim, { x: 240, y: 0 });
  s.player.x += 50;
  assert.equal(manualTarget(s).x, s.player.x + 240);
  s.enemies = [enemyAt(s.player.x - 50, s.player.y)];
  updateWeapons(s, progress, step);
  assert.ok(s.bullets[0].vx > 0);
  resetAim(s);
  updateWeapons(s, progress, 0.1);
  assert.ok(s.bullets[1].vx < 0);
});

test('manual melee aims independently of cursor distance and skill lines ignore enemies behind', () => {
  for (const id of ['berserker', 'scout']) {
    const state = createRound(progress, id);
    const { x, y } = state.player;
    state.aim = { x: 450, y: 0 };
    state.enemies = [enemyAt(x - 40, y), enemyAt(x + 100, y)];
    if (id === 'scout') cast(state, 'e');
    else updateWeapons(state, progress, step);
    assert.equal(state.enemies[0].hp, 25);
    assert.ok(state.enemies[1].hp < 25);
  }
});

test('manual ground skills use the clamped preview, self effects stay centered', () => {
  const state = createRound(progress, 'bomber');
  state.aim = { x: 450, y: 0 };
  const plan = skillPlan(state, 'e');
  assert.equal(plan.x, state.player.x + 360);
  assert.equal(skillPlan(state, 'r').x, state.player.x);
  assert.ok(cast(state, 'e'));
  assert.equal(state.rings[0].x, plan.x);
  assert.equal(state.rings[0].radius, plan.radius);
  state.preview = 'r';
  enterFloor(state, true);
  assert.equal(state.preview, null);
  assert.equal(state.aim, null);
});

test('danger advances from spawn across floors without forced boss or diminishing payouts', () => {
  const state = createRound(progress);
  state.cycleTime = 59.99;
  update(state, progress, noKeys, step);
  assert.equal(state.danger, 1);
  state.cycleTime = 360;
  advanceDanger(state);
  const shooter = makeEnemy(state, state.player, 'ranged');
  shooter.fireIn = 0;
  enemyActions(state, shooter, step);
  assert.equal(state.hostile.length, 3);
  assert.ok(makeEnemy(state, state.player, 'elite').enhanced);
  state.enemies = Array.from({length: 10}, () => enemyAt(state.player.x + 100, state.player.y, 0));
  state.kills = 2000;
  update(state, progress, noKeys, step);
  assert.equal(state.gold, 12);
  assert.equal(state.xp, 10);
  assert.equal(state.phase, 'explore');
  assert.equal(state.danger, 6);
  assert.equal(approach(state, 'chest').price, campaign.chestPrice);
  enterFloor(state, true);
  state.gold = 41;
  approach(state, 'exit');
  interact(state);
  assert.equal(state.gold, 0);
  assert.equal(state.xp, 30);
  assert.equal(state.danger, 6);
  assert.ok(approach(state, 'chest').price > campaign.chestPrice);
});

test('elite core cap resets across floors and does not reduce loot', t => {
  const state = createRound(progress);
  const elite = makeEnemy(state, state.player, 'elite');
  t.mock.method(Math, 'random', () => 0.99);
  const before = state.objects.length;
  for (let i = 0; i < 12; i++) dropLoot(state, elite);
  assert.equal(state.objects.length, before + 12);
  assert.equal(state.cores, 5);
  enterFloor(state, true);
  assert.equal(state.cores, 5);
  approach(state, 'exit');
  interact(state);
  assert.equal(state.danger, 0);
  assert.equal(state.eliteKills, 0);
  assert.equal(state.cores, 5);
});

test('padding drops become less common at five copies without changing the loot tier', t => {
  const state = createRound(progress);
  const elite = makeEnemy(state, state.player, 'elite');
  const common = Object.keys(relics).filter(key => relics[key].tier === 'common');
  const paddingRoll = (common.indexOf('padding') + 0.5) / common.length;
  let rolls;
  t.mock.method(Math, 'random', () => rolls.shift());
  changeRelic(state, 'padding', 4);
  rolls = [0, paddingRoll];
  dropLoot(state, elite);
  assert.equal(state.objects.at(-1).key, 'padding');
  changeRelic(state, 'padding');
  rolls = [0, paddingRoll, 0.8, 0];
  dropLoot(state, elite);
  assert.equal(state.objects.at(-1).key, 'capacitor');
  rolls = [0, paddingRoll, 0.2];
  dropLoot(state, elite);
  assert.equal(state.objects.at(-1).key, 'padding');
  rolls = [0, paddingRoll];
  assert.equal(drawRelic(state), 'padding');
});

test('padding copies past five add only one percent multiplicative mitigation each', () => {
  for (const [copies, damage] of [[5, 62], [10, 59]]) {
    const state = createRound(progress);
    changeRelic(state, 'padding', copies);
    const { x, y, hp } = state.player;
    state.hostile.push({ x, y, vx: 0, vy: 0, damage: 80, life: 1 });
    update(state, progress, noKeys, step);
    assert.equal(state.player.hp, hp - damage);
  }
});

test('five-item core store doubles rerolls, leaves sold slots alone and settles balance once', () => {
  const state = createRound(progress);
  enterFloor(state, true);
  assert.equal(interactAtShop(), 'cores');
  function interactAtShop() {
    approach(state, 'cores');
    return interact(state);
  }
  const [item] = state.coreStock;
  assert.equal(state.coreStock.length, 5);
  assert.equal(refreshShop(state), false);
  assert.equal(buyWithCores(state, item), false);
  state.cores = 10;
  assert.ok(buyWithCores(state, item));
  assert.equal(state.cores, 8);
  assert.equal(buyWithCores(state, item), false);
  const old = state.coreStock.map(o => o.key);
  assert.ok(refreshShop(state));
  assert.ok(state.coreStock.slice(1).every(o => !old.includes(o.key)));
  assert.ok(refreshShop(state));
  assert.equal(state.refreshCost, 4);
  assert.equal(state.cores, 5);
  assert.equal(state.coreStock[0], item);
  assert.equal(item.sold, true);
  const save = { points: 10 };
  assert.equal(settleCores(state, save), 5);
  assert.equal(settleCores(state, save), 0);
  assert.equal(save.points, 15);
});

test('relic chance stacks add up to a guaranteed E echo and removing one restores the odds', t => {
  const state = createRound(progress, 'scout');
  state.level = 29;
  state.enemies = [enemyAt(state.player.x + 50, state.player.y, 100)];
  t.mock.method(Math, 'random', () => 0.99);
  changeRelic(state, 'relay', 4);
  assert.ok(cast(state, 'e'));
  assert.equal(state.waves.length, 1);
  updateSkills(state, 6);
  assert.equal(state.enemies[0].hp, 80);
  changeRelic(state, 'relay', -1);
  assert.ok(cast(state, 'e'));
  assert.equal(state.waves.length, 0);
  assert.equal(state.enemies[0].hp, 70);
});

test('converted talents are tradeable relics with lower stackable effects', () => {
  const state = createRound(progress, 'scout');
  const effects = [
    ['linkage', 'linkR', 1], ['aftershock', 'echo', 0.18],
    ['satellite', 'satellites', 1], ['surprise', 'surprise', 0.05]
  ];
  for (const [key, stat, value] of effects) {
    const item = relics[key];
    assert.ok(catalogEntries(item.tier).some(entry => entry.name === item.name));
    changeRelic(state, key, 2);
    assert.equal(state.effects[stat], value * 2);
    changeRelic(state, key, -1);
    assert.equal(state.effects[stat], value);
  }
  assert.ok(cast(state, 'r'));
  const oldCooldown = state.cooldowns.r;
  state.enemies = [enemyAt(state.player.x + 100, state.player.y)];
  assert.ok(cast(state, 'e'));
  assert.equal(state.cooldowns.r, oldCooldown - 1);
});

test('summoner starts with a drone and temporary squads stack then expire', () => {
  const state = createRound(progress, 'engineer');
  assert.equal(state.effects.drones, 1);
  const enemy = enemyAt(state.player.x + 100, state.player.y, 100);
  state.enemies = [enemy];
  assert.ok(cast(state, 'e'));
  assert.ok(cast(state, 'r'));
  updateWeapons(state, progress, step);
  assert.equal(state.bullets.length, 8);
  updateSkills(state, 7);
  assert.deepEqual(state.summons.map(squad => squad.key), ['r']);
  updateSkills(state, 4);
  assert.equal(state.summons.length, 0);
});

test('local prices rise only after a sale and the funded budget buys 15 chests and five shops', () => {
  const state = createRound(progress);
  const startingChest = approach(state, 'chest').price;
  const startingShop = state.objects.find(obj => obj.kind === 'shop').price;
  interact(state);
  assert.equal(state.purchases.chest, 0);
  state.gold = supplyBudget(state);
  for (let i = 0; i < 15; i++) {
    const item = approach(state, 'chest');
    assert.equal(item.price, Math.min(startingChest + 2 * i, Math.floor(1.5 * startingChest)));
    interact(state);
  }
  assert.equal(state.objects.find(obj => obj.kind === 'shop').price, startingShop);
  for (let i = 0; i < 5; i++) {
    assert.equal(approach(state, 'shop').price, startingShop + 3 * i);
    interact(state);
  }
  assert.equal(state.gold, 0);
  assert.deepEqual(state.purchases, { chest: 15, shop: 5 });
  enterFloor(state);
  assert.deepEqual(state.purchases, { chest: 0, shop: 0 });
});

test('aftermath enemies use the slower movement and pay reduced rewards', () => {
  const state = createRound(progress);
  state.phase = 'cleared';
  state.terrain = [];
  state.spawnIn = 10;
  state.weapons = {};
  const target = enemyAt(state.player.x + 100, state.player.y, 100);
  target.speed = 60;
  state.enemies = [target];
  update(state, progress, noKeys, 1);
  assert.equal(target.x - state.player.x, 61);
  state.enemies = Array.from({ length: 10 }, () => enemyAt(state.player.x + 100, state.player.y, 0));
  update(state, progress, noKeys, step);
  assert.equal(state.gold, 4);
  assert.equal(state.xp, 4);
  assert.equal(state.cores, 0);
});
