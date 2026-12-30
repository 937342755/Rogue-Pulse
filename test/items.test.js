import { itemHints } from '../src/items/itemHints.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { catalogEntries, filteredItems } from '../src/items/catalog.js';
import { openCatalog } from '../src/ui/catalogView.js';
import { purposes, itemIconIds, iconSource, preloadItems } from '../src/items/itemIcons.js';
import { itemRarities, rarities, relics } from '../src/items/definitions.js';
import { createRound } from '../src/combat/combat.js';
import { renderMaterials, renderProfile } from '../src/ui/bagProfile.js';
import { weaponTypes } from '../src/combat/weaponTypes.js';
import { dropLoot, groundItemInfo, interact } from '../src/world/expedition.js';
import { drawObjects, objectIcon } from '../src/world/field.js';

test('every item has a short combat hint without stat values', () => {
  assert.deepEqual(Object.keys(itemHints).sort(), Object.keys(relics).sort());
  for (const hint of Object.values(itemHints)) assert.match(hint, /^[^0-9%]{1,18}$/);
});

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
  assert.equal(all.length, 55);
  assert.equal(all.filter(item => item.available).length, 40);
  for (const [id, item] of Object.entries(relics)) {
    assert.ok(purposes[item.category]);
    assert.equal(item.icon, id);
    assert.equal(all.find(entry => entry.id === id).detail, item.detail);
    assert.equal(objectIcon({ kind: 'relic', key: id }), id);
  }
  for (const tier of Object.keys(itemRarities)) {
    for (const purpose of Object.keys(purposes)) {
      const expected = all.filter(item => item.category === purpose && item.tier === tier);
      assert.deepEqual(filteredItems(tier, purpose, 'tier'), expected);
    }
  }
  assert.equal(objectIcon({ kind: 'chest', key: 'boots' }), 'chest');
  assert.equal(objectIcon({ kind: 'potion', key: 'boots' }), 'potion');
  assert.equal(objectIcon({kind:'shardShop'}),'exchange');
  for (const kind of ['shop', 'printer']) assert.equal(objectIcon({ kind, key: 'gear' }), 'gear');
});

let loads = 0;
globalThis.Image = class {
  complete = true;
  naturalWidth = 40;
  constructor() { loads++; }
  cloneNode() { return { src: this.src }; }
};

test('real elite drop, nearby label below sprite and pickup reuse one cached icon', t => {
  preloadItems();
  const before = loads;
  const state = createRound({});
  const { x, y } = state.player;
  state.objects = [];
  t.mock.method(Math, 'random', () => 0);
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
  assert.equal(groundItemInfo(state, drop).detail, itemHints[drop.key]);
  interact(state);
  assert.equal(state.relics.get(drop.key), 1);
  assert.equal(state.objects.length, 0);
  assert.equal(state.relicHistory[0].key, drop.key);
  assert.ok(state.relicToastUntil > state.elapsed);
  assert.equal(loads, before);
});

// 只替代视图使用的原生节点接口，点击和键盘切换仍运行实际图鉴回调。
class Element {
  getBoundingClientRect() { return { left: 180, right: 260, top: 50, width: 140, height: 120 }; }
  children = [];
  dataset = {};
  style = { setProperty(name, value) { this[name] = value; } };
  classList = { toggle() {}, add() {} };
  clientHeight = 320;
  offsetHeight = 80;
  constructor(tag) { this.tagName = tag.toUpperCase(); }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(key, value) { this[key] = value; }
  getContext() { return { fillRect() {}, translate() {}, scale() {}, save() {}, restore() {}, rotate() {} }; }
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
  assert.equal(nav.children.length, 11);
  assert.equal(grid.children.length, 55);
  assert.equal(grid.children[0]['aria-pressed'], 'true');
  press('KeyS');
  assert.equal(document.activeElement, grid.children[5]);
  press('PageDown');
  assert.equal(document.activeElement, grid.children[25]);
  press('KeyE');
  assert.equal(grid.children.length, 11);
  assert.equal(grid.children[0]['aria-pressed'], 'true');
  toolbar.children[3].click();
  assert.equal(grid.children.length, 2);
  assert.ok(grid.children.some(cell => cell.children[0].src === iconSource('boots')));
  nav.children[2].click();
  const locked = grid.children.find(cell => cell.children[0].src === iconSource('ice'));
  locked.click();
  assert.equal(details.children[0].children[0].children[0].src, iconSource('ice'));
  assert.equal(details.children.at(-1).children[1].textContent, '暂不可获取');
  foot.children[0].click();
  assert.equal(grid.children.length, 14);
  nav.children[0].click();
  assert.equal(grid.children.length, 15);
  foot.children.at(-1).click();
  assert.ok(left);
});

test('bag and acquisition history keep per-item IDs and actual descriptions', async () => {
  const { renderBagItems } = await import('../src/ui/ui.js');
  const bag = new Element('div');
  renderBagItems(bag, Object.keys(relics).map(key => ({ key, source: '宝箱', amount: 2 })));
  const [info, grid] = bag.children;
  for (const [i, key] of Object.keys(relics).entries()) {
    const cell = grid.children[i];
    assert.equal(cell.children[0].src, iconSource(key));
    cell.click();
    assert.equal(info.hidden, false);
    assert.equal(info.children[0].children[0].src, iconSource(key));
    assert.equal(info.children[1].textContent, itemRarities[relics[key].tier].name + ' · 持有 ×2');
    assert.equal(info.children.at(-1).textContent, relics[key].detail);
    cell.onpointerleave({ pointerType: 'mouse' });
    assert.equal(info.hidden, true);
  }
});

test('profile shows live bonuses, protection and three distinct skill details without levels', () => {
  const state = createRound({});
  state.player.hp = 72;
  state.player.protectedUntil = 15;
  state.elapsed = 3;
  state.shooter.overdrive = 4;
  state.cooldowns.r = 19;
  const bag = new Element('div');
  renderProfile(bag, state);
  const [left, right] = bag.children[0].children;
  const [, hp, effects] = left.children;
  const [stats, info, skills] = right.children;
  assert.equal(hp.children[2].value, 72);
  assert.equal(stats.children.length, 11);
  const values = Object.fromEntries(stats.children.map(cell => cell.children.map(el => el.textContent)));
  assert.equal(values['吸血'], undefined);
  assert.equal(values['攻速加成'], '+66.75%');
  assert.equal(effects.children.length, 2);
  effects.children[0].click();
  assert.equal(info.children[1].textContent, '致命保护');
  assert.equal(info.children[2].textContent, '12 秒后就绪');
  assert.equal(new Set(skills.children.map(btn => btn.innerHTML)).size, 3);
  const definitions = [weaponTypes.rifle, state.kit.e, state.kit.r];
  for (const [i, button] of skills.children.entries()) {
    button.click();
    assert.equal(stats.hidden, true);
    assert.equal(info.hidden, false);
    assert.equal(info.children[1].textContent, definitions[i].name);
    assert.equal(info.children[3].textContent, definitions[i].detail);
    assert.doesNotMatch(button['aria-label'], /Lv\./);
  }
  assert.match(info.children[2].textContent, /剩余 19 秒/);
  skills.children[2].click();
  assert.equal(stats.hidden, false);
  assert.equal(info.hidden, true);
});

test('materials show the current core and shard balances with the matching icons', () => {
  const state = createRound({});
  state.cores = 9;
  state.shards = { common: 4, rare: 0, epic: 2, legendary: 1 };
  const bag = new Element('div');
  renderMaterials(bag, state);
  const [core, shards] = bag.children[0].children;
  assert.equal(core.children[0].src, iconSource('cores'));
  assert.equal(core.children[2].textContent, 9);
  assert.equal(shards.children.length, 5);
  assert.equal(shards.children[4].children[0].src, iconSource('specialShard'));
  for (const [i, key] of Object.keys(rarities).entries()) {
    const [image, label, amount] = shards.children[i].children;
    assert.equal(image.src, iconSource(key + 'Shard'));
    assert.equal(label.textContent, rarities[key].name + '碎片');
    assert.equal(amount.textContent, state.shards[key]);
  }
});
