import { markAmbushChests } from '../world/expedition.js';
import { explore } from '../world/exploration.js';
import { createEnvironment } from '../world/environment.js';
import { eliteRole } from '../enemies/rules.js';
import { experienceNeeded } from '../progression/progression.js';
import { relics } from '../items/definitions.js';
import { syncEnemyArmor } from '../world/danger.js';
import { ensureRestScrapper } from '../shops/machines.js';
import { ensureGoldShop } from '../shops/goldShop.js';
import { ensureExchange } from '../shops/exchange.js';
import { ensureCoreShop } from '../shops/economy.js';
const key = 'rogue-pulse-run-v1';

export function migrateRun(state) {
  if (state.progressionVersion === 2) return state;
  // 保留当前等级和经验条比例，超出一条的待结算经验也同比保留。
  const needed = experienceNeeded(state.level);
  state.xp = Math.floor(state.xp / Math.max(1, state.xpNeeded) * needed);
  state.xpNeeded = needed;
  delete state.effects.lifesteal;
  const copies = state.relics.get('bloodCell') ?? 0;
  if (copies) {
    state.relics.delete('bloodCell');
    state.relics.set('armor', (state.relics.get('armor') ?? 0) + copies);
    state.effects.armor = (state.effects.armor ?? 0) + relics.armor.effects.armor * copies;
  }
  // 地面、未售商品和最近获得记录也映射到替代道具。
  for (const collection of [state.objects, state.coreStock, state.relicHistory]) {
    for (const item of collection ?? []) if (item.key === 'bloodCell') item.key = 'armor';
  }
  if (state.character.paths) state.character.paths = state.character.paths.map(p => p === '吸血' ? '击杀回复' : p);
  state.killHealing = { kills: 0, readyAt: 0 };
  state.progressionVersion = 2;
  return state;
}

// 引用表保留首领、目标和三选一商店组的对象身份。
export function saveRun(state) {
  try {
    const seen = new Map(), nodes = [];
    function encode(v) {
      if (typeof v === 'number' && !Number.isFinite(v)) return { number: String(v) };
      if (!v || typeof v !== 'object') return v;
      if (seen.has(v)) return { ref: seen.get(v) };
      const id = nodes.length;
      seen.set(v, id);
      const type = v instanceof Map ? 'map' : v instanceof WeakSet ? 'weak' : v instanceof Set ? 'set' : Array.isArray(v) ? 'array' : 'object';
      const node = { type };
      nodes.push(node);
      node.data = type === 'map' ? [...v].map(([a,b]) => [encode(a), encode(b)])
        : type === 'weak' ? [] : type === 'set' || type === 'array' ? [...v].map(encode)
          : Object.entries(v).map(([a,b]) => [a, encode(b)]);
      return { ref: id };
    }
    const root = encode(state);
    localStorage.setItem(key, JSON.stringify({ version: 1, root, nodes }));
    return true;
  } catch { return false; }
}

export function loadRun() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.version !== 1 || !Array.isArray(saved.nodes)) return null;
    const values = saved.nodes.map(n => n.type === 'map' ? new Map() : n.type === 'set' ? new Set()
      : n.type === 'weak' ? new WeakSet() : n.type === 'array' ? [] : {});
    const decode = v => v && typeof v === 'object' ? 'ref' in v ? values[v.ref] : Number(v.number) : v;
    saved.nodes.forEach((n,i) => {
      const target = values[i];
      if (n.type === 'map') for (const [a,b] of n.data) target.set(decode(a),decode(b));
      else if (n.type === 'set') for (const v of n.data) target.add(decode(v));
      else if (n.type === 'array') target.push(...n.data.map(decode));
      else if (n.type === 'object') for (const [a,b] of n.data) if (a !== '__proto__') target[a] = decode(b);
    });
    const state = decode(saved.root);
    if (!(state?.player?.hp > 0 && state.relics instanceof Map && Array.isArray(state.objects))) return null;
    migrateRun(state);
    // 旧战局按每级 2% 缓存加成，换算后保留已投入的等级。
    if (!state.potionVersion) {
      state.effects.potionDrop = (state.effects.potionDrop ?? 0) / 2;
      state.potionVersion = 2;
    }
    // 旧强化弹头提供普攻伤害。只迁移该道具份额，保留其他来源。
    const itemsChanged = state.itemVersion !== 5;
    if (itemsChanged) {
      const bonus = (state.relics.get('ammo') ?? 0) * relics.ammo.effects.attack;
      state.effects.power = Number(((state.effects.power ?? 0) - bonus).toFixed(6));
      state.effects.attack = Number(((state.effects.attack ?? 0) + bonus).toFixed(6));
      state.itemVersion = 5;
    }
    // 旧战局没有走过的路线数据，从当前位置开始记录，陷阱仅分配一次。
    const missingMap = state.phase !== 'rest' && !state.explored;
    if (missingMap) {
      explore(state);
      markAmbushChests(state);
    }
    const encountersChanged = state.encounterVersion !== 6;
    if (encountersChanged) {
      state.environment ??= state.phase === 'rest' ? [] : createEnvironment(state);
      state.encounterHazards ??= [];
      for (const enemy of state.enemies) {
        if (enemy.kind === 'elite') enemy.role ??= eliteRole(state.floor);
      }
      state.encounterVersion = 6;
    }
    syncEnemyArmor(state);
    const machineChanged = ensureRestScrapper(state);
    const coreChanged=ensureCoreShop(state);
    const goldChanged=ensureGoldShop(state);
    const shardChanged=ensureExchange(state);
    const versionChanged=state.marketVersion!==3;
    state.marketVersion=3;
    if (missingMap || encountersChanged || itemsChanged || machineChanged || coreChanged || goldChanged || shardChanged || versionChanged) saveRun(state);
    return state;
  } catch { return null; }
}

export function clearRun() {
  try { localStorage.removeItem(key); } catch { /* 本地存储不可用时仍允许结束战局。 */ }
}
