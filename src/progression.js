import { experience, relics, upgrades, upgradeTier, weaponDraft } from './data/progression.js';
import { weaponTypes } from './data/weapons.js';
import { createWeapon } from './weapons.js';

const countNames = { pulse: '波数', orbit: '火球数量' };

function upgradeDetail(key, name, bonus) {
  if (key === 'interval' || key === 'damage') return `${name} +${bonus}%`;
  const unit = key === 'bursts' ? '连发批数' : name;
  return `${unit} +1，追加攻击造成 ${bonus}% 伤害`;
}

function drawImprovement(pool, random) {
  const total = pool.reduce((sum, option) => sum + option.weight, 0);
  let roll = random() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= pool[i].weight;
    if (roll < 0) return pool.splice(i, 1)[0];
  }
}

function drawOne(pool, random) {
  const index = Math.floor(random() * pool.length);
  return pool.splice(index, 1)[0];
}

export function getLevelUp(state, random = Math.random) {
  if (state.xp < state.xpNeeded) return;
  state.xp -= state.xpNeeded;
  state.level += 1;
  state.xpNeeded = Math.min(experience.limit, state.xpNeeded + experience.increase);
  const guaranteed = state.level === 2 || state.level % weaponDraft.guaranteeEvery === 0;
  if (state.level % experience.relicEvery === 0) {
    const available = Object.entries(relics).filter(([key]) => !state.relics.has(key));
    const choices = [];
    while (available.length && choices.length < 3) {
      const [key, relic] = drawOne(available, random);
      choices.push({ label: relic.name, detail: relic.detail, apply: () => state.relics.add(key) });
    }
    if (choices.length) {
      // 重合等级先选遗物，再展示保底武器，整次只扣一次经验。
      const offer = { kind: 'relic', choices };
      if (guaranteed) offer.followUp = drawWeapons(state, random, true);
      return offer;
    }
  }
  return drawWeapons(state, random, guaranteed);
}

function drawWeapons(state, random, guaranteed) {
  const unlocks = [];
  const improvements = [];
  for (const [key, type] of Object.entries(weaponTypes)) {
    const weapon = state.weapons[key];
    if (!weapon) {
      if (type.draft !== false) {
        unlocks.push({ label: `解锁${type.name}`, detail: type.detail, apply: () => { state.weapons[key] = createWeapon(); } });
      }
      continue;
    }
    for (const upgrade of upgrades) {
      if (type.behavior === 'orbit' && upgrade.key === 'bursts') continue;
      const tier = upgradeTier(type, upgrade.key);
      const level = weapon[upgrade.key];
      if (level >= tier.limit) continue;
      const name = upgrade.key === 'count' ? countNames[type.behavior] || upgrade.name : upgrade.name;
      const label = `${type.name} · ${name}`;
      const effect = upgradeDetail(upgrade.key, name, tier.bonus);
      const detail = `${level + 1}/${tier.limit} · ${effect}`;
      improvements.push({ label, detail, tier, weight: tier.weight, apply: () => { weapon[upgrade.key] = level + 1; } });
    }
  }
  // 先抽类别再抽具体内容，已有武器数量不会稀释新武器的概率。
  const choices = [];
  if (guaranteed && unlocks.length) choices.push(drawOne(unlocks, random));
  while (choices.length < 3 && (unlocks.length || improvements.length)) {
    const unlock = !improvements.length || (unlocks.length && random() < weaponDraft.unlockChance);
    choices.push(unlock ? drawOne(unlocks, random) : drawImprovement(improvements, random));
  }
  return choices.length ? { kind: 'weapon', choices } : null;
}
