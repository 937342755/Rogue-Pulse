import { zeroRules } from '../../world/zeroRules.js';

export const actionFrames = Object.fromEntries([2,3,4,5,6].map(floor =>
  [floor, Array.from({length:4}, (_, i) => `action-${floor}-${i}`)]));

// 跳砸落地的当帧会移除预警，单独记下收招时间，不改变存档结构。
const impacts = new WeakMap();
export function furnaceImpact(boss) {
  impacts.set(boss, boss.age);
}

// 返回 null 时使用原始站姿。只读战斗时钟，暂停和读档不需要动画计时器。
export function bossPose(floor, boss) {
  const hazards = boss.hazards ?? [];
  const age = boss.age;
  const firing = boss.fireIn > 2.58;
  const stride = [0, null, 1, null][Math.floor(age * (floor === 4 ? 5 : 4)) % 4];
  const line = hazards.find(h => h.shape === 'line');
  switch (floor) {
    case 2:
      if (line) return line.centered ? 3 : 2;
      if (hazards.some(h => h.shape === 'shot') || firing) return 3;
      return stride;
    case 3: {
      // 正在扩散的波不应一直占用施法姿势。
      const cast = hazards.find(h => h.time < 0.35 || h.spin);
      if (cast) return cast.time < 0 ? 2 : 3;
      return firing ? 3 : stride;
    }
    case 4: {
      const dash = hazards.find(h => h.shape === 'dash');
      if (dash) return dash.time < -0.35 ? 2 : 3;
      if (age - impacts.get(boss) < 0.24) return 3;
      if (hazards.some(h => h.jump)) return 2;
      const lava = hazards.find(h => h.shape === 'disk' && h.time < 0.45);
      if (lava) return lava.time < -0.25 ? 2 : 3;
      return firing ? 3 : stride;
    }
    case 5: {
      const cast = hazards.find(h => h.time < 0.55);
      if (cast) {
        if (cast.shape === 'disk') return cast.time < 0 ? 1 : 3;
        return cast.time < 0 ? 2 : cast.velocity ? 3 : 0;
      }
      return firing ? 3 : stride;
    }
    case 6: {
      const remaining = boss.weakUntil - age;
      if (boss.zeroCore && remaining > 0) {
        const edge = Math.min(remaining, zeroRules.weakSeconds - remaining);
        return edge < 0.13 ? 2 : 3;
      }
      return hazards.some(h => h.time < 0.15) ? 1 : 0;
    }
    default: return null;
  }
}
