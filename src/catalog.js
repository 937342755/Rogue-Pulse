import { runTalents, draftRules, talentRarities } from './data/runTalents.js';
import { kits } from './data/skills.js';
import { characters, playableCharacters } from './data/characters.js';
import { campaign } from './data/balance.js';
import { specialPool } from './data/specialItems.js';
import { itemRarities, rarities, relics } from './data/progression.js';
import { weaponTypes } from './data/weapons.js';
import { relicPool } from './economy.js';
import { purposes } from './itemIcons.js';

export const categories = {
  all: '全部道具', common: '普通', rare: '稀有', epic: '史诗', legendary: '传说',
  scarlet: '猩红', abyss: '深渊', ...purposes
};
export const guides = {
  talents: '局内天赋', signature: '角色普攻', skills: '主动技能', supply: '补给'
};

// 图鉴与实际掉落共用配置。新增武器或遗物后无需维护另一份名称和数值表。
export function catalogEntries(category, includeInactive = false) {
  if (category === 'talents') {
    return Object.values(runTalents).map(({ route, name, tier, ranks, starter, standalone }) => {
      const gate = draftRules.tiers[tier];
      const condition = tier === 'red' ? '第三层通关进入休息区时三选一 · 本局限一项' : starter ? '起手可选' : standalone ? '可独立生效' : tier === 'rare' ? '需本路线起手天赋'
        : tier === 'epic' ? `第 ${gate.floor} 层起 · 本路线投入 ${gate.points} 次`
          : `第 ${gate.floor} 层起 · 需本路线史诗 · 全局限一项`;
      return { name: route + ' · ' + name, color: talentRarities[tier].color,
        detail: ranks.map((text, i) => ranks.length > 1 ? (i + 1) + ' 级 · ' + text : text).join('\n'),
        source: talentRarities[tier].name + ' · ' + condition };
    });
  }
  if (category === 'supply') {
    return [
      { icon: 'cores', name: '星核', detail: '精英30%掉落，Boss必掉。数量随层数、危险等级和难度提高，无精英奖励次数上限。商店刷新基础费用等于层数，每刷新2次增加1枚。剩余星核结算为成长点，特殊碎片用于兑换深渊道具。' },
      { icon: 'chest', name: '遗物宝箱', detail: `每层 ${campaign.sectors.columns * campaign.sectors.rows * campaign.sectors.chests} 个，${campaign.chestPrice} 金币起。精英遗物掉率为10%起、每级危险增加0.4个百分点、最高30%，掉落后按层数抽品质，免费拾取` },
      { icon: 'potion', name: '回血药', detail: `地面拾取 · 回复 ${campaign.healAmount} 点生命` },
      { icon: 'heal', name: '治疗站', detail: `休息区 · ${campaign.healPrice} 金币回复 ${campaign.healAmount} 点生命` },
      { icon: 'xp', name: '战斗经验', detail: `击杀直接获得经验，离开休息区时每 ${campaign.goldPerXp} 金币转为 1 经验，不足部分清空` },
      { icon: 'exchange', name: '碎片商店', detail: '休息区固定蓝、紫、金、猩红四槽，每槽3次机会，不可刷新。每次消耗3份低一级碎片，不足时随机消耗同品质遗物。' },
      { icon: 'scrapper', name: '分解机', detail: '地图与休息区均有。普通至猩红每件依次收费 ' + Object.values(campaign.recyclePrice).join(' / ') + ' 金。前四档返还同品质碎片，猩红只返还特殊碎片。深渊不可分解。' },
      { icon: 'specialShard', name: '特殊碎片', detail: '仅分解猩红获得，每件产出一枚。在星核商店兑换一件深渊，跨层保留。' },
      { icon: 'printer', name: '打印机', detail: '地图紫点 · 固定产出一种遗物，优先消耗同品质碎片，否则可确认随机置换一件同品质遗物' },
      { icon: 'bossKey', name: '信标钥匙', detail: '拾取钥匙并完成本层击杀目标，即可开启信标。' },
      ...Object.entries(rarities).map(([tier, data]) => ({
        icon: tier + 'Shard', name: data.name + '碎片', color: data.color,
        detail: '回收一件同品质遗物获得一枚。用于同品质打印' + (tier === 'legendary' ? '或兑换猩红。' : '或越级兑换。')
      }))
    ];
  }
  if (category === 'signature') {
    return playableCharacters.map(id => {
      const hero = characters[id];
      const type = weaponTypes[hero.attack];
      return { ...type, source: `${hero.name} · 伤害 ${type.damage} · 间隔 ${type.interval} 秒`, color: hero.color };
    });
  }
  if (category === 'skills') {
    return playableCharacters.flatMap(id => ['e', 'r'].map(key => ({
      ...kits[id][key], color: characters[id].color,
      source: `${characters[id].name} · ${key.toUpperCase()} · 冷却 ${kits[id][key].cd} 秒`
    })));
  }
  // 原有查询默认只包含可玩角色的掉落池。图鉴额外展示尚未开放的配置项。
  const active = new Set([...playableCharacters.flatMap(id => relicPool(id)), ...specialPool('scarlet'), ...specialPool('abyss')]);
  return Object.entries(relics)
    .filter(([id, item]) => (includeInactive || active.has(id)) &&
      (category === 'all' || item.tier === category || item.category === category))
    .map(([id, item]) => ({
      ...item, id, available: active.has(id), color: itemRarities[item.tier].color,
      source: item.tier === 'scarlet' ? '每层首领必掉一件，或用三份传说材料兑换。分解只获得一枚特殊碎片。'
        : item.tier === 'abyss' ? '星核商店消耗一枚特殊碎片。不可移除。重复持有时收益与代价同步叠加，前三件总效果为首件的 1 / 1.5 / 1.8 倍，趋近 3 倍。'
        : `${rarities[item.tier].name} · 打印机同品质 1:1 置换${item.requires ? ' · 掉落前需持有' + relics[item.requires].name : ''}`
    }));
}

export function filteredItems(category, purpose, order) {
  const entries = catalogEntries(category, true);
  if (guides[category]) return entries;
  const tiers = Object.keys(itemRarities);
  const compare = order === 'name' ? (a, b) => a.name.localeCompare(b.name, 'zh-CN')
    : (a, b) => tiers.indexOf(a.tier) - tiers.indexOf(b.tier) || Number(b.available) - Number(a.available);
  return entries.filter(item => purpose === 'all' || item.category === purpose).sort(compare);
}
