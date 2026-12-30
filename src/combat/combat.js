import { explore } from '../world/exploration.js';
import { confineZeroBattle, updatePowerStations } from '../world/zeroSector.js';
import { ordinaryRole } from '../enemies/rules.js';
import { updateEnvironment } from '../world/environment.js';
import { creditReward } from '../shops/economy.js';
import { isPlayerKill, registerHealingKill, updateKillHealing } from './killHealing.js';
import { advanceDanger, dangerDamage, dangerSpeed } from '../world/danger.js';
import { kits } from '../characters/skills.js';
import { shorten, updateSkills } from './skills.js';
import { resolveCover } from '../world/terrain.js';
import { campaign, combatBalance, difficulties, earlyMob, earlySkirmish, enemies, viewport, world } from '../core/balance.js';
import { clearFloor, dropLoot, enterFloor } from '../world/expedition.js';
import { enemyActions, makeEnemy, updateHostile, updateLightning, updateTrap } from '../enemies/threats.js';
import { characters, defaultCharacter } from '../characters/roster.js';
import { areaHit, updateEffects } from './effects.js';
import { experience, rarities, relics, talents } from '../items/definitions.js';
import { clamp, distance } from '../core/math.js';
import { createWeapon, updateWeapons, updateProjectiles } from './weapons.js';
import { hatTarget, shooterKill, updateShooter } from '../characters/scout/shooter.js';
import { shooterRules } from '../characters/scout/rules.js';
import { damagePlayer, healingMultiplier, playerArmor, playerSpeed, resistanceMultiplier, restoreHealth } from './stats.js';

const { width, height } = world;

export function createRound(progress, characterId = defaultCharacter, difficulty = difficulties.normal) {
  const character = characters[characterId];
  const hero = progress.heroes?.[characterId] ?? progress;
  const kit = kits[characterId];
  const trait = kit?.traits[hero.active];
  const stat = key => (hero[key] ?? 0) * talents[key].value;
  const maxHp = character.maxHp + stat('health');
  const effects = { speed: 0, ...character.effects };
  for (const [key, { effect }] of Object.entries(talents)) {
    if (effect) effects[effect] = (effects[effect] ?? 0) + stat(key);
  }
  for (const [key, value] of Object.entries(trait?.[2] ?? {})) effects[key] = (effects[key] ?? 0) + value;
  const weapons = { [character.attack]: createWeapon() };
  const state = {
    itemVersion: 5, progressionVersion: 2, marketVersion: 3, floor: 1, cycle: 1, difficulty, cycleTime: 0, gold: 0, cores: 0, specialShards: 0, relicCount: 0,
    shards: Object.fromEntries(Object.keys(rarities).map(tier => [tier, 0])),
    potionVersion: 2, characterId, character, effects, kit, trait, skillLevels: { e: 1, r: 1 }, cooldowns: { e: 0, r: 0 }, waves: [], overdrive: 0,
    picks: [], talentRanks: {}, crits: 0, droneIn: 0, echoes: [],
    player: { x: width / 2, y: height / 2, r: character.radius, hp: maxHp, maxHp, shield: 0, slowIn: 0, slowAmount: 0, invulnerable: 0 },
    elapsed: 0, surge: 0, weapons, relics: new Map(),
    relicHistory: [], relicSequence: 0, killHealing: { kills: 0, readyAt: 0 },
    level: 1, xp: 0, xpNeeded: experience.start, kills: 0
  };
  enterFloor(state);
  return state;
}

// 出生点跟随镜头，四个方向始终开放，地图边界只约束玩家。
export function spawnPosition(player, radius, random = Math.random) {
  const halfWidth = viewport.width / 2 + radius + 4;
  const halfHeight = viewport.height / 2 + radius + 4;
  const edge = Math.floor(random() * 4);
  const side = edge % 2 === 0 ? -1 : 1;
  const offset = random() * 2 - 1;
  return {
    x: player.x + halfWidth * (edge < 2 ? side : offset),
    y: player.y + halfHeight * (edge < 2 ? offset : side)
  };
}

function spawnEnemy(state) {
  // 精英增援只有探索阶段会出现。
  const elite = state.phase === 'explore' && state.eliteIn <= 0;
  if (elite) state.eliteIn = campaign.eliteEvery * (state.danger >= 1 ? 0.6 : 1);
  const ranged = state.floorTime > 5 && Math.random() < 0.15 + 0.04 * state.floor;
  const kind = elite ? 'elite' : ordinaryRole(state.floor, ranged);
  const count = elite && state.danger >= 4 ? 2 : 1;
  for (let i = 0; i < count && state.enemies.length < enemies.maxOnScreen; i++) {
    const reinforced = kind === 'grunt' && earlyMob(state, { kind }) && Math.random() < earlySkirmish.reinforcedChance;
    state.enemies.push(makeEnemy(state, spawnPosition(state.player, elite ? 21 : 10), kind, reinforced));
  }
}

function moveEnemies(state, delta) {
  const player = state.player;
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    // 大地图长距离移动时，让掉队的小怪从镜头外重新追击，避免占满刷怪名额。
    if (enemy.kind !== 'boss' && enemy.kind !== 'elite' && distance(player, enemy) > viewport.width * 1.6) {
      Object.assign(enemy, spawnPosition(player, enemy.r));
      resolveCover(state.terrain, enemy);
    }
    const target = state.shooter ? hatTarget(state, enemy) : player;
    enemyActions(state, enemy, delta, target);
    const gap = distance(target, enemy) || 1;
    const speed = (enemy.slowIn > 0 ? enemy.speed * enemies.slowedSpeedMultiplier : enemy.speed) * (enemy.environmentSlow ?? 1);
    enemy.environmentSlow = 1;
    const stop = target !== player ? 12 : ['ranged','bomber'].includes(enemy.kind) ? 210 : 0;
    const moveRate = (state.phase === 'cleared' ? campaign.aftermath.moveRate : 1) * (enemy.kind === 'boss' ? 1 : dangerSpeed(state.danger));
    const step = enemy.frozen > 0 || enemy.windup || enemy.busy ? 0 : Math.min(Math.max(0, gap - stop), speed * moveRate * delta);
    enemy.x += (target.x - enemy.x) * step / gap;
    enemy.y += (target.y - enemy.y) * step / gap;
    resolveCover(state.terrain, enemy, step, target);
    enemy.hitIn = Math.max(0, enemy.hitIn - delta);
    enemy.slowIn = Math.max(0, enemy.slowIn - delta);
  }
}

export function update(state, progress, keys, delta, joystick) {
  const player = state.player;
  state.noticeTime -= delta;

  const dx = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')) + (joystick?.x ?? 0);
  const dy = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp')) + (joystick?.y ?? 0);
  const speed = playerSpeed(state);
  const movement = speed * delta / Math.max(1, Math.hypot(dx, dy));
  const rest = state.phase === 'rest';
  const left = rest ? width / 2 - 310 : player.r;
  const top = rest ? height / 2 - 175 : player.r;
  const { x, y } = player;
  const shooter = state.shooter;
  const input = Math.hypot(dx, dy);
  if (shooter && input > 0.01) shooter.movement = { x: dx / input, y: dy / input };
  const roll = shooter?.roll > 0 ? shooter.rollDirection : null;
  const rollDistance = roll ? shooterRules.rollSpeed * Math.min(delta, shooter.roll) : 0;
  player.x = clamp(player.x + (roll ? roll.x * rollDistance : dx * movement), left, width - left);
  player.y = clamp(player.y + (roll ? roll.y * rollDistance : dy * movement), top, height - top);
  if (roll) shooter.roll = Math.max(0, shooter.roll - delta);
  if (!rest) resolveCover(state.terrain, player);
  confineZeroBattle(state);
  explore(state);
  // 按碰撞修正后的实际位移换步，休息区也能走动，顶墙时停止跑步。
  const sprite = state.scout ?? state.meiyan;
  if (sprite) {
    sprite.time += delta;
    const travel = Math.hypot(player.x - x, player.y - y);
    sprite.moving = travel > 0.01;
    sprite.stride = sprite.moving ? (sprite.stride + travel) % 72 : 0;
    if (player.x !== x) sprite.facing = Math.sign(player.x - x);
  }
  if (rest) {
    if (state.bullets.length || state.rings.length) updateProjectiles(state,delta);
    return;
  }
  const aftermath = state.phase === 'cleared';
  const safe = aftermath && state.elapsed < state.safeUntil;
  state.elapsed += delta;
  state.floorTime += delta;
  // 仅补到电池提供的护盾下限，不覆盖其他来源的更高护盾。
  if (state.effects.batteryShield && state.elapsed >= state.shieldReadyAt) {
    const gained = Math.max(0, state.effects.batteryShield * healingMultiplier(state) - player.shield);
    player.shield += gained;
    player.batteryCharge = (player.batteryCharge ?? 0) + gained;
  }
  if (safe && !state.enemies.length && !state.hostile.length) {
    updateEffects(state, delta);
    updateSkills(state, delta);
    if (shooter) updateShooter(state, delta);
    // 停刷并不冻结已发射的子弹，最后一只噬金箱死亡后也要收尾。
    updateProjectiles(state, delta);
    updateKillHealing(state);
    return;
  }
  if (!safe) state.cycleTime += delta * (aftermath ? campaign.aftermath.cycleTimeRate : 1);
  state.eliteIn -= delta;
  if (!safe) advanceDanger(state, delta);
  state.incoming = state.bossIncoming = 0;
  updateEnvironment(state, delta);
  if (!state.zeroSector || state.phase !== 'boss') {
    updateTrap(state, delta);
    updateLightning(state, delta);
  }
  player.invulnerable = Math.max(0, player.invulnerable - delta);
  player.slowIn = Math.max(0, player.slowIn - delta);

  if (!safe && state.phase !== 'boss') state.spawnIn -= delta;
  if (!safe && state.phase !== 'boss' && state.spawnIn <= 0) {
    if (aftermath) state.spawnIn += campaign.aftermath.spawnInterval;
    else {
      const interval = enemies.minSpawnInterval + enemies.initialSpawnExtra / (1 + state.cycleTime / enemies.spawnRampSeconds);
      const earlyRate = state.floor <= earlySkirmish.lastFloor ? earlySkirmish.spawnInterval : 1;
      state.spawnIn += interval * earlyRate / (1 + Math.min(0.6, state.danger * 0.015));
    }
    if (state.enemies.length < enemies.maxOnScreen) spawnEnemy(state);
  }

  updateEffects(state, delta);
  updateSkills(state, delta);
  if (shooter) updateShooter(state, delta);
  updateWeapons(state, progress, delta);
  state.surge = Math.max(0, state.surge - delta);
  moveEnemies(state, delta);
  updateHostile(state, delta);
  updateProjectiles(state, delta);
  // 先结算击杀，再检查玩家受击，避免已死亡的敌人继续造成接触伤害。
  const effects = state.effects;
  const deaths = [];
  state.enemies = state.enemies.filter(enemy => {
    if (enemy.hp > 0) return true;
    if (enemy.deathSettled) return false;
    enemy.deathSettled = true;
    deaths.push(enemy);
    if (!isPlayerKill(enemy)) return false;
    if (shooter) shooterKill(state, enemy);
    if (enemy.kind === 'elite' && effects.eliteHaste) {
      state.stimulantUntil = state.elapsed + relics.stimulant.duration;
    }
    state.kills += 1;
    if (enemy.kind !== 'boss') state.floorKills++;
    const xpRate = aftermath ? campaign.aftermath.xpRate : earlyMob(state, enemy) ? earlySkirmish.xpRate : 100;
    creditReward(state, 'xp', experience.perKill * xpRate * (enemy.kind === 'elite' ? experience.eliteMultiplier : 1));
    if (effects.killE) shorten(state, 'e', effects.killE);
    dropLoot(state, enemy);
    if (effects.drain && state.kills % 6 === 0) restoreHealth(state, effects.drain);
    registerHealingKill(state);
    updateKillHealing(state);
    return false;
  });
  updatePowerStations(state);
  // 连锁击杀留到下一步结算，避免递归引爆和重复掉落。
  for (const enemy of deaths) {
    if (!isPlayerKill(enemy)) continue;
    if (effects.chain && Math.random() < effects.chain) {
      areaHit(state, enemy, 95 * (1 + (effects.area ?? 0)), 4 * (1 + (effects.chainPower ?? 0)));
    }
    if (effects.spread && enemy.burning > 0) {
      for (const nearby of state.enemies) {
        if (distance(enemy, nearby) <= effects.spread) nearby.burning = 3;
      }
    }
  }

  updateKillHealing(state);
  const relay = state.relay;
  if (relay && distance(relay, player) <= relay.radius) {
    const rate = state.boss?.hp <= 0 ? campaign.relayAfterBossRate : 1;
    relay.time = Math.min(relay.needed, relay.time + delta * rate);
  }
  if (state.boss && state.boss.hp <= 0 && !state.bossDefeated) {
    state.bossDefeated = true;
    state.dangerTime = 0;
  }
  if (state.boss && state.boss.hp <= 0 && (!relay || relay.time >= relay.needed)) {
    clearFloor(state);
    return;
  }
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0 || distance(player, enemy) >= enemy.r + player.r) continue;
    if (enemy.kind === 'boss') {
      state.bossIncoming = Math.max(state.bossIncoming, enemy.attack * 0.6);
      continue;
    }
    const base = enemy.kind === 'elite' ? 14 : enemies.baseDamage;
    state.incoming = Math.max(state.incoming, base * (enemy.attack ?? 1));
  }
  // 两类攻击独立计算成长，同帧只取最高伤害。
  const incoming = Math.max(state.incoming * dangerDamage(state.danger), state.bossIncoming);
  if (!player.invulnerable && incoming) {
    const damage = Math.max(0.01, incoming * state.difficulty.damage
      * resistanceMultiplier(playerArmor(state)) * (1 - (effects.guard ?? 0)));
    damagePlayer(state, damage);
    if (effects.hurtR) shorten(state, 'r', effects.hurtR);
    if (effects.thorns) areaHit(state, player, 120 * (1 + (effects.retaliation ?? 0)), effects.thorns);
    if (!player.hp && effects.revive) {
      effects.revive--;
      player.hp = Math.ceil(player.maxHp / 2);
    }
    player.invulnerable = combatBalance.hitProtection;
  }
}
