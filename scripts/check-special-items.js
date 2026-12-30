import { createRound } from '../src/combat/combat.js';
import { changeRelic } from '../src/shops/economy.js';
import { relics } from '../src/items/definitions.js';
import { specialPool } from '../src/items/specialItems.js';
import { cast, cooldown, updateSkills } from '../src/combat/skills.js';
import { updateShooter } from '../src/characters/scout/shooter.js';
import { updateWeapons, updateProjectiles } from '../src/combat/weapons.js';
import { damagePlayer, playerArmor, playerSpeed, resistanceMultiplier } from '../src/combat/stats.js';

// 隔离换弹和 R 覆盖率。关闭暴击，靶子无行动，不代表常规跑图的胜率。
function sample(keys, healthRatio = 1) {
  const state = createRound({});
  state.effects.crit = 0;
  state.terrain = [];
  for (const key of keys) changeRelic(state, key);
  state.player.hp = state.player.maxHp * healthRatio;
  const target = { x: state.player.x + 160, y: state.player.y, r: 30, hp: 100000, armor: 30 };
  state.enemies = [target];
  const dt = 1 / 60, seconds = 180;
  for (let frame = 0; frame < seconds / dt; frame++) {
    state.elapsed += dt;
    updateSkills(state, dt);
    updateShooter(state, dt);
    if (!state.cooldowns.r) cast(state, 'r');
    updateWeapons(state, {}, dt);
    updateProjectiles(state, dt);
  }
  const hp = state.player.hp;
  damagePlayer(state, 20 * resistanceMultiplier(playerArmor(state)));
  return {
    items: keys.map(key => relics[key].name).join(' + ') || '无遗物',
    health: healthRatio, dps: +((100000 - target.hp) / seconds).toFixed(3),
    speed: +playerSpeed(state).toFixed(2), r: +cooldown(state, 'r').toFixed(2),
    hpLoss: +(hp - state.player.hp).toFixed(2)
  };
}

const results = [sample([])];
for (const key of [...specialPool('scarlet'), ...specialPool('abyss')]) results.push(sample([key]));
results.push(sample(['lastChalice'], 0.5), sample(['brokenIdol','lastChalice'], 0.5),
  sample(['hungryEngine', 'forbiddenClock']), sample(['hungryEngine', 'hungryEngine']));
console.table(results);
