import { campaign } from '../core/balance.js';
import { rarities } from '../items/definitions.js';
import { magazineCapacity, shooterRules } from '../characters/scout/rules.js';
import { weaponTypes } from '../combat/weaponTypes.js';
import { branchNames } from '../shops/forge.js';
import { growthIcon } from '../progression/growthIcons.js';
import { iconElement } from '../items/itemIcons.js';
import { drawMeiyan } from '../characters/meiyan/meiyan.js';
import { drawScout } from '../characters/scout/scout.js';
import { shooterReloadTime } from '../characters/scout/shooter.js';
import { skillIcon } from './skillIcons.js';
import { cooldown } from '../combat/skills.js';
import { runTalents } from '../characters/scout/talents.js';
import { talentIcon } from '../progression/talentView.js';
import { expectedCores, coreDifficultyRate } from '../shops/starEconomy.js';
import {
  attackPower, attackRange, attackSpeed, canSurviveLethalHit, critChance, critMultiplier,
  healingMultiplier, playerArmor, playerSpeed, rifleSpeed, skillHaste
} from '../combat/stats.js';

function node(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

const number = value => Number(value.toFixed(2));
const percent = value => number(value * 100) + '%';
const bonus = value => (value >= 1 ? '+' : '') + percent(value - 1);
const seconds = value => (Math.ceil(value * 10) / 10) + ' 秒';

function attributes(state) {
  const fx = state.effects;
  const rows = [
    ['damage', '普攻加成', bonus(attackPower(state))],
    ['haste', '攻速加成', bonus(attackSpeed(state) * rifleSpeed(state.shooter))],
    ['crit', '暴击率', percent(critChance(state))],
    ['critDamage', '暴击伤害', percent(critMultiplier(state))],
    ['armorPenetration', '护甲穿透', fx.armorPenetration ?? 0],
    ['defense', '护甲', number(playerArmor(state))],
    ['healing', '治疗护盾', percent(healingMultiplier(state))],
    ['slowResistance', '减速抗性', percent(fx.slowResistance ?? 0)],
    ['speed', '移动速度', Math.round(playerSpeed(state))],
    ['skillHaste', '技能急速', number(skillHaste(state))]
  ];
  if (state.shooter) rows.push(['range', '攻击距离', number(attackRange(state, shooterRules.range) / 40) + ' 格']);
  return rows;
}

function statuses(state) {
  const { player, shooter } = state;
  const wait = (player.protectedUntil ?? 0) - state.elapsed;
  const ready = canSurviveLethalHit(state);
  const status = wait > 0 ? seconds(wait) + '后就绪' : ready ? '就绪' : '生命不足';
  const list = [{
    icon: 'defense', name: '致命保护', meta: status, color: ready ? '#63f6cd' : '#ffbc69',
    detail: '所有难度均可生效。生命高于 90% 时抵挡一次致命伤害，保留 1 点生命。冷却 60 秒。'
  }];
  if (state.stressUntil > state.elapsed) list.push({ icon: 'speed', name: '应激装置', meta: seconds(state.stressUntil - state.elapsed), detail: '移速 +' + percent(state.effects.stressSpeed) });
  if (state.stimulantUntil > state.elapsed) list.push({ icon: 'haste', name: '战斗兴奋剂', meta: seconds(state.stimulantUntil - state.elapsed), detail: '攻速 +' + percent(state.effects.eliteHaste) });
  if (player.shield > 0) list.push({ icon: 'healing', name: '护盾', meta: Math.ceil(player.shield) + ' 点', detail: '受到伤害时优先扣除护盾。' });
  if (player.invulnerable > 0) list.push({ icon: 'health', name: '无敌', meta: seconds(player.invulnerable), detail: '暂时免疫伤害和新的减速效果。' });
  if (player.slowIn > 0) list.push({ icon: 'slowResistance', name: '减速', meta: seconds(player.slowIn), color: '#ff86ac',
    detail: '移动速度降低 ' + percent(player.slowAmount) + '，减速抗性可抵消部分影响。' });
  if (shooter?.overdrive > 0) list.push({ icon: 'haste', name: state.kit.r.name, meta: seconds(shooter.overdrive), color: '#ffca68',
    detail: `射速 +${percent(shooterRules.overdriveHaste)}，装填速度 +${percent(shooterRules.overdriveReload)}。` });
  if (state.surge > 0) list.push({ icon: 'critDamage', name: '爆发', meta: seconds(state.surge), detail: '暂时提升伤害和攻击速度。' });
  if (state.trait) list.push({ icon: 'crit', name: state.trait[0], meta: '觉醒', detail: state.trait[1] });
  return list;
}

function abilities(state) {
  const key = state.character.attack;
  const weapon = weaponTypes[key];
  const branch = branchNames[state.weapons[key].branch];
  const ammo = state.shooter;
  const reload = ammo && shooterReloadTime(state) / (ammo.overdrive ? 1 + shooterRules.overdriveReload : 1);
  const list = [{
    key: 'attack', label: '普攻', name: weapon.name, color: '#62eeff', detail: ammo ? weapon.detail.replace('18 发', magazineCapacity(state) + ' 发') : weapon.detail,
    meta: ammo ? `弹药 ${ammo.ammo} / ${magazineCapacity(state)} · 当前装填用时 ${number(reload)} 秒` : branch || '自动攻击'
  }];
  for (const key of ['e', 'r']) {
    const skill = state.kit[key];
    const left = state.cooldowns[key];
    list.push({
      key, label: key.toUpperCase(), name: skill.name, detail: skill.detail,
      color: key === 'e' ? '#ff8dbe' : '#ffcf70',
      meta: `冷却 ${number(cooldown(state, key))} 秒 · ${left > 0 ? '剩余 ' + seconds(left) : '已就绪'}`
    });
  }
  return list;
}

// 独立静态姿势，避免背包恰好打开在翻滚、受击闪烁或开火帧。
function portrait(state) {
  const stage = node('div', 'profile-stage');
  const canvas = node('canvas', 'profile-sprite');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.translate(30, 39);
  const pose = { time: 0, stride: 0, facing: 1, shot: -10, storm: -10, rollAt: -10, castAt: -10 };
  if (state.scout) drawScout(ctx, pose, null, false);
  else if (state.meiyan) drawMeiyan(ctx, pose, null, false);
  else {
    ctx.fillStyle = state.character.color;
    ctx.beginPath();
    ctx.arc(2, -7, state.player.r, 0, Math.PI * 2);
    ctx.fill();
  }
  stage.append(canvas, node('strong', 'profile-name', state.character.name));
  return stage;
}

export function renderProfile(container, state) {
  const root = node('div', 'bag-profile');
  const left = node('div', 'profile-left');
  const hp = node('div', 'profile-hp');
  const { player } = state;
  const bar = node('progress', 'profile-bar');
  bar.setAttribute('aria-label', '生命值');
  bar.max = player.maxHp;
  bar.value = player.hp;
  hp.append('生命', node('b', '', Math.ceil(player.hp) + ' / ' + player.maxHp), bar);
  const effects = node('div', 'profile-effects');
  left.append(portrait(state), hp, effects);

  const right = node('div', 'profile-right');
  const stats = node('div', 'profile-stats');
  for (const [key, name, value] of attributes(state)) {
    const cell = node('div', 'profile-stat');
    cell.innerHTML = growthIcon(key);
    cell.append(node('span', '', name), node('b', '', value));
    stats.append(cell);
  }
  const skills = node('div', 'profile-skills');
  const info = node('div', 'profile-info');
  info.hidden = true;
  info.setAttribute('aria-live', 'polite');
  const close = node('button', 'profile-back', '×');
  close.setAttribute('aria-label', '关闭详情');

  // 详情只临时替换属性区，技能和状态图标始终在原位，便于连续对比。
  let active;
  function dismiss() {
    active?.setAttribute('aria-expanded', 'false');
    active = null;
    info.hidden = true;
    stats.hidden = false;
  }
  close.onclick = dismiss;
  function control(entry, svg, className) {
    const button = node('button', className);
    button.innerHTML = svg;
    button.style.setProperty('--accent', entry.color || 'var(--cyan)');
    button.setAttribute('aria-label', [entry.label, entry.name, entry.meta].filter(Boolean).join(' · '));
    button.setAttribute('aria-expanded', 'false');
    button.onclick = () => {
      if (active === button) return dismiss();
      active?.setAttribute('aria-expanded', 'false');
      active = button;
      button.setAttribute('aria-expanded', 'true');
      info.style.setProperty('--accent', entry.color || 'var(--cyan)');
      const title = node('strong', 'profile-heading', entry.name);
      info.replaceChildren(close, title, node('span', '', entry.meta), node('p', '', entry.detail));
      stats.hidden = true;
      info.hidden = false;
      info.scrollTop = 0;
    };
    return button;
  }
  const core = Object.entries(state.talentRanks).find(([key]) => runTalents[key]?.tier === 'red');
  const coreTalent = core && runTalents[core[0]];
  const coreButton = control({
    name: coreTalent ? coreTalent.name : '核心待解锁',
    meta: coreTalent ? '核心 · ' + coreTalent.route : '待解锁',
    color: '#ff476b',
    detail: coreTalent ? coreTalent.ranks[core[1] - 1] : '通关第三层并进入休息区后，从三个路线核心中选择一个，每局限一个。'
  }, '', 'profile-core');
  coreButton.append(node('small', '', '核心'));
  if (coreTalent) coreButton.append(talentIcon(coreTalent, state.characterId));
  else coreButton.append(node('span', '', '待解锁'));
  left.children[0].append(coreButton);
  const current = statuses(state);
  for (const entry of current) {
    const button = control(entry, growthIcon(entry.icon), 'profile-effect');
    if (current.length === 1) button.append(entry.name, node('span', '', entry.meta));
    effects.append(button);
  }
  for (const skill of abilities(state)) {
    const button = control(skill, skillIcon(skill.key), 'profile-skill');
    const caption = node('span', '');
    caption.append(node('b', '', skill.label), skill.name);
    button.append(caption);
    skills.append(button);
  }
  right.append(stats, info, skills);
  root.append(left, right);
  container.append(root);
}

export function renderMaterials(container, state) {
  const root = node('div', 'bag-materials');
  const core = node('div', 'bag-cores');
  const hint = state.phase === 'rest' ? '星核用于商店刷新，剩余星核等额转为成长点'
    : `精英30%掉落，成功平均${Number(expectedCores(state,'elite').toFixed(2))}枚 · 首领必掉，平均${Number(expectedCores(state,'boss').toFixed(2))}枚 · 难度×${coreDifficultyRate(state)}`;
  core.append(iconElement('cores'), node('strong', '', '星核'), node('b', '', state.cores), node('small', '', hint));
  const shards = node('div', 'bag-shards');
  for (const [key, tier] of Object.entries(rarities)) {
    const cell = node('div', 'bag-shard');
    cell.style.setProperty('--quality', tier.color);
    cell.append(iconElement(key + 'Shard'), node('span', '', tier.name + '碎片'), node('b', '', state.shards[key]));
    shards.append(cell);
  }
  const special = node('div', 'bag-shard');
  special.style.setProperty('--quality', '#fc8deb');
  special.append(iconElement('specialShard'), node('span', '', '特殊碎片'), node('b', '', state.specialShards));
  shards.append(special);
  root.append(core, shards, node('small', '', '分解猩红获得特殊碎片，每枚可在星核商店兑换一件深渊。'));
  container.append(root);
}
