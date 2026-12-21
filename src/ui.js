import { relics } from './data/progression.js';
import { weaponTypes } from './data/weapons.js';

const ui = {};
for (const id of ['pause', 'clock', 'health', 'level', 'experience', 'kills', 'health-bar', 'xp-bar', 'overlay', 'headline', 'description', 'actions', 'weapons', 'relics']) {
  ui[id] = document.getElementById(id);
}

export function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function syncHud(state) {
  ui.clock.textContent = formatTime(Math.floor(state.elapsed));
  ui.health.textContent = state.player.hp;
  ui.level.textContent = state.level;
  ui.experience.textContent = `${state.xp} / ${state.xpNeeded}`;
  ui.kills.textContent = state.kills;
  ui['health-bar'].max = state.player.maxHp;
  ui['health-bar'].value = state.player.hp;
  ui['xp-bar'].max = state.xpNeeded;
  ui['xp-bar'].value = state.xp;
  const equipped = Object.keys(state.weapons).map(key => weaponTypes[key].name);
  ui.weapons.textContent = `武器：${equipped.join(' · ')}`;
  ui.relics.textContent = `遗物：${[...state.relics].map(key => relics[key].name).join(' · ') || '无'}`;
}

export function showPanel(title, description, options) {
  ui.pause.hidden = true;
  ui.headline.textContent = title;
  ui.description.textContent = description;
  ui.actions.replaceChildren();
  for (const { label, detail, tier, select, disabled = false } of options) {
    const button = document.createElement('button');
    button.type = 'button';
    button.disabled = disabled;
    if (tier) {
      button.className = 'upgrade-card';
      button.style.setProperty('--tier', tier.color);
      const badge = document.createElement('span');
      badge.className = 'rarity';
      badge.textContent = tier.name;
      button.append(badge);
    }
    const name = document.createElement('strong');
    name.textContent = label;
    button.append(name);
    if (detail) {
      const caption = document.createElement('small');
      caption.textContent = detail;
      button.append(caption);
    }
    button.addEventListener('click', select);
    ui.actions.append(button);
  }
  ui.overlay.hidden = false;
  ui.actions.querySelector('button:not(:disabled)')?.focus();
}

export function handleChoiceKey(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  const left = event.code === 'KeyA' || event.code === 'ArrowLeft';
  const right = event.code === 'KeyD' || event.code === 'ArrowRight';
  if (!left && !right && event.code !== 'Space') return;
  event.preventDefault();
  // 升级时可能还按着移动键，连续弹窗也需要松开空格后才能再次确认。
  if (event.repeat) return;

  const buttons = Array.from(ui.actions.querySelectorAll('button:enabled'));
  if (!buttons.length) return;
  const current = buttons.indexOf(document.activeElement);
  if (event.code === 'Space') {
    if (current >= 0) buttons[current].click();
    else buttons[0].focus();
    return;
  }
  const start = current < 0 ? 0 : current;
  const next = (start + (left ? -1 : 1) + buttons.length) % buttons.length;
  buttons[next].focus();
}

export function hidePanel() {
  ui.overlay.hidden = true;
  ui.pause.hidden = false;
}

export function onPause(listener) {
  ui.pause.addEventListener('click', listener);
}
