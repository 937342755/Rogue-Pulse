import { relics } from '../items/definitions.js';
import { restoreHealth } from './stats.js';

// 攻击来源统一在死亡清理时结算，环境和非玩家击杀不触发收益。
export function isPlayerKill(enemy) {
  return !['environment', 'trap', 'enemy', 'object'].includes(enemy.deathSource);
}

export function registerHealingKill(state) {
  if (!state.relics.has('heart')) return;
  const meter = state.killHealing ??= { kills: 0, readyAt: 0 };
  // 冷却期间最多保留一次待触发进度，避免高密度击杀囤积治疗。
  meter.kills = Math.min(relics.heart.everyKills, meter.kills + 1);
}

export function updateKillHealing(state) {
  const count = state.relics.get('heart') ?? 0;
  const meter = state.killHealing;
  if (!count || !meter || meter.kills < relics.heart.everyKills || state.elapsed < meter.readyAt) return;
  meter.kills -= relics.heart.everyKills;
  meter.readyAt = state.elapsed + relics.heart.cooldown;
  restoreHealth(state, relics.heart.heal * count);
}
