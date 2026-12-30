import { drawScout } from '../../characters/scout/scout.js';
import { drawTitleArt } from './titleArt.js';

// 低分辨率绘制分层天际线，和战斗角色共用像素网格。
const canvas = document.getElementById('skyline');
const sky = canvas.getContext('2d');
let last = -100;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function buildings(y, color, spacing, layer) {
  for (let i = 0; i < 320 / spacing; i++) {
    const x = i * spacing;
    const top = y - Math.floor(16 + 15 * Math.sin(i * 13.87 + layer));
    sky.fillStyle = color;
    sky.fillRect(x, top, spacing - 1, 180 - top);
    sky.fillRect(x + 2, top - 3, spacing - 6, 4);
    if (i % 4 === 2) sky.fillRect(x + 3, top - 14, 1, 13);
    for (let row = top + 3; row < 168; row += 5) {
      for (let col = x + 2; col < x + spacing - 2; col += 4) {
        if ((col * 17 + row * 3) % 11 > 3) continue;
        sky.fillStyle = (col + row) % 7 ? '#6873b6' : '#ff9eab';
        sky.fillRect(col, row, 2, 1);
      }
    }
  }
}

export function drawTitle(now, force = false) {
  if (!force && now - last < 80) return;
  last = now;
  const t = reducedMotion.matches ? 0 : now / 1000;
  const gradient = sky.createLinearGradient(0, 0, 0, 155);
  gradient.addColorStop(0, '#060824');
  gradient.addColorStop(0.49, '#392487');
  gradient.addColorStop(0.87, '#ed328e');
  gradient.addColorStop(1, '#ff978e');
  sky.fillStyle = gradient;
  sky.fillRect(0, 0, 320, 180);
  for (let i = 1; i < 90; i++) {
    sky.fillStyle = Math.sin(i + t * 2) > 0.75 ? '#fff2d8' : '#a99bde';
    sky.fillRect(i * 119 % 320, i * i % 83, 1, 1);
  }
  for (let y = -39; y <= 39; y++) {
    const half = Math.round(Math.sqrt(39 ** 2 - y ** 2));
    sky.fillStyle = y < -15 ? '#ffe1bc' : y < 5 ? '#ff99a6' : '#ff4f9c';
    if (y < -7 || y % 5) sky.fillRect(246 - half, 67 + y, half * 2, 1);
  }
  for (let i = 0; i < 15; i++) {
    sky.fillStyle = '#f8bada88';
    sky.fillRect(Math.floor((i * 87 + t * 2) % 380) - 60, 54 + i * 37 % 56, 15 + i * 11 % 45, 1 + i % 2);
  }
  buildings(135, '#56477e', 10, 1);
  buildings(153, '#302d59', 16, 2);
  buildings(173, '#1a1b36', 21, 3);
  for (const [x, y, color] of [[166, 76, '#4df8ff'], [292, 62, '#ff55bc'], [307, 94, '#6ffaff']]) {
    sky.fillStyle = '#10122e';
    sky.fillRect(x, y, 12, 165 - y);
    sky.fillRect(x + 4, y - 14, 1, 14);
    sky.fillStyle = color;
    sky.fillRect(x + 4, y - 15, 1, 2);
    sky.fillRect(x + 1, y + 2, 1, 38);
    for (let j = 0; j < 8; j++) sky.fillRect(x + 5, y + 4 + j * 4, 5, 1);
  }
  sky.fillStyle = '#101328';
  sky.fillRect(174, 148, 146, 32);
  sky.fillRect(184, 143, 136, 5);
  sky.fillStyle = '#46f5ff';
  sky.fillRect(184, 143, 136, 1);
  for (let x = 176; x < 320; x += 16) sky.fillRect(x, 151, 8, 1);
  sky.save();
  // 整数像素上的一像素呼吸位移，新旧资源共用同一场景与动画时钟。
  const bob = Math.round(Math.sin(t * 1.4));
  sky.fillStyle = '#4df8ff';
  for (let i = 0; i < 3; i++) {
    sky.fillRect(222 + i * 19, 135 + Math.round(Math.sin(t + i) * 2), 2, 1);
  }
  if (drawTitleArt(sky, bob) === 'legacy') {
    sky.translate(247, 111 + bob);
    sky.scale(-1.9, 1.9);
    drawScout(sky, { time: t, stride: 0, facing: 1, shot: -10, storm: -10, rollAt: -10 }, null, false);
  }
  sky.restore();
  const shade = sky.createLinearGradient(0, 0, 213, 0);
  shade.addColorStop(0, '#0d1026');
  shade.addColorStop(0.52, '#11152ce8');
  shade.addColorStop(1, '#11152c00');
  sky.fillStyle = shade;
  sky.fillRect(0, 0, 213, 180);
}
