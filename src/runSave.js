const key = 'rogue-pulse-run-v1';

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
    return state?.player?.hp > 0 && state.relics instanceof Map && Array.isArray(state.objects) ? state : null;
  } catch { return null; }
}

export function clearRun() {
  try { localStorage.removeItem(key); } catch { /* 本地存储不可用时仍允许结束战局。 */ }
}
