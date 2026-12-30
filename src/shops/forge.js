import { combatBalance } from '../core/balance.js';

export const branchNames = { spread: '散射', heavy: '重击' };
const costs = [0, 0, 15, 25, 35, 50];

// 同一条路线在不同攻击方式上分别表现为弹量、波数、环绕物或扇形斩击。
export function forgeOptions(weapon) {
  const level = weapon.level + 1;
  if (level > 5) return [];
  const option = (branch, name, detail) => ({ branch, name, detail, cost: costs[level] });
  if (level === 2) return [option(null, '精锻', '武器伤害 +25%')];
  if (level === 3) return [
    option('spread', '散射', '每批增加 1 个攻击单位，追加单位造成 50% 伤害'),
    option('heavy', '重击', '每第三轮造成 2.5 倍伤害')
  ];
  if (weapon.branch === 'spread') {
    return level === 4
      ? [option('spread', '扩展', '每批再增加 1 个攻击单位')]
      : [option('spread', '觉醒 · 齐放', '每批再增加 1 个攻击单位，所有追加单位获得全额伤害')];
  }
  return level === 4
    ? [option('heavy', '蓄力', '每第二轮造成 2.5 倍伤害')]
    : [option('heavy', '觉醒 · 崩裂', '每第二轮造成 3 倍伤害，命中引发范围冲击')];
}

export function upgradeWeapon(state, key, branch) {
  const weapon = state.weapons[key];
  if (state.phase !== 'rest' || !weapon) return false;
  const option = forgeOptions(weapon).find(item => item.branch === branch);
  if (!option || state.gold < option.cost) return false;
  state.gold -= option.cost;
  weapon.level++;
  if (weapon.level === 3 || weapon.level === 5) state.surge = combatBalance.surge.seconds;
  weapon.branch = branch;
  weapon.rounds = 0;
  return true;
}

export function forgeMenuItem(state, key, name, showForge, enterPanel) {
  const weapon = state.weapons[key];
  const upgrades = forgeOptions(weapon);
  const label = name + ' Lv.' + weapon.level;
  const route = branchNames[weapon.branch] ?? '';
  return {
    label,
    detail: upgrades.length ? route + ' 强化 · ' + upgrades[0].cost + ' 金' : route + ' · 已觉醒',
    disabled: !upgrades.length,
    select: () => {
      const choices = upgrades.map(option => ({
        label: option.name,
        tier: option.branch ? {
          name: weapon.level === 4 ? '觉醒' : branchNames[option.branch],
          color: option.branch === 'spread' ? '#74baff' : '#ffc453'
        } : undefined,
        detail: option.detail + ' · ' + option.cost + ' 金',
        disabled: state.gold < option.cost,
        select: () => {
          upgradeWeapon(state, key, option.branch);
          showForge();
        }
      }));
      enterPanel('forge', label, '持有 ' + state.gold + ' 金币 · 选定分支后本局锁定', [
        ...choices, { label: '返回', select: showForge }
      ]);
    }
  };
}

const skillCosts = [0, 20, 35, 55];

export function upgradeSkill(state, key) {
  if (state.phase !== 'rest' || !['e', 'r'].includes(key)) return false;
  const cost = skillCosts[state.skillLevels[key]];
  if (!cost || state.gold < cost) return false;
  state.gold -= cost;
  state.skillLevels[key]++;
  if (state.skillLevels[key] === 4) state.surge = combatBalance.surge.seconds;
  return true;
}

export function skillMenuItem(state, key, refresh) {
  const level = state.skillLevels[key];
  const cost = skillCosts[level];
  return {
    label: key.toUpperCase() + ' · ' + state.kit[key].name + ' Lv.' + level,
    detail: cost ? `伤害 +30% · 冷却恢复 +15% · ${cost} 金` : '已满级',
    disabled: !cost || state.gold < cost,
    select: () => { if (upgradeSkill(state, key)) refresh(); }
  };
}
