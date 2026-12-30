import test from 'node:test';
import assert from 'node:assert/strict';
import { characters } from '../src/characters/roster.js';
import { relics } from '../src/items/definitions.js';
import { magazineCapacity } from '../src/characters/scout/rules.js';
import { createRound, update } from '../src/combat/combat.js';
import { availableRelics, changeRelic } from '../src/shops/economy.js';
import { enterFloor } from '../src/world/expedition.js';
import { spendRound, useShooterSkill, updateShooter } from '../src/characters/scout/shooter.js';
import { attackSpeed, damagePlayer, grantShield, playerSpeed } from '../src/combat/stats.js';
import { loadRun, saveRun } from '../src/core/runSave.js';

test('all characters share eleven white items and only shooter gets magazine mechanics', () => {
  for (const id of Object.keys(characters)) {
    const s = createRound({}, id);
    const pool = availableRelics(s);
    assert.equal(pool.filter(k => relics[k].tier === 'common').length, 11);
    for (const k of ['extendedMag','ammoReturn','quickMagazine','tacticalStock','barrel','splitter']) {
      assert.equal(pool.includes(k), id === 'scout');
    }
    assert.ok(!pool.includes('penetrator'));
    assert.ok(pool.includes('heart'));
    assert.ok(pool.includes('guardBattery'));
    enterFloor(s, true);
    for (const slot of s.goldShop.stock) assert.ok(pool.includes(slot.key));
    for (const slot of s.exchangeStock.filter(o => o.tier !== 'scarlet')) {
      assert.ok(pool.includes(slot.key));
    }
  }
});

test('extra capacity works for R, regular reload and stage transitions, removal clamps current ammo', () => {
  const s = createRound({});
  changeRelic(s,'extendedMag',2);
  assert.equal(magazineCapacity(s),24);
  useShooterSkill(s,'e');
  assert.equal(s.shooter.ammo,18);
  useShooterSkill(s,'r');
  assert.equal(s.shooter.ammo,24);
  enterFloor(s);
  assert.equal(s.shooter.ammo,24);
  s.shooter.ammo = 1;
  spendRound(s,{});
  updateShooter(s,2);
  assert.equal(s.shooter.ammo,24);
  changeRelic(s,'extendedMag',-1);
  assert.equal(s.shooter.ammo,21);
});

test('a returned final round never triggers empty-magazine talents', t => {
  const s = createRound({});
  changeRelic(s,'ammoReturn');
  s.talentRanks.lastRound = 2;
  s.cooldowns.r = 10;
  s.shooter.ammo = 1;
  let roll = 0.09;
  t.mock.method(Math,'random',()=>roll);
  spendRound(s,{hit:true});
  assert.equal(s.shooter.ammo,1);
  assert.equal(s.shooter.reload,0);
  assert.equal(s.cooldowns.r,10);
  roll = 0.11;
  spendRound(s,{hit:true});
  assert.equal(s.shooter.ammo,0);
  assert.equal(s.cooldowns.r,8);
});

test('battery recharges after eight undamaged seconds, stress and stimulant expire on battle time', () => {
  const s = createRound({});
  const advance = dt => update(s,{},new Set(),dt);
  s.spawnIn = 100;
  // 禁止原地停留触发落雷，隔离本次手动受击。
  s.stationary.time = -100;
  const base = playerSpeed(s), rate = attackSpeed(s);
  for (const key of ['guardBattery','stressBeacon','stimulant']) changeRelic(s,key,2);
  advance(7);
  assert.equal(s.player.shield,0);
  damagePlayer(s,1);
  assert.ok(Math.abs(playerSpeed(s) - base * 1.16) < 1e-6);
  advance(2);
  assert.equal(playerSpeed(s),base);
  assert.equal(s.player.shield,0);
  s.enemies.push({kind:'elite',hp:0,x:10,y:10});
  advance(0.1);
  assert.ok(Math.abs(attackSpeed(s) - rate - 0.2) < 1e-6);
  advance(6);
  assert.equal(attackSpeed(s),rate);
  assert.equal(s.player.shield,10);
  grantShield(s,7);
  changeRelic(s,'guardBattery',-2);
  assert.equal(s.player.shield,7);
});

test('old ammo bonus moves to attack once without affecting other sources', () => {
  const data = new Map();
  globalThis.localStorage = {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const s = createRound({});
  delete s.itemVersion;
  s.relics.set('ammo',2);
  s.effects.power = 0.4;
  s.effects.attack = 0.07;
  saveRun(s);
  loadRun();
  const restored = loadRun();
  assert.equal(restored.effects.power,0.3);
  assert.equal(restored.effects.attack,0.17);
  changeRelic(restored,'ammo',-2);
  assert.equal(restored.effects.attack,0.07);
});
