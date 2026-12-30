import assert from 'node:assert/strict';
import test from 'node:test';
import { characters } from '../src/characters/roster.js';
import { specialPool, abyssWeight, abyssPreview } from '../src/items/specialItems.js';
import { relics } from '../src/items/definitions.js';
import { createRound } from '../src/combat/combat.js';
import { clearFloor, enterFloor, groundItemInfo, interact } from '../src/world/expedition.js';
import { changeRelic, availableRelics, buyWithCores, refreshShop } from '../src/shops/economy.js';
import { recycle, printItem } from '../src/shops/machines.js';
import { autoExchange } from '../src/shops/exchange.js';
import { hit, areaHit, updateEffects } from '../src/combat/effects.js';
import { cooldown } from '../src/combat/skills.js';
import { saveRun, loadRun } from '../src/core/runSave.js';
import {
  attackPower, attackSpeed, playerArmor, playerSpeed, damagePlayer, skillHaste,
  enemyDamageMultiplier, healingMultiplier, restoreHealth, grantShield
} from '../src/combat/stats.js';

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-7, actual + ' vs ' + expected);
}

function approach(s, object) {
  Object.assign(s.player, { x: object.x, y: object.y });
  return object;
}

function storage() {
  const data = new Map();
  globalThis.localStorage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
}

test('every floor awards one pickable scarlet at the relay and cannot pay twice', () => {
  storage();
  for (let floor = 1; floor <= 6; floor++) {
    const s = createRound({});
    s.floor = floor;
    s.phase = 'boss';
    s.gate = s.objects.find(o => o.kind === 'gate');
    s.objects = [];
    clearFloor(s);
    clearFloor(s);
    const drops = s.objects.filter(o => o.kind === 'relic');
    assert.equal(drops.length, 1);
    const [drop] = drops;
    assert.equal(relics[drop.key].tier, 'scarlet');
    assert.match(groundItemInfo(s, drop).title, /猩红/);
    approach(s, drop);
    saveRun(s);
    const loaded = loadRun();
    interact(loaded);
    assert.equal(loaded.relics.get(drop.key), 1);
    assert.equal(loaded.relicHistory[0].source, '首领掉落');
    assert.equal(loaded.phase, 'cleared');
    assert.equal(loaded.objects.length, 1);
  }
});

test('all four scarlets stack and all stat changes can be removed by scrapping', () => {
  for (const id of Object.keys(characters)) {
    const s = createRound({}, id);
    const machine = approach(s, s.objects.find(o => o.kind === 'scrapper'));
    const hp = s.player.maxHp, armor = playerArmor(s), power = attackPower(s);
    assert.equal(specialPool('scarlet').length, 4);
    assert.equal(specialPool('abyss').length, 5);
    for (const key of availableRelics(s)) assert.notEqual(relics[key].scope, 'special');
    for (const key of specialPool('scarlet')) changeRelic(s, key, 2);
    close(attackPower(s), power + 0.8);
    close(playerArmor(s), armor + 70);
    assert.equal(s.effects.armorPenetration, 40);
    assert.equal(s.player.maxHp, hp + 90);
    s.gold = 144;
    for (const key of specialPool('scarlet')) {
      assert.ok(recycle(s, machine, key));
      assert.ok(recycle(s, machine, key));
    }
    assert.equal(s.specialShards, 8);
    assert.equal(s.gold, 0);
    close(attackPower(s), power);
    close(playerArmor(s), armor);
    assert.equal(s.effects.armorPenetration, 0);
    assert.equal(s.player.maxHp, hp);
    assert.equal(s.player.hp, hp);
  }
});

test('fees apply per copy, insufficient funds are atomic, no extra scarlet or shop credits', () => {
  const s = createRound({});
  enterFloor(s, true);
  const machine = approach(s, s.objects.find(o => o.kind === 'scrapper'));
  for (const [key, fee] of [['ammo',3], ['armor',5], ['grenade',8], ['reactor',12], ['emberCoil',18]]) {
    changeRelic(s, key, 2);
    s.gold = fee - 1;
    const before = structuredClone(s);
    assert.equal(recycle(s, machine, key), false);
    assert.deepEqual(s, before);
    s.gold++;
    assert.ok(recycle(s, machine, key));
    assert.equal(recycle(s, machine, key), false);
    assert.equal(s.relics.get(key), 1);
    assert.equal(s.gold, 0);
  }
  assert.deepEqual(s.shards, { common: 1, rare: 1, epic: 1, legendary: 1 });
  assert.equal(s.specialShards, 1);
  assert.ok(s.exchangeStock.every(o => !o.bought));
  assert.ok(s.goldShop.stock.every(item => item.remaining === item.limit));
});

test('legendary mix to scarlet to special shard to permanent abyss, no printing or removal', () => {
  const s = createRound({});
  enterFloor(s, true);
  const red = s.exchangeStock.find(o => o.tier === 'scarlet');
  s.shards.legendary = 2;
  changeRelic(s, 'reactor');
  assert.ok(autoExchange(s, red));
  assert.equal(s.shards.legendary, 0);
  assert.ok(!s.relics.has('reactor'));
  s.gold = 200;
  const machine = approach(s, s.objects.find(o => o.kind === 'scrapper'));
  assert.ok(recycle(s, machine, red.key));
  const product = s.coreStock[0];
  assert.ok(buyWithCores(s, product));
  assert.equal(s.specialShards, 0);
  assert.equal(recycle(s, machine, product.key), false);
  changeRelic(s, product.key, -1);
  assert.equal(s.relics.get(product.key), 1);
  const printer = { ...machine, kind: 'printer', key: product.key };
  s.objects.push(printer);
  assert.equal(printItem(s, printer, true), false);
  assert.equal(s.gold, 182);
  assert.equal(red.bought, 1);
});

test('all six character kits gain both sides of stacking abyss effects without losing movement or healing', () => {
  assert.deepEqual([0,1,2,3].map(abyssWeight), [0,1,1.5,1.8]);
  assert.deepEqual(abyssPreview('brokenIdol', 2), ['全伤害 +67.5%', '受到伤害 +37.5%']);
  for (const id of Object.keys(characters)) {
    const s = createRound({}, id);
    const armor = playerArmor(s), speed = playerSpeed(s), power = attackPower(s), rate = attackSpeed(s);
    for (const n of [1, 2, 3, 10000]) {
      const weight = abyssWeight(n);
      for (const key of specialPool('abyss')) changeRelic(s, key, n - (s.relics.get(key) ?? 0));
      close(playerArmor(s), armor + 60 * weight);
      close(playerSpeed(s), speed * (1 - 0.12 * weight));
      close(attackPower(s), power * (1 - 0.2 * weight) * (1 + 0.4 * weight));
      close(attackSpeed(s), rate * (1 + 0.2 * weight));
      close(skillHaste(s), 70 * weight);
      for (const key of ['e', 'r']) close(cooldown(s, key), s.kit[key].cd * (1 + 0.35 * weight) / (1 + 0.7 * weight));
      close(healingMultiplier(s), 1 - 0.25 * weight);
      s.player.hp = s.player.maxHp / 2;
      close(enemyDamageMultiplier(s, {}), 1 + (0.45 + 0.4) * weight);
      s.player.shield = 100;
      damagePlayer(s, 10);
      close(s.player.shield, 100 - 10 * (1 + 0.25 * weight));
    }
  }
});

test('idol and chalice apply once to direct, area, secondary and burn damage, healing and shields', () => {
  const s = createRound({});
  changeRelic(s, 'brokenIdol');
  changeRelic(s, 'lastChalice');
  s.player.hp = 82;
  close(enemyDamageMultiplier(s, {}), 1.45);
  s.player.hp = 81;
  close(enemyDamageMultiplier(s, {}), 1.53);
  s.player.hp = 45;
  s.effects.crit = 0;
  s.effects.surprise = 1;
  const target = { x: 1, y: 1, hp: 100, armor: 100, r: 10 };
  s.enemies = [target];
  hit(s, target, 10);
  close(target.hp, 81.5);
  areaHit(s, target, 1, 10);
  close(target.hp, 72.25);
  target.burning = 1;
  updateEffects(s, 1);
  close(target.hp, 71.325);
  grantShield(s, 20);
  restoreHealth(s, 20);
  close(s.player.shield, 15);
  close(s.player.hp, 60);
});

test('version 3 placeholders fill only once, preserving locks, quantities and real abyss effects', () => {
  storage();
  const s = createRound({});
  enterFloor(s, true);
  s.objects = s.objects.filter(o => o.kind !== 'scrapper');
  const red = s.exchangeStock.find(o => o.tier === 'scarlet');
  red.key = null;
  red.bought = 1;
  s.coreStock.forEach(o => { o.key = null; });
  s.coreStock.push({ key: null, sold: false }, { key: null, sold: false });
  Object.assign(s.coreStock[0], { sold: true, legacyKey: 'gear' });
  s.specialShards = 3;
  s.cores = 10;
  s.coreRefreshes = 2;
  saveRun(s);
  const loaded = loadRun();
  assert.equal(loaded.coreStock.length, 3);
  assert.equal(loaded.coreStock[0].key, null);
  assert.equal(loaded.coreStock[0].sold, true);
  assert.equal(loaded.objects.filter(o => o.kind === 'scrapper').length, 1);
  const filled = loaded.exchangeStock.find(o => o.tier === 'scarlet');
  assert.equal(filled.bought, 1);
  assert.equal(relics[filled.key].tier, 'scarlet');
  assert.deepEqual(loadRun().coreStock, loaded.coreStock);
  for (const slot of loaded.coreStock.slice(1, 2)) {
    slot.key = 'leadStar';
    assert.ok(buyWithCores(loaded, slot));
  }
  assert.ok(refreshShop(loaded));
  saveRun(loaded);
  for (let i = 0; i < 2; i++) {
    const saved = loadRun();
    assert.equal(saved.cores, 8);
    assert.equal(saved.specialShards, 2);
    assert.equal(playerArmor(saved), 60);
    assert.deepEqual(saved.coreStock, loaded.coreStock);
    assert.equal(saved.exchangeStock.find(o => o.tier === 'scarlet').key, filled.key);
    saveRun(saved);
  }
});
