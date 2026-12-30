import { routeIcon } from './routeIcons.js';
import { characters, defaultCharacter } from '../characters/roster.js';
import { kits } from '../characters/skills.js';
import { pixelPainter } from '../render/pixels.js';
import * as scout from '../characters/scout/parts.js';
import * as meiyan from '../characters/meiyan/parts.js';

const heads = {
  scout: pixelPainter({ head: scout.parts.head }, scout.palette),
  meiyan: pixelPainter({ head: meiyan.parts.head }, meiyan.palette)
};

function span(cls, text = '') {
  const node = document.createElement('span');
  node.className = cls;
  node.textContent = text;
  return node;
}

export function talentTarget(talent, characterId = defaultCharacter) {
  if (!talent.skill) return characters[characterId].name;
  if (talent.skill === 'attack') return '普攻';
  return talent.skill.toUpperCase() + ' ' + kits[characterId][talent.skill].name;
}

// 先按流派辨识构筑。无路线的通用天赋沿用角色头部像素。
export function talentIcon(talent, characterId = defaultCharacter) {
  const badge = routeIcon(talent.route);
  if (badge) return badge;
  const icon = span('talent-icon');
  icon.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 19;
  const sprite = characters[characterId].sprite ?? characterId;
  heads[sprite](canvas.getContext('2d'), 'head', 1, 1);
  icon.append(canvas);
  return icon;
}

// 像素投影台、光粒和四角定位线共用同一个低分辨率网格。
const projector = `<svg aria-hidden="true" viewBox="0 0 128 56" shape-rendering="crispEdges">
  <g fill="currentColor">
    <path opacity=".12" d="M36 8h56l-10 38H46z"/>
    <path opacity=".28" d="M39 47h50v4h-5v2h-9v1H53v-1h-9v-2h-5z"/>
    <path fill="#080a21" d="M37 45h54v4h-5v2H42v-2h-5z"/>
    <path d="M37 45h5v-2h9v-1h26v1h9v2h5v2h-5v2h-9v1H51v-1h-9v-2h-5z"/>
    <path fill="#141432" d="M42 45h9v-1h26v1h9v2h-9v1H51v-1h-9z"/>
    <path fill="#efffff" d="M54 45h20v2H54zM58 49h12v1H58z"/>
    <path d="M28 16h2v6h-2zM26 18h6v2h-6zM95 31h2v6h-2zM93 33h6v2h-6zM41 32h2v2h-2zM86 11h2v2h-2z"/>
    <path opacity=".6" d="M18 33h2v2h-2zM105 14h2v2h-2zM36 8h1v1h-1zM87 24h1v1h-1zM30 39h1v1h-1zM76 5h1v1h-1z"/>
  </g>
</svg>`;

export function drawTalentCard(button, talent, rank, tier, characterId) {
  button.className = 'talent-choice';
  // 鼠标与键盘共用焦点，切回键盘时只保留一个高亮。
  button.onpointermove = event => {
    if (event.pointerType === 'mouse' && document.activeElement !== button) button.focus({ preventScroll: true });
  };
  button.style.setProperty('--tier', tier.color);
  const icon = talentIcon(talent, characterId);
  button.style.setProperty('--route', icon.style.color || 'var(--cyan)');
  const panel = span('talent-face');
  const top = span('talent-top');
  top.append(span('talent-tier', tier.name), span('talent-change', rank > 1 ? '升级 Ⅰ → Ⅱ' : '新解锁'));
  const art = span('talent-art');
  art.innerHTML = projector;
  art.append(icon);
  const title = document.createElement('strong');
  title.textContent = talent.name;
  const route = span('talent-route');
  route.append(span('', talent.route || '通用'), span('', talentTarget(talent, characterId)));
  const effect = document.createElement('small');
  // 直接使用所选等级的完整说明，只强调数值，避免显示和战斗各存一套效果。
  for (const part of talent.ranks[rank - 1].split(/(\d+(?:\.\d+)?%?)/g)) {
    effect.append(/\d/.test(part) ? span('talent-number', part) : part);
  }
  panel.append(top, art, title, route, effect);
  button.append(panel);
}
