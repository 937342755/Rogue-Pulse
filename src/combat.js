import { kits } from './data/skills.js';
import { shorten, updateSkills } from './skills.js';
import { resolveCover } from './terrain.js';
import { campaign, combatBalance, difficulties, enemies, enemyGrowth, viewport, world } from './data/balance.js';
import { clearFloor, dropLoot, enterFloor } from './expedition.js';
import { enemyActions, makeEnemy, updateHostile, updateLightning, updateTrap } from './threats.js';
import { characters, defaultCharacter } from './data/characters.js';
import { areaHit, updateEffects } from './effects.js';
import { experience, relics, talents } from './data/progression.js';
import { clamp, distance } from './math.js';
import { createWeapon, updateWeapons, updateProjectiles } from './weapons.js';

const { width, height } = world;

export function createRound(progress, characterId = defaultCharacter, difficulty = difficulties.normal) {
  const character = characters[characterId];
  const hero = progress.heroes?.[characterId] ?? progress;
  const kit = kits[characterId];
  const trait = kit?.traits[hero.active];
  const stat = key => (hero[key] ?? 0) * talents[key].value;
  const maxHp = character.maxHp + stat('health');
  const effects = { ...character.effects, attack: stat('damage'), lifesteal: stat('lifesteal'),
    defense: stat('defense'), speed: stat('speed') };
  effects.haste = (effects.haste ?? 0) + stat('haste');
  for (const [key, value] of Object.entries(trait?.[2] ?? {})) effects[key] = (effects[key] ?? 0) + value;
  const weapons = { [character.attack]: createWeapon() };
  const state = {
    floor: 1, cycle: 1, difficulty, cycleTime: 0, gold: 0, relicCount: 0,
    shards: Object.fromEntries(Object.keys(campaign.shardCost).map(tier => [tier, 0])),
    character, effects, kit, trait, skillLevels: { e: 1, r: 1 }, cooldowns: { e: 0, r: 0 }, waves: [], overdrive: 0,
    picks: [], crits: 0, droneIn: 0, echoes: [],
    player: { x: width / 2, y: height / 2, r: character.radius, hp: maxHp, maxHp, invulnerable: 0 },
    elapsed: 0, surge: 0, weapons, relics: new Map(),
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
  const elite = state.eliteIn <= 0;
  if (elite) state.eliteIn = campaign.eliteEvery;
  const ranged = state.floorTime > 5 && Math.random() < 0.15 + 0.04 * state.floor;
  const kind = elite ? 'elite' : ranged ? 'ranged' : 'grunt';
  state.enemies.push(makeEnemy(state, spawnPosition(state.player, elite ? 17 : 10), kind));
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
    enemyActions(state, enemy, delta);
    const gap = distance(player, enemy) || 1;
    const speed = enemy.slowIn > 0 ? enemy.speed * enemies.slowedSpeedMultiplier : enemy.speed;
    const stop = enemy.kind === 'ranged' ? 210 : 0;
    const step = enemy.frozen > 0 ? 0 : Math.min(Math.max(0, gap - stop), speed * delta);
    enemy.x += (player.x - enemy.x) * step / gap;
    enemy.y += (player.y - enemy.y) * step / gap;
    resolveCover(state.terrain, enemy, step, player);
    enemy.hitIn = Math.max(0, enemy.hitIn - delta);
    enemy.slowIn = Math.max(0, enemy.slowIn - delta);
  }
}

function collectExperience(state, delta) {
  const player = state.player;
  const pullRange = combatBalance.magnetRadius * (1 + (state.relics.get('magnet') ?? 0) * (relics.magnet.rangeMultiplier - 1));
  state.gems = state.gems.filter(gem => {
    const gap = distance(player, gem);
    if (gap <= combatBalance.pickupRadius) {
      state.xp += 1;
      return false;
    }
    if (gap < pullRange) {
      const pull = Math.min(gap, combatBalance.magnetSpeed * delta) / gap;
      gem.x += (player.x - gem.x) * pull;
      gem.y += (player.y - gem.y) * pull;
    }
    return true;
  });
}

export function update(state, progress, keys, delta) {
  const player = state.player;
  state.noticeTime -= delta;

  const dx = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
  const dy = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
  const relicSpeed = (state.relics.get('boots') ?? 0) * relics.boots.speedBonus;
  const speed = state.character.speed * (1 + state.effects.speed + relicSpeed);
  const movement = speed * delta / (Math.hypot(dx, dy) || 1);
  const rest = state.phase === 'rest';
  const left = rest ? width / 2 - 310 : player.r;
  const top = rest ? height / 2 - 175 : player.r;
  player.x = clamp(player.x + dx * movement, left, width - left);
  player.y = clamp(player.y + dy * movement, top, height - top);
  if (rest) return;
  resolveCover(state.terrain, player);
  if (state.phase === 'cleared') {
    collectExperience(state, delta);
    return;
  }
  state.elapsed += delta;
  state.cycleTime += delta;
  state.floorTime += delta;
  state.eliteIn -= delta;
  state.incoming = 0;
  updateTrap(state, delta);
  updateLightning(state, delta);
  player.invulnerable = Math.max(0, player.invulnerable - delta);

  state.spawnIn -= delta;
  if (state.spawnIn <= 0) {
    state.spawnIn += state.boss ? 2.2 : enemies.minSpawnInterval + enemies.initialSpawnExtra / (1 + state.cycleTime / enemies.spawnRampSeconds);
    if (state.enemies.length < enemies.maxOnScreen) spawnEnemy(state);
  }

  updateEffects(state, delta);
  updateSkills(state, delta);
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
    deaths.push(enemy);
    // 墙外击杀的经验落在最近的可达位置。
    state.gems.push({ x: clamp(enemy.x, 8, width - 8), y: clamp(enemy.y, 8, height - 8) });
    state.kills += 1;
    state.floorKills++;
    if (effects.killE) shorten(state, 'e', effects.killE);
    dropLoot(state, enemy);
    if (effects.drain && state.kills % 6 === 0) player.hp = Math.min(player.maxHp, player.hp + effects.drain);
    if (state.relics.has('heart') && state.kills % relics.heart.everyKills === 0) {
      player.hp = Math.min(player.maxHp, player.hp + relics.heart.heal * state.relics.get('heart'));
    }
    return false;
  });
  // 连锁击杀留到下一步结算，避免递归引爆和重复掉落。
  for (const enemy of deaths) {
    if (effects.chain && Math.random() < effects.chain) {
      areaHit(state, enemy, 95 * (1 + (effects.area ?? 0)), 4 * (1 + (effects.chainPower ?? 0)));
    }
    if (effects.spread && enemy.burning > 0) {
      for (const nearby of state.enemies) {
        if (distance(enemy, nearby) <= effects.spread) nearby.burning = 3;
      }
    }
  }

  if (state.boss && state.boss.hp <= 0) {
    state.gold += 30;
    clearFloor(state);
    return;
  }
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0 || distance(player, enemy) >= enemy.r + player.r) continue;
    const base = enemy.kind === 'boss' ? 32 : enemy.kind === 'elite' ? 14 : enemies.baseDamage;
    state.incoming = Math.max(state.incoming, base);
  }
  if (!player.invulnerable && state.incoming) {
    const armor = relics.armor.damageMultiplier ** (state.relics.get('armor') ?? 0);
    const pressure = enemyGrowth(state.cycleTime, enemies.damageDoublingSeconds);
    const damage = Math.max(1, Math.round(state.incoming * pressure * state.difficulty.damage * armor * (1 - effects.defense) * (1 - (effects.guard ?? 0))));
    player.hp = Math.max(0, player.hp - damage);
    if (effects.hurtR) shorten(state, 'r', effects.hurtR);
    if (effects.thorns) areaHit(state, player, 120 * (1 + (effects.retaliation ?? 0)), effects.thorns);
    if (!player.hp && effects.revive) {
      effects.revive--;
      player.hp = Math.ceil(player.maxHp / 2);
    }
    player.invulnerable = combatBalance.hitProtection;
  }
  if (!player.hp) return;

  collectExperience(state, delta);
}
