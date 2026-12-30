import { abyssPreview } from '../items/specialItems.js';
import { characters } from '../characters/roster.js';
import { categories, guides, catalogEntries, filteredItems } from '../items/catalog.js';
import { iconElement, purposes } from '../items/itemIcons.js';
import { itemRarities as rarities, relics } from '../items/definitions.js';

function el(tag, cls, text = '') {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  return node;
}

function button(cls, label, action) {
  const node = el('button', cls, label);
  node.type = 'button';
  node.onclick = action;
  return node;
}

// 导航用 12 像素小字形，与库存物品的实物图分开。
const marks = {
  all: 'M1 1h4v4H1zM7 1h4v4H7zM1 7h4v4H1zM7 7h4v4H7z',
  common: 'M1 1h10v10H1zM3 3v6h6V3z',
  rare: 'M6 0l6 6-6 6-6-6zM6 3 3 6l3 3 3-3z',
  epic: 'M6 0l2 4h4L9 7l1 5-4-3-4 3 1-5-3-3h4z',
  legendary: 'M0 2l3 3 3-5 3 5 3-3-1 7H1zM1 10h10v2H1z',
  scarlet: 'M6 0l5 7v3l-3 2H4l-3-2V7zM6 5 4 8l2 2 2-2z',
  abyss: 'M0 5l4-3h4l4 3v2l-4 3H4L0 7zM3 6l3 3 3-3-3-3zM5 5h2v2H5z',
  attack: 'M11 0v4L6 9 3 6 8 1zM2 5 7 10 6 11 4 9 1 12 0 11 3 8 1 6z',
  survival: 'M6 0l5 2v5l-5 5-5-5V2zM6 3 4 4v2l2 2 2-2V4z',
  mobility: 'M2 1h6v5l3 2v3H1V8h2z',
  tactics: 'M4 0h4v2h2v2h2v4h-2v2H8v2H4v-2H2V8H0V4h2V2h2zM4 4v4h4V4z',
  lock: 'M3 1h6v1h1v3h1v7H1V5h1V2h1zM4 3v2h4V3zM5 7v3h2V7z'
};

function mark(key) {
  const node = el('span', 'codex-mark');
  node.setAttribute('aria-hidden', 'true');
  node.innerHTML = `<svg viewBox="0 0 12 12" fill="currentColor" fill-rule="evenodd"><path d="${marks[key]}"/></svg>`;
  return node;
}

export function banner() {
  const canvas = el('canvas', 'codex-sky');
  canvas.width = 210;
  canvas.height = 22;
  const ctx = canvas.getContext('2d');
  for (let y = -11; y <= 6; y++) {
    const half = Math.floor(Math.sqrt(144 - y * y));
    ctx.fillStyle = y < -4 ? '#ff78be' : '#ff418e';
    if (y < -2 || y % 3) ctx.fillRect(105 - half, 14 + y, half * 2, 1);
  }
  for (let layer = 0; layer < 2; layer++) {
    for (let x = 0; x < 210; x += 5) {
      const height = Math.floor((4 + (x * 7 + 9 * layer) % 15) * Math.min(1, Math.abs(105 - x) / 33) * (1 - .4 * layer));
      ctx.fillStyle = layer ? '#100d2b' : '#512069';
      ctx.fillRect(x, 22 - height, 5, height);
      ctx.fillStyle = layer ? '#5b2b95' : '#bf438f';
      if (height > 6) ctx.fillRect(x + 1, 23 - height, 1, 3);
    }
  }
  return canvas;
}

// 直接标记配置说明里的数值，避免另写一份可能过期的属性表。
function effectText(text) {
  const p = el('div', 'codex-effect');
  for (const part of text.split(/([+−-]?\d+(?:\.\d+)?%?)/g)) {
    p.append(/\d/.test(part) ? el('b', '', part) : part);
  }
  return p;
}

function showDetails(container, item, category) {
  container.replaceChildren();
  container.scrollTop = 0;
  if (!item) {
    container.append(el('p', '', '当前组合没有道具，切换分类试试。'));
    return;
  }
  container.style.setProperty('--quality', item.color ?? '#64e9ff');
  const head = el('div', 'codex-head');
  if (item.icon) {
    const frame = el('div', 'codex-frame');
    frame.append(iconElement(item.icon));
    head.append(frame);
  }
  const title = el('div', 'codex-title');
  title.append(el('h3', '', item.name));
  if (item.id) {
    const scope = item.scope === 'character' ? item.characters.map(id => characters[id].name).join('、') + '专属'
      : item.scope === 'inactive' ? '停用' : '通用';
    title.append(el('span', '', scope));
    title.append(el('span', 'codex-tier', rarities[item.tier].name), el('span', '', purposes[item.category]));
  } else title.append(el('span', '', guides[category]));
  head.append(title);
  container.append(head, el('h4', '', item.id ? '单件效果' : '说明'));
  if (item.tier === 'abyss') {
    const [benefit, penalty] = abyssPreview(item.id);
    container.append(effectText(benefit), el('div', 'codex-effect penalty', penalty));
  } else container.append(effectText(item.detail));
  if (item.id) {
    const info = el('div', 'codex-unlock');
    const condition = item.requires ? '需持有' + relics[item.requires].name : '无额外解锁条件';
    info.append(el('h4', '', '获取条件'),
      el('b', item.available ? 'is-open' : '', item.available ? '当前可获取' : '暂不可获取'),
      el('div', '', item.available ? condition + ' · 可叠加' : '当前开放角色的掉落池不含此道具。'));
    if (item.available) info.append(el('div', '', item.universal ? item.source : '地图掉落、商店或同品质打印 1:1'));
    container.append(info);
  } else if (item.source) container.append(el('div', 'codex-unlock', item.source));
}

export function openCatalog(back) {
  const root = document.getElementById('catalog');
  root.replaceChildren();
  root.tabIndex = -1;
  const all = catalogEntries('all', true);
  const top = el('div', 'codex-top');
  const logo = el('div', 'codex-logo');
  logo.append(iconElement('cores'), el('b', '', '失序脉冲'), el('i', '', '/'), el('span', '', '道具图鉴'));
  top.append(banner(), logo, el('b', '', `当前可获取  ${all.filter(item => item.available).length} / ${all.length}`));
  const nav = el('nav', 'codex-nav');
  const center = el('div', 'codex-center');
  const toolbar = el('div', 'codex-tools');
  const grid = el('div', 'codex-grid');
  const details = el('div', 'codex-detail');
  details.setAttribute('aria-live', 'polite');
  const foot = el('div', 'codex-foot');
  const more = button('', '更多资料', () => change(guides[category] ? 'all' : 'supply'));
  foot.append(more, el('span', '', 'WASD 选择　 Q / E 切换分类　 PgUp / PgDn 翻页'), button('', 'Esc  返回', back));
  center.append(toolbar, grid);
  root.append(top, nav, center, details, foot);
  let category = 'all', purpose = 'all', order = 'tier', selected = -1;
  let entries = [];
  const sections = () => guides[category] ? guides : categories;

  function select(index, focus = false) {
    if (!entries[index]) return;
    if (selected !== -1) grid.children[selected].setAttribute('aria-pressed', 'false');
    selected = index;
    const target = grid.children[index];
    target.setAttribute('aria-pressed', 'true');
    showDetails(details, entries[index], category);
    if (focus) target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function refresh() {
    entries = filteredItems(category, purpose, order);
    selected = -1;
    toolbar.replaceChildren();
    if (guides[category]) toolbar.append(el('b', '', guides[category]));
    else {
      for (const [id, label] of Object.entries({ all: '全部', ...purposes })) {
        const tab = button('', label, () => {
          if (purposes[category]) category = 'all';
          purpose = id;
          refresh();
        });
        tab.setAttribute('aria-pressed', String((purposes[category] ? category : purpose) === id));
        toolbar.append(tab);
      }
      toolbar.append(button('codex-sort', order === 'tier' ? '稀有度 ▾' : '名称 ▾', () => {
        order = order === 'tier' ? 'name' : 'tier';
        refresh();
      }));
    }
    for (const link of nav.children) link.setAttribute('aria-pressed', String(link.dataset.key === category));
    grid.replaceChildren();
    grid.classList.toggle('guide-list', !!guides[category] && category !== 'supply');
    entries.forEach((item, i) => {
      const cell = button('codex-cell', '', () => select(i));
      cell.style.setProperty('--quality', item.color ?? '#9eafe1');
      cell.title = item.name;
      cell.setAttribute('aria-label', item.name + (item.available === false ? '，暂不可获取' : ''));
      cell.setAttribute('aria-pressed', 'false');
      if (item.icon) cell.append(iconElement(item.icon));
      else cell.textContent = item.name;
      if (item.available === false) {
        cell.classList.add('unavailable');
        cell.append(mark('lock'));
      }
      grid.append(cell);
    });
    grid.scrollTop = 0;
    if (entries.length) select(0);
    else showDetails(details, null, category);
  }

  function change(id) {
    category = id;
    purpose = 'all';
    more.textContent = guides[id] ? '道具图鉴' : '更多资料';
    nav.replaceChildren();
    for (const [key, label] of Object.entries(sections())) {
      const link = button('codex-link', '', () => change(key));
      link.dataset.key = key;
      if (marks[key]) link.append(mark(key));
      link.style.setProperty('--quality', rarities[key]?.color ?? '#c3c9ed');
      link.append(el('span', '', label), el('b', '', String(catalogEntries(key, true).length)));
      nav.append(link);
    }
    refresh();
  }

  change('all');
  root.focus({ preventScroll: true });

  return event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    const code = event.code;
    if (code === 'Space' || code === 'Enter') {
      event.preventDefault();
      if (!event.repeat && document.activeElement?.tagName === 'BUTTON') document.activeElement.click();
      return;
    }
    if (code === 'KeyQ' || code === 'KeyE') {
      event.preventDefault();
      const ids = Object.keys(sections());
      change(ids[(ids.indexOf(category) + (code === 'KeyQ' ? -1 : 1) + ids.length) % ids.length]);
      return;
    }
    if (!entries.length) return;
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const rows = Math.max(1, Math.floor(grid.clientHeight / grid.children[0].offsetHeight));
    const step = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1,
      KeyW: -columns, ArrowUp: -columns, KeyS: columns, ArrowDown: columns,
      PageUp: -columns * rows, PageDown: columns * rows }[code];
    if (!step) return;
    event.preventDefault();
    select(Math.max(0, Math.min(entries.length - 1, selected + step)), true);
  };
}
