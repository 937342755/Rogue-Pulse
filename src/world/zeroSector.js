import { zeroRules, onZeroRoad, inZeroArena } from './zeroRules.js';
import { campaign, world } from '../core/balance.js';
import { drawRelic, availableRelics, stockShop } from '../shops/economy.js';
import { stagePrice } from './danger.js';
import { makeEnemy } from '../enemies/threats.js';
import { distance } from '../core/math.js';

export function hasZeroSector(state) {
  return state.floor === 6 && !!state.zeroSector && state.phase !== 'rest';
}

export function poweredStations(state) {
  return state.zeroSector?.stations.filter(s => s.status === 'complete').length ?? 0;
}

// 三个固定区域，随机资源和掩体。道路以及中央场地完全净空，保证步行连通。
export function populateZeroSector(state) {
  const stations = zeroRules.districts.map(d => ({
    kind: 'powerStation', id: d.id, name: d.name + '供能站', x: d.x, y: d.y, status: 'idle'
  }));
  state.zeroSector = { version: 1, stations };
  Object.assign(state.player, zeroRules.spawn);
  state.objects.push({ kind: 'gate', ...zeroRules.center }, ...stations);
  for (const district of zeroRules.districts) {
    const cells = [];
    for (const dx of [-620, -360, 0, 360, 620]) {
      for (const dy of [-360, 0, 360]) {
        const p = { x: district.x + dx, y: district.y + dy };
        if (p.x < 160 || p.x > world.width - 160 || p.y < 160 || p.y > world.height - 160) continue;
        if (onZeroRoad(p, 35) || inZeroArena(p, 160) || distance(p, district) < 270) continue;
        cells.push(p);
      }
    }
    // 资源使用离散点位，各点至少相隔足够的交互距离。
    const take = () => {
      if (!cells.length) throw new Error('零域资源点不足 ' + district.id);
      return cells.splice(Math.floor(Math.random() * cells.length), 1)[0];
    };
    for (let i = 0; i < 6; i++) {
      const p = take();
      state.objects.push({ ...p, kind: 'chest', price: stagePrice(state, campaign.chestPrice),
        key: drawRelic(state, undefined, { source: 'chest' }) });
    }
    for (let i = 0; i < 2; i++) {
      const p = take();stockShop(state, p.x, p.y);
    }
    // 设施点位独立放在区域边缘，不挤占道路和出生区。
    for (let i = 0; i < 2; i++) {
      state.objects.push({ kind: 'printer', x: district.x + (i ? 270 : -270), y: district.y + 520,
        key: drawRelic(state, availableRelics(state), { source: 'printer' }) });
    }
    state.objects.push({ kind: 'scrapper', x: district.x, y: district.y + 530 });
  }
  for (let i = 0; i < campaign.potionCount; i++) {
    const angle = i * Math.PI * 2 / campaign.potionCount;
    state.objects.push({ kind: 'potion', x: zeroRules.center.x + Math.cos(angle) * 750,
      y: zeroRules.center.y + Math.sin(angle) * 750 });
  }
  const rocks = [];
  for (let n = 0; n < 900 && rocks.length < 96; n++) {
    const rock = { x: 180 + Math.random() * (world.width - 360),
      y: 180 + Math.random() * (world.height - 360), r: 32 + Math.random() * 20 };
    if (n % 2 === 0) {
      const storage = zeroRules.districts[0];
      rock.x = storage.x + (Math.random() - 0.5) * 1440;
      rock.y = storage.y + (Math.random() - 0.5) * 1200;
    }
    if (onZeroRoad(rock, rock.r + 25) || inZeroArena(rock, rock.r + 40)) continue;
    if (distance(rock, zeroRules.spawn) < 260) continue;
    if (state.objects.some(o => distance(o, rock) < rock.r + 110)) continue;
    if (rocks.some(o => distance(o, rock) < o.r + rock.r + 110)) continue;
    rocks.push(rock);
  }
  state.terrain = rocks;
}

export function startPowerStation(state, station) {
  if (!hasZeroSector(state) || state.phase !== 'explore'
    || !state.zeroSector.stations.includes(station) || station.status !== 'idle'
    || distance(state.player, station) > campaign.interactionRange) return false;
  const district = zeroRules.districts.find(d => d.id === station.id);
  district.guards.forEach((kind, i) => {
    const angle = i * Math.PI * 2 / district.guards.length;
    const guard = makeEnemy(state, { x: station.x + Math.cos(angle) * 170,
      y: station.y + Math.sin(angle) * 170 }, kind);
    if (kind === 'elite') guard.role = district.eliteRole;
    guard.stationId = station.id;
    state.enemies.push(guard);
  });
  station.status = 'active';
  state.notice = station.name + '已启动 · 清除守卫，可离开作战';
  state.noticeTime = 3;
  return true;
}

export function updatePowerStations(state) {
  if (!hasZeroSector(state) || state.phase !== 'explore') return;
  for (const station of state.zeroSector.stations) {
    if (station.status !== 'active' || state.enemies.some(e => e.stationId === station.id && e.hp > 0)) continue;
    station.status = 'complete';
    state.notice = poweredStations(state) === 3 ? '供能完成 · 返回中央启动零域核心'
      : station.name + '恢复供能 · ' + poweredStations(state) + ' / 3';
    state.noticeTime = 3;
  }
}

export function zeroGuideTarget(state) {
  const active = state.zeroSector.stations.filter(s => s.status === 'active');
  const options = active.length ? state.enemies.filter(e => e.hp > 0 && active.some(s => s.id === e.stationId))
    : state.zeroSector.stations.filter(s => s.status === 'idle');
  return options.sort((a,b) => distance(a,state.player)-distance(b,state.player))[0]
    ?? state.objects.find(o => o.kind === 'gate');
}

export function confineZeroBattle(state) {
  if (!hasZeroSector(state) || state.phase !== 'boss') return;
  const gap = distance(state.player, zeroRules.center);
  const limit = zeroRules.arenaRadius - state.player.r;
  if (gap <= limit) return;
  state.player.x = zeroRules.center.x + (state.player.x-zeroRules.center.x) * limit / gap;
  state.player.y = zeroRules.center.y + (state.player.y-zeroRules.center.y) * limit / gap;
}
