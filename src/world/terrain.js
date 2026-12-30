import { world } from '../core/balance.js';
import { distance } from '../core/math.js';

// 掩体之间留出绕行通道，避开出生点和交互范围。
export function createTerrain(objects, center) {
  const rocks = [];
  for (let i = 0; i < 600 && rocks.length < 96; i++) {
    const rock = {
      x: 150 + Math.random() * (world.width - 300),
      y: 150 + Math.random() * (world.height - 300),
      r: 32 + Math.random() * 24
    };
    if (distance(center, rock) < 220 + rock.r) continue;
    if (objects.some(obj => distance(obj, rock) < rock.r + 95)) continue;
    if (rocks.some(other => distance(other, rock) < other.r + rock.r + 105)) continue;
    rocks.push(rock);
  }
  return rocks;
}

// 沿法线推出重叠部分。追击者正对掩体时沿切线绕行，避免一直原地顶墙。
export function resolveCover(rocks, actor, pursuitStep = 0, target) {
  for (const rock of rocks) {
    const radius = rock.r + actor.r;
    const dx = actor.x - rock.x;
    const dy = actor.y - rock.y;
    if (dx * dx + dy * dy >= radius * radius) continue;
    const angle = Math.atan2(dy, dx);
    const turn = Math.min(pursuitStep, radius - Math.hypot(dx, dy)) / radius;
    const direction = target && dx * (target.y - rock.y) < dy * (target.x - rock.x) ? -1 : 1;
    actor.x = rock.x + Math.cos(angle + direction * turn) * radius;
    actor.y = rock.y + Math.sin(angle + direction * turn) * radius;
    return;
  }
}

// 检查整段弹道，避免高速弹幕单帧穿过掩体。
export function blocked(rocks, shot, dx, dy) {
  const lengthSquared = dx * dx + dy * dy || 1;
  return rocks.some(rock => {
    const x = rock.x - shot.x;
    const y = rock.y - shot.y;
    const t = Math.max(0, Math.min(1, (x * dx + y * dy) / lengthSquared));
    return (x - t * dx) ** 2 + (y - t * dy) ** 2 <= (rock.r + 5) ** 2;
  });
}
