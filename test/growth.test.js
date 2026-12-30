import test from 'node:test';
import assert from 'node:assert/strict';
import { renderGrowth } from '../src/progression/growth.js';
import { loadProgress, saveProgress } from '../src/core/save.js';
import { createRound } from '../src/combat/combat.js';
import { talents } from '../src/items/definitions.js';

// 轻量 DOM 替身验证实际卡片回调、原地刷新和存档，不用于断言浏览器排版。
class Element {
  children = [];
  dataset = {};
  style = { setProperty(name, value) { this[name] = value; } };
  offsetLeft = 0;
  offsetWidth = 80;
  offsetTop = 0;
  offsetHeight = 100;
  clientWidth = 960;
  clientHeight = 480;
  disabled = false;
  classList = { add() {}, remove() {} };
  setAttribute(name, value) { this[name] = value; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  matches(selector) { return selector === ':focus-visible' && document.activeElement === this; }
  focus() {
    document.activeElement?.onblur?.();
    document.activeElement = this;
    this.onfocus?.();
  }
  click() { this.onclick({ detail: 0 }); }
  querySelectorAll(selector) {
    return this.children.flatMap(child => [
      ...(selector === 'button:enabled' && child.tag === 'button' && !child.disabled ? [child] : []),
      ...child.querySelectorAll(selector)
    ]);
  }
  querySelector(selector) {
    return this.children.find(c => selector.startsWith('.') ? c.className === selector.slice(1) : c.tag === 'button' && !c.disabled)
      ?? this.children.map(c => c.querySelector(selector)).find(Boolean);
  }
}

test('one-page cards handle upgrades, insufficient points, MAX, legacy refund and reload', async t => {
  const nodes = { actions: new Element(), description: new Element() };
  const data = new Map();
  Object.defineProperty(globalThis, 'document', { value: {}, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: {}, configurable: true, writable: true });
  globalThis.document = {
    getElementById: id => nodes[id],
    createElement: tag => Object.assign(new Element(), { tag })
  };
  globalThis.localStorage = {
    getItem: key => data.get(key), setItem: (key, value) => data.set(key, value)
  };
  const progress = loadProgress();
  progress.points = 80;
  // 两个旧等级投入3+5，其后的新等级投入6。
  progress.heroes.scout.health = 2;
  progress.heroes.scout.legacyLevels.health = 2;
  renderGrowth(progress, 'scout', (_id, key) => progress.heroes.scout[key] * talents[key].value, () => {});
  const groups = nodes.actions.children.filter(c => c.className === 'growth-group');
  assert.equal(groups.length, 4);
  const cards = groups.flatMap(g => g.children[1].children);
  assert.equal(cards.length, Object.keys(talents).length);
  assert.ok(cards.some(card => card.dataset.stat === 'potionDrop'));
  assert.equal(document.activeElement, nodes.actions);
  const icons = cards.map(card => card.querySelector('.growth-icon').innerHTML);
  assert.equal(new Set(icons).size, cards.length);
  for (const icon of icons) {
    assert.match(icon, /viewBox="0 0 32 32"/);
    assert.equal(icon.match(/<path /g).length, 2);
  }
  const tip = nodes.actions.querySelector('.growth-tooltip');
  assert.equal(tip.hidden, true);
  const attack = cards.find(c => c.dataset.stat === 'damage');
  const speed = cards.find(c => c.dataset.stat === 'speed');
  attack.onpointerenter({ pointerType: 'mouse' });
  assert.equal(tip.querySelector('.growth-name').textContent, '攻击力');
  assert.equal(tip.dataset.side, 'right');
  speed.offsetLeft = 600;
  speed.onpointerenter({ pointerType: 'mouse' });
  attack.onpointerleave();
  assert.equal(tip.querySelector('.growth-name').textContent, '移动速度');
  assert.equal(tip.dataset.side, 'left');
  assert.equal(tip.hidden, false);
  assert.equal(attack.dataset.peek, undefined);
  speed.onpointerleave();
  assert.equal(tip.hidden, true);
  attack.onpointerdown({ pointerType: 'touch' });
  await new Promise(resolve => setTimeout(resolve, 450));
  assert.equal(attack.dataset.peek, 'true');
  attack.onpointerup({ pointerType: 'touch' });
  attack.onclick({ detail: 1 });
  assert.equal(tip.hidden, true);
  assert.equal(progress.heroes.scout.damage, 0);
  assert.equal(progress.points, 80);
  assert.equal(attack.dataset.peek, undefined);
  attack.onpointerenter({ pointerType: 'mouse' });
  attack.onpointerdown({ pointerType: 'mouse' });
  for (let i = 0; i < 10; i++) attack.onclick({ detail: 1 });
  assert.equal(progress.points, 20);
  assert.equal(attack['aria-disabled'], 'true');
  assert.equal(attack.dataset.state, 'max');
  attack.onclick();
  assert.equal(progress.points, 20);
  assert.equal(attack.style['--progress'], '100%');
  assert.equal(attack.querySelector('.growth-badge').textContent, 'MAX');
  assert.equal(tip.dataset.state, 'max');
  assert.equal(tip.querySelector('.growth-level').textContent, 'Lv.10/10');
  assert.equal(groups[0].querySelector('.growth-total').textContent, '10 / 35');
  assert.equal(createRound(progress).effects.attack, 0.2);
  const health = cards.find(c => c.dataset.stat === 'health');
  health.onclick();
  assert.equal(createRound(progress).player.maxHp, 99);
  speed.onclick(); speed.onclick();
  assert.equal(progress.points, 2);
  speed.onclick();
  assert.equal(progress.points, 2);
  assert.equal(speed.dataset.state, 'poor');
  assert.equal(progress.heroes.scout.speed, 2);
  assert.match(nodes.actions.children.at(-2).textContent, /不足/);
  assert.equal(loadProgress().heroes.scout.damage, 10);
  nodes.actions.children.at(-1).children[0].onclick();
  assert.equal(progress.points, 88);
  assert.equal(tip.hidden, true);
  assert.equal(nodes.description.querySelector('.growth-points').textContent, 88);
  for (const key of Object.keys(talents)) assert.equal(progress.heroes.scout[key], 0);
  assert.equal(createRound(progress).player.maxHp, 90);
  assert.equal(createRound(progress).effects.attack, 0);
  assert.deepEqual(loadProgress(), progress);
  assert.equal(attack.dataset.state, 'ready');
  assert.equal(saveProgress(progress), true);

  // 模拟同一坐标系的两行节点，走游戏真实的 WASD / 空格路由。
  globalThis.window = { matchMedia: () => ({ matches: false }), addEventListener() {} };
  const { handleChoiceKey } = await import('../src/ui/ui.js');
  const key = code => handleChoiceKey({ code, preventDefault() {} });
  cards.forEach((card, i) => {
    card.offsetLeft = (i % 7) * 100;
    card.offsetTop = i < 7 ? 10 : 200;
  });
  nodes.actions.children.at(-1).children.forEach(button => { button.offsetTop = 420; });
  key('Space');
  assert.equal(document.activeElement, attack);
  assert.equal(progress.points, 88);
  key('KeyD');
  assert.equal(document.activeElement, cards[1]);
  key('KeyS');
  assert.equal(document.activeElement, cards[8]);
  key('KeyA');
  assert.equal(document.activeElement, health);
  key('Space');
  assert.equal(progress.heroes.scout.health, 1);
  assert.equal(progress.points, 82);
  key('KeyW');
  assert.equal(document.activeElement, attack);
  assert.equal(tip.querySelector('.growth-name').textContent, '攻击力');
});
