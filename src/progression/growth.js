import { talents, trainingGroups, talentRules } from '../items/definitions.js';
import { train, refundTraining, saveProgress } from '../core/save.js';
import { growthIcon } from './growthIcons.js';

const shortNames = { healing: '治疗护盾', health: '生命值' };

function element(tag, className, text = '') {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}

// 详情独立于四个分区。只有浮窗能覆盖面板，鼠标可直接穿过它移到下一项。
function createPreview(root) {
  const tip = element('div', 'growth-tooltip');
  tip.hidden = true;
  tip.setAttribute('aria-hidden', 'true');
  const name = element('b', 'growth-name');
  const level = element('span', 'growth-level');
  const current = element('span', 'growth-value');
  const gain = element('span', 'growth-gain');
  const cost = element('span', 'growth-cost');
  tip.append(name, level, current, gain, cost);
  root.append(tip);
  let active;

  function hide(button) {
    if (!active || (button && active !== button)) return;
    delete active.dataset.peek;
    tip.hidden = true;
    active = null;
  }

  function show(button) {
    hide();
    active = button;
    button.dataset.peek = 'true';
    tip.dataset.group = button.dataset.group;
    // 所有节点的 offsetParent 都是 actions，和键盘换行使用同一套坐标。
    const x = button.offsetLeft + button.offsetWidth / 2;
    const y = button.offsetTop + button.offsetHeight / 2;
    tip.dataset.side = x < root.clientWidth / 2 ? 'right' : 'left';
    tip.style.setProperty('--x', x / root.clientWidth * 100 + '%');
    tip.style.setProperty('--y', y / root.clientHeight * 100 + '%');
    tip.hidden = false;
    update();
  }

  function update() {
    if (!active) return;
    const talent = talents[active.dataset.stat];
    const state = active.dataset.state;
    tip.dataset.state = state;
    name.textContent = talent.name;
    level.textContent = 'Lv.' + active.dataset.rank + '/' + talent.maxLevel;
    current.textContent = '当前 ' + active.dataset.value;
    gain.textContent = '每级 ' + talent.detail;
    cost.textContent = state === 'max' ? 'MAX · 已满级'
      : (state === 'poor' ? '点数不足 · 需要 ' : '升级消耗 ') + talentRules.cost + ' 点';
  }

  return { show, hide, update };
}

function bindPreview(button, preview) {
  let timer;
  let held = false;
  button.onpointerenter = event => {
    if (event.pointerType === 'mouse') preview.show(button);
  };
  button.onfocus = () => {
    if (button.matches(':focus-visible')) preview.show(button);
  };
  button.onblur = () => preview.hide(button);
  button.onpointerdown = event => {
    clearTimeout(timer);
    held = false;
    if (event.pointerType === 'mouse') return;
    timer = setTimeout(() => {
      held = true;
      preview.show(button);
    }, 420);
  };
  const endGesture = () => {
    clearTimeout(timer);
    preview.hide(button);
  };
  button.onpointerup = event => {
    if (event.pointerType !== 'mouse') endGesture();
  };
  button.onpointerleave = endGesture;
  button.onpointercancel = () => {
    held = true;
    endGesture();
  };
  button.oncontextmenu = event => event.preventDefault();
  // 长按后系统可能补发 click。键盘合成的 click 不属于这次触摸。
  return event => held && event.detail !== 0;
}

export function renderGrowth(progress, id, value, back) {
  const root = document.getElementById('actions');
  const description = document.getElementById('description');
  const hero = progress.heroes[id];
  const groups = [];
  root.replaceChildren();
  const points = element('b', 'growth-points');
  description.replaceChildren(element('span', 'growth-currency', '成长点'), points);
  const status = element('p', 'growth-status');
  status.setAttribute('role', 'status');
  const preview = createPreview(root);

  function persist() {
    return saveProgress(progress) ? '' : ' · 存档失败，仅本页有效';
  }

  // 原地更新，连续升级不会替换焦点节点，也不会移动底板。
  function refresh(message = '') {
    points.textContent = progress.points;
    const poor = progress.points < talentRules.cost;
    for (const { cards, total, limit } of groups) {
      let spent = 0;
      for (const { key, button, badge } of cards) {
        const t = talents[key];
        const rank = hero[key];
        const max = rank >= t.maxLevel;
        spent += rank;
        button.dataset.state = max ? 'max' : poor ? 'poor' : 'ready';
        button.dataset.rank = rank;
        button.dataset.value = value(id, key);
        button.style.setProperty('--progress', rank / t.maxLevel * 100 + '%');
        button.setAttribute('aria-disabled', String(max || poor));
        badge.textContent = max ? 'MAX' : rank + '/' + t.maxLevel;
        const action = max ? '已满级' : poor ? '点数不足' : '空格升级';
        button.setAttribute('aria-label', `${t.name}，当前 ${button.dataset.value}，等级 ${rank}/${t.maxLevel}，每级 ${t.detail}，${action}`);
      }
      total.textContent = spent + ' / ' + limit;
    }
    reset.disabled = !Object.keys(talents).some(key => hero[key]);
    status.textContent = message || '点击升级 · 悬停或长按查看详情';
    preview.update();
  }

  for (const [index, [group, keys]] of Object.entries(trainingGroups).entries()) {
    const section = element('section', 'growth-group');
    section.dataset.group = index;
    const heading = element('h3', 'growth-heading');
    const total = element('span', 'growth-total');
    heading.append(element('span', 'growth-index', '0' + (index + 1)), element('b', 'growth-title', group), total);
    const grid = element('div', 'growth-cards');
    const cards = [];
    for (const key of keys) {
      const t = talents[key];
      const button = element('button', 'growth-card');
      button.type = 'button';
      button.dataset.stat = key;
      button.dataset.group = index;
      const icon = element('span', 'growth-icon');
      icon.innerHTML = growthIcon(key);
      const badge = element('span', 'growth-badge');
      button.append(icon, element('span', 'growth-label', shortNames[key] || t.name), badge);
      const wasHeld = bindPreview(button, preview);
      button.onclick = event => {
        if (wasHeld(event) || hero[key] >= t.maxLevel) return;
        if (!train(progress, id, key)) {
          status.textContent = `成长点不足，还需要 ${Math.max(0, talentRules.cost - progress.points)} 点`;
          return;
        }
        refresh(`${t.name}已升级 · ${value(id, key)}` + persist());
        button.classList.remove('growth-upgraded');
        void button.offsetWidth;
        button.classList.add('growth-upgraded');
      };
      cards.push({ key, button, badge });
      grid.append(button);
    }
    section.append(heading, grid);
    root.append(section);
    groups.push({ cards, total, limit: keys.reduce((sum, key) => sum + talents[key].maxLevel, 0) });
  }

  const footer = element('div', 'growth-footer');
  const reset = element('button', 'growth-reset', '全部洗点');
  const leave = element('button', 'growth-back', '返回首页');
  reset.type = leave.type = 'button';
  reset.onclick = () => {
    preview.hide();
    const before = progress.points;
    for (const key of Object.keys(talents)) while (refundTraining(progress, id, key)) {}
    refresh(`已返还 ${progress.points - before} 点成长点` + persist());
    root.focus({ preventScroll: true });
  };
  leave.onclick = back;
  footer.append(reset, leave);
  root.append(status, footer);
  refresh();
  root.setAttribute('tabindex', '-1');
  root.focus({ preventScroll: true });
}
