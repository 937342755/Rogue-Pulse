import { advanceDanger, dangerDamage, dangerInterval, dangerSpeed } from '../src/world/danger.js';
import { scoutPose } from '../src/characters/scout/scout.js';
import { parts, palette } from '../src/characters/scout/parts.js';
import { printItem, recycle } from '../src/shops/machines.js';
import { aimOffset, manualTarget, resetAim } from '../src/ui/aim.js';
import { cast, skillPlan, updateSkills } from '../src/combat/skills.js';
import { kits } from '../src/characters/skills.js';
import { exchange, autoExchange } from '../src/shops/exchange.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createRound, spawnPosition, update } from '../src/combat/combat.js';
import { availableRelics, buyWithCores, changeRelic, drawRelic, refreshShop, settleCores, supplyBudget } from '../src/shops/economy.js';
import { bossKillsNeeded, dropLoot, enterFloor, groundItemInfo, interact, nearestObject } from '../src/world/expedition.js';
import { relics } from '../src/items/definitions.js';
import { enemyActions, makeEnemy, updateHostile } from '../src/enemies/threats.js';
import { catalogEntries } from '../src/items/catalog.js';
import { campaign, difficulties, earlySkirmish, viewport, world } from '../src/core/balance.js';
import { draw } from '../src/render/render.js';
import { characters, playableCharacters } from '../src/characters/roster.js';
import { weaponTypes } from '../src/combat/weaponTypes.js';
import { forgeOptions, upgradeSkill, upgradeWeapon } from '../src/shops/forge.js';
import { runTalents } from '../src/characters/scout/talents.js';
import { characterOffer, advanceLevels } from '../src/progression/progression.js';
import { awaken, train, loadProgress, saveProgress } from '../src/core/save.js';
import { createWeapon, updateWeapons } from '../src/combat/weapons.js';
import { hatTarget, shooterVolley, shooterImpact, spendRound, updateShooter, vulnerability } from '../src/characters/scout/shooter.js';
import { updateEffects } from '../src/combat/effects.js';

const progress = { health: 0, damage: 0, speed: 0, points: 0, best: 0 };
const step = 1 / 60;
const noKeys = new Set();
test('scout poses follow movement, actual fire, roll and quick reload', () => {
  const state = createRound(progress);
  state.terrain = [];
  const sprite = state.scout;
  update(state, progress, new Set(['KeyA']), 0.05);
  assert.equal(scoutPose(sprite).facing, -1);
  assert.ok(sprite.stride > 0);
  assert.equal(sprite.rollAt, -Infinity);
  state.aim = { x: 80, y: 0 };
  update(state, progress, noKeys, step);
  assert.equal(sprite.shot, sprite.time);
  assert.equal(sprite.stride, 0);
  assert.equal(cast(state, 'e'), true);
  assert.equal(sprite.rollAt, sprite.time);
  assert.equal(state.shooter.hats[0].x, state.player.x);
  const x = state.player.x;
  update(state, progress, noKeys, step);
  assert.ok(state.player.x < x);
  assert.equal(cast(state, 'r'), true);
  assert.equal(sprite.storm, sprite.time);
  assert.equal(state.shooter.ammo, 18);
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

test('rifle spends 18 rounds in six bursts and E allows reload progress while rolling', () => {
  const state = createRound(progress);
  state.terrain = [];
  state.aim = { x: 150, y: 0 };
  const shooter = state.shooter;
  for (let i = 0; i < 420 && !shooter.reload; i++) update(state, progress, noKeys, step);
  assert.equal(shooter.ammo, 0);
  assert.equal(shooter.volley, 6);
  assert.equal(shooter.reload, 1.05);
  assert.ok(cast(state, 'e'));
  update(state, progress, noKeys, step);
  assert.ok(shooter.reload < 1.05);
  assert.equal(shooter.ammo, 0);
  assert.ok(cast(state, 'r'));
  assert.equal(shooter.ammo, 18);
  assert.equal(shooter.overdrive, 6);
});

test('the rifle starts a new burst on the same update that completes reload', () => {
  const state = createRound(progress);
  state.aim = { x: 120, y: 0 };
  state.shooter.reload = step;
  state.shooter.ammo = 0;
  const rifle = state.weapons.rifle;
  Object.assign(rifle, { pending: 1, readyIn: 0.4, burstIn: 0.2 });
  update(state, progress, noKeys, step);
  assert.equal(state.shooter.ammo, 17);
  assert.equal(state.shooter.volley, 1);
  assert.equal(rifle.pending, 2);
});

test('early mobs are less frequent, earn more and ranged attacks lock their warned direction', () => {
  const state = createRound(progress);
  const { x, y } = state.player;
  const reinforced = makeEnemy(state, { x: x - 125, y }, 'grunt', true);
  assert.equal(reinforced.hp, 2);
  const ranged = makeEnemy(state, { x: x - 125, y }, 'ranged');
  ranged.fireIn = 0;
  enemyActions(state, ranged, step);
  assert.ok(ranged.windup?.time > 0);
  assert.equal(state.hostile.length, 0);
  state.player.y += 100;
  enemyActions(state, ranged, earlySkirmish.rangedWarning + step);
  assert.equal(state.hostile[0].vy, 0);
  state.enemies = Array.from({ length: 10 }, () => ({ ...reinforced, hp: 0 }));
  update(state, progress, noKeys, step);
  assert.equal(state.gold, 16);
  assert.equal(state.xp, 13);
  const later = createRound(progress);
  later.floor = 3;
  state.spawnIn = later.spawnIn = 0;
  state.cycleTime = later.cycleTime = 0;
  update(state, progress, noKeys, step);
  update(later, progress, noKeys, step);
  assert.ok(Math.abs((state.spawnIn + step) / (later.spawnIn + step) - 4 / 3) < 1e-8);
});

test('scout loot and the 15 build talents stay in separate pools', () => {
  const state = createRound(progress);
  const pool = availableRelics(state);
  assert.equal(catalogEntries('all').length, 40);
  assert.equal(catalogEntries('talents').length, 15);
  assert.ok(pool.includes('grenade'));
  assert.ok(!pool.some(key => key in runTalents));
  assert.ok(!availableRelics(createRound(progress, 'engineer')).includes('quickMagazine'));
  for (const rest of [false, true]) {
    enterFloor(state, rest);
    assert.ok(state.objects.every(item => !item.key || pool.includes(item.key) ||
      (item.kind === 'exchange' && relics[item.key].tier === 'scarlet')));
    assert.ok(state.coreStock.every(item => relics[item.key].tier === 'abyss'));
  }
});

test('ground tooltip describes the same pickup that interaction selects', () => {
  const state = createRound(progress);
  const { x, y } = state.player;
  state.objects = [
    { kind: 'chest', key: 'quickMagazine', x: x + 10, y },
    { kind: 'relic', key: 'powerCell', x, y }
  ];
  const info = groundItemInfo(state, nearestObject(state));
  assert.match(info.title, /稀有.*动力电芯/);
  assert.match(info.detail, /攻击力/);
  interact(state);
  assert.equal(state.relics.get('powerCell'), 1);
  assert.equal(groundItemInfo(state, nearestObject(state)), null);
});

test('hat taunt excludes bosses, exposure takes the strongest source and volleys count once', () => {
  const state = createRound(progress);
  state.talentRanks = { pressureMagazine: 1, hatBlast: 1, hatBeacon: 1 };
  assert.ok(cast(state, 'e'));
  const grunt = { ...state.player, kind: 'grunt' };
  const elite = { ...state.player, kind: 'elite' };
  const boss = { ...state.player, kind: 'boss' };
  const [hat] = state.shooter.hats;
  assert.equal(hatTarget(state, grunt), hat);
  assert.equal(hatTarget(state, elite), hat);
  assert.equal(hatTarget(state, boss), state.player);
  assert.equal(vulnerability(state, boss), 0.10);
  state.elapsed = 1.1;
  assert.equal(hatTarget(state, elite), state.player);
  for (let i = 0; i < 3; i++) {
    const volley = shooterVolley(state);
    for (let bullet = 0; bullet < 3; bullet++) shooterImpact(state, boss, volley, 1, false);
  }
  assert.equal(boss.pressure, 3);
  state.enemies = [boss];
  state.shooter.reload = 0.01;
  updateShooter(state, step);
  assert.equal(boss.pressure, 3);
  shooterImpact(state, boss, shooterVolley(state), 1, false);
  assert.equal(boss.pressure, 0);
  hatTarget(state, boss);
  assert.equal(vulnerability(state, boss), 0.15);
});
const enemyAt = (x, y, hp = 25) => ({ x, y, hp, r: 10, speed: 0, hitIn: 0, slowIn: 0 });

function approach(state, kind) {
  const obj = state.objects.find(item => item.kind === kind);
  state.player.x = obj.x;
  state.player.y = obj.y;
  return obj;
}

test('catalog covers all relics, attacks and active skills and printer exchange ratios', () => {
  assert.deepEqual(playableCharacters, ['scout']);
  assert.equal(catalogEntries('signature').length, playableCharacters.length);
  assert.equal(catalogEntries('skills').length, playableCharacters.length * 2);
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
  assert.equal(names.size, catalogEntries('all').filter(item => item.scope !== 'special').length);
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

test('relay blocks all reinforcements until cleared, including danger spikes', t => {
  const state = createRound(progress);
  const elites = () => state.enemies.filter(enemy => enemy.kind === 'elite');
  state.spawnIn = state.eliteIn = 0;
  update(state, progress, noKeys, step);
  const [existing] = elites();
  assert.ok(existing);
  approach(state, 'gate');
  state.hasBossKey = true;
  state.floorKills = bossKillsNeeded(state);
  interact(state);
  state.danger = 3;
  state.dangerTime = 60 - step / 2;
  state.spawnIn = 0;
  update(state, progress, noKeys, step);
  assert.equal(state.danger, 4);
  assert.deepEqual(elites(), [existing]);
  assert.deepEqual(state.enemies, [existing, state.boss]);
  existing.hp = 0;
  t.mock.method(Math, 'random', () => 0);
  update(state, progress, noKeys, step);
  assert.ok(state.objects.some(obj => obj.kind === 'relic'));
  state.boss.hp = 0;
  update(state, progress, noKeys, step);
  state.spawnIn = state.eliteIn = 0;
  update(state, progress, noKeys, step);
  assert.equal(state.phase, 'boss');
  assert.equal(state.enemies.length, 0);
  state.floor++;
  enterFloor(state);
  advanceDanger(state, 240);
  state.spawnIn = state.eliteIn = 0;
  update(state, progress, noKeys, step);
  assert.equal(elites().length, 2);
});

test('boss unlock uses actual floor kills and death restores a full minute before the next danger level', () => {
  const state = createRound(progress);
  const gate = approach(state, 'gate');
  const { x, y } = state.player;
  interact(state);
  assert.equal(state.phase, 'explore');
  assert.ok(state.objects.includes(gate));
  state.enemies = Array.from({ length: bossKillsNeeded(state) }, () => enemyAt(x + 140, y, 0));
  update(state, progress, noKeys, step);
  assert.equal(state.floorKills, bossKillsNeeded(state));
  interact(state);
  assert.equal(state.phase, 'explore');
  approach(state, 'bossKey');
  interact(state);
  approach(state, 'gate');
  interact(state);
  assert.equal(state.phase, 'boss');
  advanceDanger(state, 240);
  assert.equal(state.danger, 5);
  state.boss.hp = 0;
  update(state, progress, noKeys, step);
  assert.equal(state.phase, 'boss');
  assert.equal(state.bossDefeated, true);
  assert.equal(dangerInterval(state.danger, state.bossDefeated), 60);
  advanceDanger(state, 59);
  assert.equal(state.danger, 5);
  advanceDanger(state, 1);
  assert.equal(state.danger, 6);
  state.floor++;
  enterFloor(state);
  assert.equal(state.floorKills, 0);
  assert.equal(state.danger, 6);
  assert.equal(state.localDanger, 0);
  assert.equal(state.dangerTime, 0);
});

test('danger level intervals bottom out at ten seconds and increase current enemy stats', () => {
  const state = createRound(progress);
  const enemy = { ...enemyAt(state.player.x, state.player.y, 10), maxHp: 20 };
  state.enemies = [enemy];
  assert.deepEqual([0, 3, 4, 5, 6, 7, 50].map(level => dangerInterval(level)), [60, 30, 30, 20, 20, 20, 10]);
  advanceDanger(state, 60);
  assert.ok(Math.abs(enemy.hp - 10.4) < 1e-8);
  assert.equal(enemy.hp / enemy.maxHp, 0.5);
  assert.equal(dangerDamage(state.danger), 1.02);
  assert.equal(dangerSpeed(state.danger), 1.008);
});

test('confirmed chest and ground pickups keep independent feedback across notices and floors', () => {
  const state = createRound(progress);
  const { x, y } = state.player;
  state.objects = [{ kind: 'chest', key: 'quickMagazine', x, y, price: 20 }];
  interact(state);
  assert.equal(state.relicHistory.length, 0);
  state.gold = 20;
  interact(state);
  assert.equal(state.relicHistory[0].source, '宝箱');
  state.objects = [{ kind: 'relic', key: 'powerCell', x, y }];
  interact(state);
  state.notice = '其他事件';
  assert.deepEqual(state.relicHistory.map(entry => entry.source), ['地面拾取', '宝箱']);
  assert.equal(state.relicToastUntil, state.elapsed + 5);
  enterFloor(state, true);
  assert.equal(state.relicHistory.length, 2);
});

test('slower enemy shots and wider, less frequent elite volleys', () => {
  const state = createRound(progress);
  const speed = shot => Math.hypot(shot.vx, shot.vy);
  for (const [kind, danger, count] of [['ranged', 0, 1], ['elite', 0, 3], ['elite', 3, 5]]) {
    state.danger = danger;
    state.hostile = [];
    const enemy = makeEnemy(state, { x: state.player.x - 150, y: state.player.y }, kind);
    enemy.fireIn = 0;
    enemyActions(state, enemy, step);
    if (kind === 'ranged') enemyActions(state, enemy, earlySkirmish.rangedWarning + step);
    else {
      enemyActions(state, enemy, 0.7);
      enemyActions(state, enemy, step);
    }
    assert.equal(state.hostile.length, count);
    assert.ok(state.hostile.every(shot => Math.abs(speed(shot) - 116.25) < 0.001));
    if (kind === 'elite') {
      assert.equal(enemy.fireIn, 2.4);
      const side = state.hostile[(count + 1) / 2];
      assert.ok(Math.abs(Math.atan2(side.vy, side.vx) - 0.34) < 0.001);
    }
  }
  state.floor = 2;
  enterFloor(state);
  approach(state, 'gate');
  state.hasBossKey = true;
  state.floorKills = bossKillsNeeded(state);
  interact(state);
  state.boss.fireIn = 0;
  enemyActions(state, state.boss, 0);
  assert.ok(Math.abs(speed(state.hostile.at(-1)) - 210) < 0.001);
  assert.ok(speed(state.hostile[0]) < 145);
});

test('six bosses, safe rest areas and a player-selected second cycle', () => {
  const state = createRound(progress);
  assert.equal(campaign.floors.length, 6);
  for (let floor = 1; floor <= campaign.floors.length; floor++) {
    assert.equal(state.floor, floor);
    const fixtures = state.objects.filter(item => ['chest', 'shop'].includes(item.kind));
    const gate = approach(state, 'gate');
    state.hasBossKey = true;
    if (state.zeroSector) state.zeroSector.stations.forEach(s => { s.status = 'complete'; });
    state.floorKills = bossKillsNeeded(state);
    interact(state);
    assert.equal(state.phase, 'boss');
    state.boss.fireIn = state.boss.skillIn = 0;
    update(state, progress, noKeys, step);
    assert.ok(state.boss.zeroCore ? state.boss.hazards.length > 0 : state.hostile.length > 0);
    state.boss.hp = 0;
    update(state, progress, noKeys, step);
    if (state.relay) {
    assert.equal(state.phase, 'boss');
    const charge = state.relay.time;
    state.player.x = gate.x < world.width / 2 ? world.width - 100 : 100;
    update(state, progress, noKeys, step);
    assert.equal(state.relay.time, charge);
    state.player.x = gate.x;
    state.player.y = gate.y;
    state.relay.time = state.relay.needed - step / 2;
    update(state, progress, noKeys, step);
    }
    assert.equal(state.phase, 'cleared');
    assert.equal(state.hostile.length, 0);
    const time = state.cycleTime;
    const dangerTime = state.dangerTime;
    const xp = state.xp;
    assert.ok(state.floorGold >= supplyBudget(state));
    update(state, progress, noKeys, 2);
    assert.equal(state.xp, xp);
    assert.equal(state.cycleTime, time);
    assert.equal(state.dangerTime, dangerTime);
    assert.equal(state.enemies.length, 0);
    update(state, progress, noKeys, campaign.aftermath.safeSeconds - 2);
    assert.equal(state.enemies.length, 0);
    update(state, progress, noKeys, campaign.aftermath.spawnInterval);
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

test('final boss changes phases and combines telegraphed attacks', () => {
  const state = createRound(progress);
  state.floor = 6;
  enterFloor(state);
  state.zeroSector.stations.forEach(s => { s.status = 'complete'; });
  approach(state, 'gate');
  state.hasBossKey = true;
  state.floorKills = bossKillsNeeded(state);
  interact(state);
  const boss = state.boss;
  assert.equal(boss.maxHp, 2100);
  boss.hp *= 0.6;
  enemyActions(state, boss, step);
  assert.equal(boss.phase, 2);
  boss.hp = boss.maxHp * 0.25;
  boss.age = 120;
  boss.hazards = [];
  boss.coreAttacks = 1;
  boss.skillIn = 0;
  enemyActions(state, boss, step);
  assert.equal(boss.phase, 3);
  assert.equal(boss.attack, 34.5);
  assert.ok(boss.hazards.length >= 2);
});

test('paid recycler and reusable printer preserve tier, prioritize scrap and require consent for random input', () => {
  const state = createRound(progress);
  const machine = approach(state, 'scrapper');
  changeRelic(state, 'gear', 3);
  changeRelic(state, 'barrel');
  state.gold = 15;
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
  assert.equal(state.effects.attack, 0.15);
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

test('trap warns before spawning and a successful elite roll drops loot', t => {
  const state = createRound(progress);
  state.spawnIn = state.ringIn = state.eliteIn = 0;
  update(state, progress, noKeys, step);
  assert.ok(state.trap);
  const elite = state.enemies.find(enemy => enemy.kind === 'elite');
  t.mock.method(Math, 'random', () => 0);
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

test('unreleased characters retain their old comparison paths', () => {
  for (const id of Object.keys(characters).filter(id => id !== 'scout')) {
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

test('core reward is offered once at the third rest area and does not consume level drafts', async () => {
  const { nextTalentLevel } = await import('../src/progression/runTalents.js');
  const state = createRound(progress);
  state.floor = 2;
  enterFloor(state, true);
  assert.equal(advanceLevels(state), undefined);
  state.floor = 3;
  enterFloor(state);
  assert.equal(advanceLevels(state), undefined);
  const next = nextTalentLevel(state);
  enterFloor(state, true);
  const reward = advanceLevels(state);
  assert.equal(reward.kind, 'red');
  assert.equal(reward.choices.length, 3);
  assert.ok(reward.choices.every(c => runTalents[c.key].tier === 'red'));
  reward.choices[0].apply();
  assert.equal(nextTalentLevel(state), next);
  assert.equal(advanceLevels(state), undefined);
  state.cycle = 2;
  enterFloor(state, true);
  assert.equal(advanceLevels(state), undefined);
});

test('hat explosions and R piercing require the selected ranks and reset next run', () => {
  for (const rank of [0, 1, 2]) {
    const state = createRound(progress);
    state.effects.crit = 0; // 这里单测基础伤害，范围暴击另测。
    state.talentRanks = { hatBlast: rank, overPierce: rank };
    const target = enemyAt(state.player.x + 70, state.player.y);
    state.enemies = [target];
    cast(state, 'e');
    state.elapsed = 2;
    updateShooter(state, step);
    assert.equal(target.hp, rank ? 21 : 25);
    assert.equal(state.echoes.length, rank === 2 ? 1 : 0);
    assert.equal(shooterVolley(state).pierce, 0);
    cast(state, 'r');
    assert.equal(shooterVolley(state).pierce, rank);
    updateShooter(state, 6);
    assert.equal(shooterVolley(state).pierce, 0);
  }
  assert.deepEqual(createRound(progress).talentRanks, {});
});

test('pressure rupture primes a single transferable locked burst', () => {
  const state = createRound(progress);
  state.talentRanks = { pressureMagazine: 2, rupture: 1, lockOn: 1 };
  const target = enemyAt(100, 100);
  state.enemies = [target, enemyAt(130, 100)];
  for (let i = 0; i < 3; i++) {
    const volley = shooterVolley(state);
    for (let j = 0; j < 3; j++) shooterImpact(state, target, volley, 1, false);
  }
  updateEffects(state, step);
  assert.equal(state.enemies[1].hp, 23.5);
  const next = shooterVolley(state);
  assert.equal(next.power, 1.5);
  assert.equal(next.pierce, 1);
  assert.equal(shooterVolley(state).power, 1);
});

test('charged hat counts each burst once and a secondary hat cannot chain', () => {
  const state = createRound(progress);
  state.effects.crit = 0;
  state.talentRanks = { hatBlast: 2, primeHat: 1, dualDecoy: 1, recoverBeacon: 1 };
  const target = enemyAt(state.player.x, state.player.y, 100);
  state.enemies = [target, { ...target, hp: 6 }];
  cast(state, 'e');
  const first = shooterVolley(state);
  for (let i = 0; i < 3; i++) shooterImpact(state, target, first, 1, false);
  assert.equal(state.shooter.hats[0].charge, 1);
  for (let i = 0; i < 4; i++) shooterImpact(state, target, shooterVolley(state), 1, false);
  assert.equal(state.shooter.hats[0].charge, 3);
  state.elapsed = 2;
  updateShooter(state, step);
  assert.equal(target.hp, 93);
  assert.equal(state.cooldowns.e, 4.7);
  updateEffects(state, 0.4);
  assert.equal(target.hp, 89.5);
  updateEffects(state, 0.4);
  assert.equal(target.hp, 82.5);
  assert.equal(state.echoes.length, 0);
});

test('overdrive explosive bursts and reload refunds have trigger limits', () => {
  const state = createRound(progress);
  state.talentRanks = { overPierce: 1, lastRound: 2, extendDrive: 1, overBlast: 1 };
  cast(state, 'r');
  const volley = shooterVolley(state);
  const target = enemyAt(100, 100);
  state.shooter.ammo = 1;
  spendRound(state, volley);
  for (let i = 0; i < 3; i++) shooterImpact(state, target, volley, 1, false);
  assert.equal(state.cooldowns.r, 24);
  assert.equal(state.echoes.length, 1);
  assert.equal(state.echoes[0].damage, 1.8);
  for (let i = 0; i < 3; i++) {
    state.shooter.reload = step;
    updateShooter(state, step);
  }
  assert.equal(state.shooter.extended, 3);
  assert.ok(Math.abs(state.shooter.overdrive - (9 - 3 * step)) < 1e-8);
});

test('ordinary levels only raise maximum health', () => {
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
  assert.equal(state.player.maxHp, characters.scout.maxHp + 1);
  assert.equal(state.player.hp, 60);
  assert.equal(state.weapons.rifle.level, 1);
  assert.equal(state.relicCount, 0);
});

test('a large experience award stops exactly at each legacy talent level', () => {
  const state = createRound(progress, 'mage');
  state.xp = 10000;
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
  advanceDanger(state, 199);
  assert.equal(state.danger, 3);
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
    assert.equal(createRound(restored).player.hp, characters.scout.maxHp + 3);
    assert.equal(restored.heroes.mage.health, 1);
    restored.points = 30;
    assert.ok(train(restored, 'mage', 'health'));
    assert.equal(restored.heroes.scout.health, 1);
    assert.equal(restored.heroes.mage.health, 2);
    assert.ok(awaken(restored, 'mage', 1));
    assert.ok(awaken(restored, 'mage', 2));
    assert.equal(restored.points, 0);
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
      const item = state.exchangeStock.find(obj => obj.lower === lower);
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

test('interaction opens shard shop without charging, purchase consumes shards first and reports each material', () => {
  const state = createRound(progress);
  enterFloor(state, true);
  approach(state, 'shardShop');
  const item = state.exchangeStock[0];
  assert.equal(interact(state), 'shardShop');
  assert.equal(autoExchange(state,item),false);
  assert.match(state.notice, /材料不足/);
  changeRelic(state, 'gear');
  changeRelic(state, 'ammo');
  state.shards.common = 1;
  assert.equal(interact(state),'shardShop');
  assert.ok(autoExchange(state,item));
  assert.equal(state.shards.common, 0);
  assert.equal(state.relicCount, 1);
  assert.equal(item.bought, 1);
  assert.match(state.notice, /碎片 ×1/);
  assert.match(state.notice, /加速齿轮 ×1/);
  assert.match(state.notice, /强化弹头 ×1/);
  assert.match(state.notice, /获得/);
});

test('exchange payment uses shards first and samples relic copies without overdrawing', async () => {
  const { exchangePayment } = await import('../src/shops/exchange.js');
  const state = createRound(progress);
  enterFloor(state, true);
  const item = state.exchangeStock.find(o => o.lower === 'common');
  changeRelic(state, 'gear', 4);
  state.shards.common = 5;
  let payment = exchangePayment(state, item);
  assert.equal(payment.shards, 3);
  assert.equal(payment.materials.size, 0);
  assert.ok(exchange(state, item, payment.materials, payment.shards));
  assert.equal(state.relics.get('gear'), 4);
  state.shards.common = 1;
  payment = exchangePayment(state, item);
  assert.equal(payment.shards, 1);
  assert.equal(payment.materials.get('gear'), 2);
  state.shards.common = 0;
  payment = exchangePayment(state, item);
  assert.equal(payment.materials.get('gear'), 3);
  changeRelic(state, 'gear', -3);
  assert.equal(exchangePayment(state, item), null);
  assert.equal(state.relics.get('gear'), 1);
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

test('enemy health scales with danger and growth pauses in rest', () => {
  const state = createRound(progress);
  for (const time of [0, 180, 360]) {
    state.cycleTime = time;
    assert.equal(makeEnemy(state, state.player, 'elite').hp, 20);
  }
  state.level = 3;
  characterOffer(state).choices[0].apply();
  assert.equal(state.surge, 0);
  state.surge = 12;
  enterFloor(state, true);
  update(state, progress, noKeys, 60);
  assert.equal(state.surge, 12);
  assert.equal(state.cycleTime, 360);
  enterFloor(state);
  update(state, progress, noKeys, 1);
  assert.equal(state.surge, 11);
});

test('all active abilities enforce phase and cooldown checks', () => {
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
      if (id !== 'scout') assert.ok(enemy.hp < 500, id + key);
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

test('skill forge and cooldown relics work without healing from direct damage', () => {
  const save = loadProgress();
  save.points = 36;
  for (const key of ['health', 'speed', 'haste', 'damage', 'healing', 'defense']) assert.ok(train(save, 'scout', key));
  const state = createRound(save);
  assert.equal(state.effects.armor, 2);
  assert.equal(state.effects.haste, 0.15 + 0.015);
  assert.equal(state.effects.speed, 0.01);
  assert.equal(state.player.hp, characters.scout.maxHp + 3);
  assert.equal(cast(state, 'e'), true);
  state.cooldowns.e = 0;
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
  assert.equal(state.cooldowns.e, 5 * (100 / 155));
  state.shooter.roll = 0;
  for (let frame = 0; frame < 30; frame++) update(state, save, noKeys, step);
  assert.equal(state.player.hp, 60);
  assert.ok(state.enemies[0].hp < 100);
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

test('manual melee and rifle aim toward the cursor', () => {
  for (const id of ['berserker', 'scout']) {
    const state = createRound(progress, id);
    const { x, y } = state.player;
    state.aim = { x: 450, y: 0 };
    state.enemies = [enemyAt(x - 40, y), enemyAt(x + 100, y)];
    if (id === 'scout') {
      for (let frame = 0; frame < 12; frame++) update(state, progress, noKeys, step);
    } else updateWeapons(state, progress, step);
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

test('danger advances from spawn without forced boss or diminishing payouts', () => {
  const state = createRound(progress);
  state.dangerTime = 59.99;
  update(state, progress, noKeys, step);
  assert.equal(state.danger, 1);
  advanceDanger(state, 230);
  const shooter = makeEnemy(state, state.player, 'ranged');
  shooter.fireIn = 0;
  enemyActions(state, shooter, step);
  enemyActions(state, shooter, earlySkirmish.rangedWarning + step);
  assert.equal(state.hostile.length, 3);
  assert.ok(makeEnemy(state, state.player, 'elite').enhanced);
  state.enemies = Array.from({length: 10}, () => enemyAt(state.player.x + 100, state.player.y, 0));
  state.kills = 2000;
  update(state, progress, noKeys, step);
  assert.equal(state.gold, 12);
  assert.equal(state.xp, 10);
  assert.equal(state.phase, 'explore');
  assert.equal(state.danger, 7);
  assert.equal(approach(state, 'chest').price, campaign.chestPrice);
  enterFloor(state, true);
  state.gold = 41;
  approach(state, 'exit');
  interact(state);
  assert.equal(state.gold, 0);
  assert.equal(state.xp, 18);
  assert.equal(state.danger, 7);
  assert.ok(approach(state, 'chest').price > campaign.chestPrice);
});

test('elite core drops have no per-floor reward cap', t => {
  const state = createRound(progress);
  const elite = makeEnemy(state, state.player, 'elite');
  t.mock.method(Math, 'random', () => 0.01);
  const before = state.objects.length;
  for (let i = 0; i < 12; i++) dropLoot(state, elite);
  assert.equal(state.objects.length, before + 12);
  assert.equal(state.cores, 12);
  enterFloor(state, true);
  assert.equal(state.cores, 12);
  approach(state, 'exit');
  interact(state);
  assert.equal(state.danger, 0);
  assert.equal(state.eliteKills, 0);
  assert.equal(state.cores, 12);
});

test('padding drop selection is unchanged at five or more copies', t => {
  const state = createRound(progress);
  const elite = makeEnemy(state, state.player, 'elite');
  const common = Object.keys(relics).filter(key => relics[key].tier === 'common');
  const paddingRoll = (common.indexOf('padding') + 0.5) / common.length;
  let rolls;
  t.mock.method(Math, 'random', () => rolls.shift());
  changeRelic(state, 'padding', 4);
  rolls = [0, 0, 0, paddingRoll];
  dropLoot(state, elite);
  assert.equal(state.objects.at(-1).key, 'padding');
  changeRelic(state, 'padding');
  rolls = [0, 0, 0, paddingRoll];
  dropLoot(state, elite);
  assert.equal(state.objects.at(-1).key, 'padding');
  changeRelic(state, 'padding', 15);
  rolls = [0, 0, 0, paddingRoll];
  dropLoot(state, elite);
  assert.equal(state.objects.at(-1).key, 'padding');
  rolls = [0, paddingRoll];
  assert.equal(drawRelic(state), 'padding');
});

test('padding always adds five armor per copy with no stack cap', () => {
  for (const [copies, armor] of [[5, 25], [10, 50], [100, 500]]) {
    const state = createRound(progress);
    changeRelic(state, 'padding', copies);
    const { x, y, hp } = state.player;
    state.hostile.push({ x, y, vx: 0, vy: 0, damage: 80, life: 1 });
    update(state, progress, noKeys, step);
    assert.ok(Math.abs(state.player.hp - (hp - 80 * 100 / (100 + armor))) < 1e-8);
  }
});

test('abyss store requires special shards and core balance settles only once', () => {
  const state = createRound(progress);
  enterFloor(state, true);
  assert.equal(interactAtShop(), 'cores');
  function interactAtShop() {
    approach(state, 'cores');
    return interact(state);
  }
  const [item] = state.coreStock;
  assert.equal(state.coreStock.length, 3);
  assert.equal(refreshShop(state), false);
  assert.equal(buyWithCores(state, item), false);
  state.cores = 10;
  assert.equal(buyWithCores(state, item), false);
  assert.ok(refreshShop(state));
  assert.ok(state.coreStock.every(slot => relics[slot.key].tier === 'abyss'));
  assert.equal(state.cores,9);
  assert.notEqual(state.coreStock[0], item);
  assert.equal(item.sold, false);
  const save = { points: 10 };
  assert.equal(settleCores(state, save), 9);
  assert.equal(settleCores(state, save), 0);
  assert.equal(save.points, 19);
});

test('relic chance stacks add up to a guaranteed E echo and removing one restores the odds', t => {
  const state = createRound(progress, 'mage');
  state.level = 29;
  state.enemies = [enemyAt(state.player.x + 50, state.player.y, 100)];
  t.mock.method(Math, 'random', () => 0.99);
  changeRelic(state, 'relay', 4);
  assert.ok(cast(state, 'e'));
  assert.equal(state.waves.length, 1);
  updateSkills(state, 6);
  assert.equal(state.enemies[0].hp, 82);
  changeRelic(state, 'relay', -1);
  assert.ok(cast(state, 'e'));
  assert.equal(state.waves.length, 0);
  assert.equal(state.enemies[0].hp, 73);
});

test('converted talents are tradeable relics with lower stackable effects', () => {
  const state = createRound(progress, 'mage');
  const effects = [
    ['linkage', 'linkR', 1], ['aftershock', 'echo', 0.18],
    ['satellite', 'satellites', 1], ['surprise', 'surprise', 0.05]
  ];
  for (const [key, stat, value] of effects) {
    const item = relics[key];
    assert.ok(availableRelics(createRound(progress, item.characters[0])).includes(key));
    changeRelic(state, key, 2);
    assert.equal(state.effects[stat], value * 2);
    changeRelic(state, key, -1);
    assert.equal(state.effects[stat], value);
  }
  state.enemies = [enemyAt(state.player.x + 100, state.player.y)];
  assert.ok(cast(state, 'r'));
  const oldCooldown = state.cooldowns.r;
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

test('large XP grants exhaust all non-core ranks on any floor', () => {
  for (const floor of [1, 2, 3]) {
    const state = createRound(progress);
    state.floor = floor;
    state.xp = 1000000;
    let draft;
    while ((draft = advanceLevels(state))) {
      assert.ok(draft.choices.length >= 1 && draft.choices.length <= 3);
      for (const c of draft.choices) {
        const def = runTalents[c.key];
        assert.notEqual(def.tier,'red');
        assert.ok(c.rank <= def.ranks.length);
      }
      draft.choices[0].apply();
    }
    assert.equal(state.picks.length, Object.values(runTalents).filter(t=>t.tier!=='red').reduce((n,t)=>n+t.ranks.length,0));
    assert.equal(state.picks.filter(p => runTalents[p.key].tier === 'red').length, 0);
    assert.ok(state.xp < state.xpNeeded);
  }
});

test('one grenade every five landed bursts even with three targets and extra projectiles', () => {
  const state = createRound(progress);
  state.terrain = [];
  state.spawnIn = 100;
  state.effects.crit = 0;
  changeRelic(state, 'grenade');
  changeRelic(state, 'barrel');
  state.talentRanks.overPierce = 2;
  cast(state, 'r');
  state.enemies = [60, 99, 134].map(dx => enemyAt(state.player.x + dx, state.player.y, 500));
  for (let frame = 0; frame < 180 && !state.echoes.length; frame++) update(state, progress, noKeys, step);
  assert.equal(state.weapons.rifle.rounds, 5);
  assert.equal(state.echoes.length, 1);
  assert.equal(state.echoes[0].damage, 1.5);
  assert.equal(state.grenadeHits, 0);
});

test('danger clock follows floor minutes while global levels persist', () => {
  const state = createRound(progress);
  for (const [seconds, expected] of [[180,3],[60,5],[60,8],[60,12],[10,13]]) {
    advanceDanger(state, seconds);
    assert.equal(state.danger, expected);
  }
  enterFloor(state, true);
  update(state, progress, noKeys, 60);
  state.floor++;
  enterFloor(state);
  advanceDanger(state, 59);
  assert.equal(state.danger, 13);
  advanceDanger(state, 1);
  assert.equal(state.danger, 14);
});

test('fatal protection respects shields, strict threshold and cooldown', async () => {
  const { damagePlayer } = await import('../src/combat/stats.js');
  const state = createRound(progress);
  const p = state.player;
  p.shield = 100;
  damagePlayer(state, 100);
  assert.equal(p.hp, p.maxHp);
  damagePlayer(state, 100);
  assert.equal(p.hp, 1);
  p.hp = p.maxHp;
  damagePlayer(state, 100);
  assert.equal(p.hp, 0);
  state.elapsed = 60;
  p.hp = p.maxHp;
  damagePlayer(state, 100);
  assert.equal(p.hp, 1);
  state.elapsed = 120;
  p.hp = p.maxHp * 0.9;
  damagePlayer(state, 100);
  assert.equal(p.hp, 0);
});

test('lethal protection works on every difficulty, including restored difficulty objects', async () => {
  const { damagePlayer } = await import('../src/combat/stats.js');
  for (const difficulty of Object.values(difficulties)) {
    const state = createRound(progress, 'scout', { ...difficulty });
    damagePlayer(state, state.player.maxHp * 2);
    assert.equal(state.player.hp, 1);
  }
});

test('all bosses cycle through live hazards and retain health fraction on danger rise', () => {
  for (let floor = 1; floor <= 6; floor++) {
    const state = createRound(progress);
    state.floor = floor;
    state.danger = 10;
    enterFloor(state);
    approach(state, 'gate');
    state.hasBossKey = true;
    if (state.zeroSector) state.zeroSector.stations.forEach(s => { s.status = 'complete'; });
    state.floorKills = bossKillsNeeded(state);
    interact(state);
    const boss = state.boss;
    boss.hp *= 0.2;
    const hp = boss.hp;
    advanceDanger(state, 60);
    assert.ok(Math.abs(boss.hp - hp * 1.02) < 1e-6);
    assert.equal(boss.armor, campaign.bossArmor[floor - 1] + 11);
    let impacts = 0;
    for (let frame = 0; frame < 1200; frame++) {
      state.bossIncoming = 0;
      enemyActions(state, boss, step);
      if (state.bossIncoming > 0) impacts++;
    }
    assert.ok(impacts > 0);
  }
});

test('ring slow is local, respects resistance and clears immediately outside', async () => {
  const {playerSpeed}=await import('../src/combat/stats.js');
  const s=createRound(progress);
  const base=playerSpeed(s);
  s.trap={x:s.player.x,y:s.player.y,radius:205};
  assert.equal(playerSpeed(s),base*0.4);
  s.effects.slowResistance=0.5;
  assert.equal(playerSpeed(s),base*0.7);
  s.player.x+=206;
  assert.equal(playerSpeed(s),base);
  s.player.x-=206;
  s.trap=null;
  assert.equal(playerSpeed(s),base);
});

test('epics and upgrades can be drawn immediately, last two and last one stay selectable', async t=>{
  const {runOffer}=await import('../src/progression/runTalents.js');
  const s=createRound(progress);
  s.level=99;
  t.mock.method(Math,'random',()=>0.999);
  const first=runOffer(s);
  assert.ok(first.choices.some(o=>runTalents[o.key].tier==='epic'));
  assert.equal(new Set(first.choices.map(o=>o.key)).size,3);
  first.choices[0].apply();
  for(const [key,def] of Object.entries(runTalents)) if(def.tier!=='red') s.talentRanks[key]=def.ranks.length;
  delete s.talentRanks.primeHat;
  delete s.talentRanks.rupture;
  const two=runOffer(s);
  assert.equal(two.choices.length,2);
  two.choices[0].apply();
  const one=runOffer(s);
  assert.equal(one.choices.length,1);
  one.choices[0].apply();
  assert.equal(runOffer(s),undefined);
});

test('nonstarter talents activate without magazine or hat blast',()=>{
  const s=createRound(progress);
  s.effects.crit=0;
  const target=enemyAt(s.player.x,s.player.y,100);
  s.enemies=[target];
  s.talentRanks={rupture:1};
  for(let i=0;i<4;i++) shooterImpact(s,target,shooterVolley(s),1,false);
  assert.equal(s.echoes.length,1);
  assert.equal(vulnerability(s,target),0);
  s.echoes=[];
  s.talentRanks={primeHat:1};
  cast(s,'e');
  shooterImpact(s,target,shooterVolley(s),1,false);
  s.elapsed=2;
  updateShooter(s,step);
  assert.equal(target.hp,99);
});

test('ceasefire after a mimic fight drains shots and blast rings while danger stays paused',()=>{
  const s=createRound(progress);
  Object.assign(s,{phase:'cleared',safeUntil:120,bossDefeated:true});
  s.bullets.push({x:100,y:100,vx:100,vy:0,type:{speed:100},rangeLeft:30});
  s.rings.push({age:0});
  update(s,progress,noKeys,0.1);
  assert.equal(s.bullets[0].x,110);
  assert.equal(s.rings[0].age,0.1);
  update(s,progress,noKeys,0.4);
  assert.equal(s.rings.length+s.bullets.length,0);
  assert.equal(s.dangerTime,0);
});
