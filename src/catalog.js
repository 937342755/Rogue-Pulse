import { kits } from './data/skills.js';
import { characters } from './data/characters.js';
import { campaign } from './data/balance.js';
import { rarities, relics } from './data/progression.js';
import { weaponTypes } from './data/weapons.js';

export const categories = {
  all: '全部遗物', common: '普通', rare: '稀有', epic: '史诗', legendary: '传说',
  signature: '角色普攻', skills: '主动技能', supply: '补给'
};

// 图鉴与实际掉落共用配置。新增武器或遗物后无需维护另一份名称和数值表。
export function catalogEntries(category) {
  if (category === 'supply') {
    return [
      { name: '遗物宝箱', detail: `每层 ${campaign.sectors.columns * campaign.sectors.rows * campaign.sectors.chests} 个，${campaign.chestPrice} 金币开箱，精英掉落的遗物可免费拾取` },
      { name: '回血药', detail: `地面拾取 · 回复 ${campaign.healAmount} 点生命` },
      { name: '治疗站', detail: `休息区 · ${campaign.healPrice} 金币回复 ${campaign.healAmount} 点生命` },
      { name: '经验晶体', detail: '击杀掉落 · 靠近自动拾取，提升本局等级' },
      { name: '越级兑换', detail: `休息区「升」 · 任意混搭 ${campaign.upgradeCost} 件低一级遗物或同档碎片，换一件高一级商品` },
      { name: '同级碎片', detail: `休息区每件回收得 ${campaign.shardYield} 枚同品质碎片，${campaign.recycleBase} 金起，每次涨 ${campaign.recycleStep} 金` }
    ];
  }
  if (category === 'signature') {
    return Object.values(characters).map(hero => {
      const type = weaponTypes[hero.attack];
      return { ...type, source: `${hero.name} · 伤害 ${type.damage} · 间隔 ${type.interval} 秒`, color: hero.color };
    });
  }
  if (category === 'skills') {
    return Object.entries(kits).flatMap(([id, kit]) => ['e', 'r'].map(key => ({
      ...kit[key], color: characters[id].color,
      source: `${characters[id].name} · ${key.toUpperCase()} · 冷却 ${kit[key].cd} 秒`
    })));
  }
  return Object.values(relics)
    .filter(item => category === 'all' || item.tier === category)
    .map(item => ({
      ...item, color: rarities[item.tier].color,
      source: `${rarities[item.tier].name} · ${campaign.shopPrice} 金或 ${campaign.shardCost[item.tier]} 枚同级碎片 · 休息区限购 ${campaign.purchaseLimits[item.tier]} 次`
    }));
}

export function renderCatalog(category) {
  const entries = catalogEntries(category);
  const list = document.getElementById('catalog');
  list.replaceChildren();
  for (const entry of entries) {
    const card = document.createElement('article');
    const name = document.createElement('strong');
    name.textContent = entry.name;
    name.style.color = entry.color ?? '#a8e581';
    const detail = document.createElement('div');
    detail.textContent = entry.detail;
    const source = document.createElement('small');
    source.textContent = entry.source ?? '';
    card.append(name, detail, source);
    list.append(card);
  }
  list.hidden = false;
  list.scrollTop = 0;
  return entries.length;
}
