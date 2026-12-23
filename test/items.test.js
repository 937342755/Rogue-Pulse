import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { catalogEntries, filteredItems } from '../src/catalog.js';
import { openCatalog } from '../src/catalogView.js';
import { purposes, itemIconIds, iconSource, preloadItems } from '../src/itemIcons.js';
import { rarities, relics } from '../src/data/progression.js';
import { createRound } from '../src/combat.js';
import { dropLoot, interact } from '../src/expedition.js';
import { drawObjects, drawAcquisition, objectIcon } from '../src/field.js';

test('every configured item maps to its own 40px transparent PNG', () => {
  const entries = [...catalogEntries('all', true), ...catalogEntries('supply')];
  assert.deepEqual(entries.map(item => item.icon).sort(), [...itemIconIds].sort());
  assert.deepEqual(readdirSync('assets/items').sort(), itemIconIds.map(id => id + '.png').sort());
  const hashes = new Set();
  for (const id of itemIconIds) {
    const png = readFileSync(iconSource(id));
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), 40);
    assert.equal(png.readUInt32BE(20), 40);
    assert.equal(png[25], 6); // RGBA
    hashes.add(createHash('sha256').update(png).digest('hex'));
  }
  assert.equal(hashes.size, itemIconIds.length);
  assert.throws(() => iconSource('wrong-id'), /未映射/);
});

test('catalog distinguishes playable drops from inactive data and combines filters', () => {
  const all = filteredItems('all', 'all', 'tier');
  assert.equal(all.length, 35);
  assert.equal(all.filter(item => item.available).length, 21);
  for (const [id, item] of Object.entries(relics)) {
    assert.ok(purposes[item.category]);
    assert.equal(item.icon, id);
    assert.equal(all.find(entry => entry.id === id).detail, item.detail);
    assert.equal(objectIcon({ kind: 'relic', key: id }), id);
  }
  for (const tier of Object.keys(rarities)) {
    for (const purpose of Object.keys(purposes)) {
      const expected = all.filter(item => item.category === purpose && item.tier === tier);
      assert.deepEqual(filteredItems(tier, purpose, 'tier'), expected);
    }
  }
  assert.equal(objectIcon({ kind: 'chest', key: 'boots' }), 'chest');
  assert.equal(objectIcon({ kind: 'potion', key: 'boots' }), 'potion');
  for (const kind of ['shop', 'exchange', 'printer']) assert.equal(objectIcon({ kind, key: 'gear' }), 'gear');
});

let loads = 0;
globalThis.Image = class {
  complete = true;
  naturalWidth = 40;
  constructor() { loads++; }
  cloneNode() { return { src: this.src }; }
};

test('real elite drop, nearby label below sprite and pickup reuse one cached icon', () => {
  preloadItems();
  const before = loads;
  const state = createRound({});
  const { x, y } = state.player;
  state.objects = [];
  dropLoot(state, { kind: 'elite', x, y });
  const drop = state.objects[0];
  const icons = [], labels = [];
  const ctx = {
    fillRect() {}, strokeRect() {}, save() {}, restore() {}, strokeText() {},
    measureText: () => ({ width: 48 }),
    drawImage(image, x, y, size) { icons.push({ image, bottom: y + size }); },
    fillText(text, x, y) { labels.push({ text, y }); }
  };
  drawObjects(ctx, state);
  assert.equal(icons[0].image.src, iconSource(drop.key));
  assert.equal(labels[0].text, relics[drop.key].name);
  assert.ok(labels[0].y > icons[0].bottom);
  state.player.x += 110;
  drawObjects(ctx, state);
  assert.equal(labels.length, 1);
  state.player.x = x;
  interact(state);
  assert.equal(state.relics.get(drop.key), 1);
  assert.equal(state.objects.length, 0);
  drawAcquisition(ctx, state);
  assert.equal(icons.at(-1).image, icons[0].image);
  assert.equal(labels.at(-1).text, '+1 ' + relics[drop.key].name);
  assert.equal(loads, before);
});

// 只替代视图使用的原生节点接口，点击和键盘切换仍运行实际图鉴回调。
class Element {
  children = [];
  dataset = {};
  style = { setProperty(name, value) { this[name] = value; } };
  classList = { toggle() {}, add() {} };
  clientHeight = 320;
  offsetHeight = 80;
  constructor(tag) { this.tagName = tag.toUpperCase(); }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren() { this.children = []; }
  setAttribute(key, value) { this[key] = value; }
  getContext() { return { fillRect() {} }; }
  focus() { document.activeElement = this; }
  click() { this.onclick(); }
  scrollIntoView() {}
}
const root = new Element('div');
globalThis.document = { createElement: tag => new Element(tag), getElementById: () => root };
globalThis.window = { matchMedia: () => ({ matches: false }), addEventListener() {} };
globalThis.getComputedStyle = () => ({ gridTemplateColumns: '80px 80px 80px 80px 80px' });

test('catalog grid, guide switch, locked details, keyboard paging and back', () => {
  let left = false;
  const key = openCatalog(() => { left = true; });
  const [, nav, center, details, foot] = root.children;
  const [toolbar, grid] = center.children;
  const press = code => key({ code, preventDefault() {} });
  assert.equal(nav.children.length, 9);
  assert.equal(grid.children.length, 35);
  assert.equal(grid.children[0]['aria-pressed'], 'true');
  press('KeyS');
  assert.equal(document.activeElement, grid.children[5]);
  press('PageDown');
  assert.equal(document.activeElement, grid.children[25]);
  press('KeyE');
  assert.equal(grid.children.length, 7);
  assert.equal(grid.children[0]['aria-pressed'], 'true');
  toolbar.children[3].click();
  assert.equal(grid.children.length, 1);
  assert.equal(grid.children[0].children[0].src, iconSource('boots'));
  nav.children[2].click();
  const locked = grid.children.find(cell => cell.children[0].src === iconSource('ice'));
  locked.click();
  assert.equal(details.children[0].children[0].children[0].src, iconSource('ice'));
  assert.equal(details.children.at(-1).children[1].textContent, '暂不可获取');
  foot.children[0].click();
  assert.equal(grid.children.length, 13);
  nav.children[0].click();
  assert.equal(grid.children.length, 15);
  foot.children.at(-1).click();
  assert.ok(left);
});

test('bag and acquisition history keep per-item IDs and actual descriptions', async () => {
  const { renderBagItems } = await import('../src/ui.js');
  const bag = new Element('div');
  renderBagItems(bag, Object.keys(relics).map(key => ({ key, source: '宝箱', amount: 2 })));
  const [info, grid] = bag.children;
  for (const [i, key] of Object.keys(relics).entries()) {
    const cell = grid.children[i];
    assert.equal(cell.children[0].src, iconSource(key));
    cell.click();
    assert.equal(info.hidden, false);
    assert.ok(info.textContent.includes(relics[key].detail));
  }
});
