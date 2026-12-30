export function pixelPainter(parts, palette) {
  // 预先合并横向同色像素，游戏循环只负责定位与着色。
  const sprites = {};
  for (const [name, rows] of Object.entries(parts)) {
    const runs = [];
    rows.forEach((row, y) => {
      for (const match of row.matchAll(/([a-z])\1*/g)) {
        runs.push([match.index, y, match[0].length, palette[match[1]]]);
      }
    });
    sprites[name] = runs;
  }

  return function paint(ctx, part, x, y, flash = false) {
    for (const [u, v, width, color] of sprites[part]) {
      ctx.fillStyle = flash && color !== palette.k ? '#ffffff' : color;
      ctx.fillRect(x + u, y + v, width, 1);
    }
  };
}
