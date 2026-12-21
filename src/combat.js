import { combatBalance, enemies, viewport, world } from './data/balance.js';
import { characters, defaultCharacter } from './data/characters.js';
import { experience, relics, talents } from './data/progression.js';
import { clamp, distance } from './math.js';
import { createWeapon, updateWeapons, updateProjectiles } from './weapons.js';

const { width, height } = world;

export function createRound(progress, characterId = defaultCharacter) {
  const character = characters[characterId];
  const maxHp = character.maxHp + progress.health * talents.health.value;
  return {
    character,
    player: { x: width / 2, y: height / 2, r: character.radius, hp: maxHp, maxHp, invulnerable: 0 },
    enemies: [], bullets: [], bombs: [], gems: [], rings: [], elapsed: 0, spawnIn: enemies.firstSpawn,
    weapons: Object.fromEntries(character.startingWeapons.map(key => [key, createWeapon()])), relics: new Set(),
    level: 1, xp: 0, xpNeeded: experience.start, kills: 0
  };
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
  const radius = 10;
  const position = spawnPosition(state.player, radius);
  const life = 1 + Math.floor(state.elapsed / enemies.healthStepSeconds);
  const speedBonus = enemies.extraSpeedLimit * state.elapsed / (state.elapsed + enemies.speedRampSeconds);
  const enemy = {
    ...position,
    r: radius, hp: life, speed: enemies.baseSpeed + Math.random() * enemies.speedVariation + speedBonus,
    hitIn: 0, slowIn: 0
  };
  state.enemies.push(enemy);
}

function moveEnemies(state, delta) {
  const player = state.player;
  for (const enemy of state.enemies) {
    const gap = distance(player, enemy) || 1;
    const step = Math.min(gap, enemy.speed * (enemy.slowIn > 0 ? enemies.slowedSpeedMultiplier : 1) * delta);
    enemy.x += (player.x - enemy.x) * step / gap;
    enemy.y += (player.y - enemy.y) * step / gap;
    enemy.hitIn = Math.max(0, enemy.hitIn - delta);
    enemy.slowIn = Math.max(0, enemy.slowIn - delta);
  }
}

function collectExperience(state, delta) {
  const player = state.player;
  const pullRange = combatBalance.magnetRadius * (state.relics.has('magnet') ? relics.magnet.rangeMultiplier : 1);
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
  state.elapsed += delta;

  const dx = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
  const dy = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
  const relicSpeed = state.relics.has('boots') ? relics.boots.speedBonus : 0;
  const speed = state.character.speed * (1 + progress.speed * talents.speed.value + relicSpeed);
  const movement = speed * delta / (Math.hypot(dx, dy) || 1);
  player.x = clamp(player.x + dx * movement, player.r, width - player.r);
  player.y = clamp(player.y + dy * movement, player.r, height - player.r);
  player.invulnerable = Math.max(0, player.invulnerable - delta);

  state.spawnIn -= delta;
  if (state.spawnIn <= 0) {
    state.spawnIn += enemies.minSpawnInterval + enemies.initialSpawnExtra / (1 + state.elapsed / enemies.spawnRampSeconds);
    if (state.enemies.length < enemies.maxOnScreen) spawnEnemy(state);
  }

  updateWeapons(state, progress, delta);
  moveEnemies(state, delta);
  updateProjectiles(state, delta);
  // 先结算击杀，再检查玩家受击，避免已死亡的敌人继续造成接触伤害。
  state.enemies = state.enemies.filter(enemy => {
    if (enemy.hp > 0) return true;
    // 墙外击杀的经验落在最近的可达位置。
    state.gems.push({ x: clamp(enemy.x, 8, width - 8), y: clamp(enemy.y, 8, height - 8) });
    state.kills += 1;
    if (state.relics.has('heart') && state.kills % relics.heart.everyKills === 0) {
      player.hp = Math.min(player.maxHp, player.hp + relics.heart.heal);
    }
    return false;
  });

  if (!player.invulnerable && state.enemies.some(enemy => distance(player, enemy) < enemy.r + player.r)) {
    const incomingDamage = enemies.baseDamage + Math.floor(state.elapsed / enemies.damageStepSeconds) * enemies.damageStep;
    const armor = state.relics.has('armor') ? relics.armor.damageMultiplier : 1;
    player.hp = Math.max(0, player.hp - Math.round(incomingDamage * armor));
    player.invulnerable = combatBalance.hitProtection;
  }
  if (!player.hp) return;

  collectExperience(state, delta);
}
