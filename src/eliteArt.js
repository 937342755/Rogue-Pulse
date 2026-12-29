// 所有楼层和零域守卫共用同一套招式标识。删除单个映射即可回退旧外观。
export const eliteArt = {
  fan: 'elite-fan',
  charger: 'elite-charger',
  guardian: 'elite-guardian',
  bomber: 'elite-bomber',
  doubleCharge: 'elite-doubleCharge'
};

// 只读取战斗时钟和既有动作，暂停时特效同步停止。
export function drawEliteSignals(ctx, enemy, elapsed, scale) {
  const { role, action } = enemy;
  const bright = Math.sin(elapsed * 16) > 0;
  ctx.save();
  ctx.scale(scale, scale);
  if (role === 'guardian') {
    ctx.fillStyle = '#eaffff';
    ctx.globalAlpha = 0.55 + 0.4 * Math.sin(elapsed * 4);
    ctx.fillRect(-1, -16, 2, 8);
    ctx.fillRect(-4, -13, 8, 2);
  } else if (action?.time > 0 && role === 'fan') {
    ctx.fillStyle = bright ? '#fffbd7' : '#ffaf47';
    for (const side of [-1, 1]) {
      const x = side * 13;
      ctx.fillRect(x - 1, 6, 2, 2);
      ctx.fillRect(x - 3, 10, 2, 2);
      ctx.fillRect(x + 1, 10, 2, 2);
    }
  } else if (action?.time > 0 && role === 'bomber') {
    ctx.fillStyle = bright ? '#f7ffab' : '#c0ff47';
    ctx.fillRect(6, -16, 3, 3);
  } else if (action && (role === 'charger' || role === 'doubleCharge')) {
    // 冲锋时沿真实运动方向留下短尾迹，二段使用与预警线相同的粉色。
    ctx.rotate(action.angle);
    ctx.fillStyle = action.second ? '#ff88bb' : role === 'charger' ? '#ffac45' : '#ff5549';
    for (const side of [-1, 1]) {
      if (action.time > 0) {
        ctx.fillRect(20, side * 5, bright ? 6 : 3, 2);
      } else {
        ctx.fillRect(-33, side * 9, 15, 2);
        ctx.fillRect(-25, side * 14, 9, 1);
      }
    }
  }
  ctx.restore();
}
