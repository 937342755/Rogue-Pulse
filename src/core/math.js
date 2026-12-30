export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// 完整的 100% 保证一次触发，零头用于下一次触发概率。
export function extraTriggers(chance = 0) {
  const guaranteed = Math.floor(chance);
  const remainder = chance - guaranteed;
  return guaranteed + Number(remainder > 0 && Math.random() < remainder);
}
