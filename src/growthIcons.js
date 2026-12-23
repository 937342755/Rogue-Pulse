// 32 × 32 双层图形。外壳继承分区颜色，高亮层保留武器刃口、脉冲等识别特征。
// 各图形独立绘制，缩到手机尺寸时仍能靠轮廓区分同组属性。
const glyphs = {
  // 火力：穿甲弹头、三连发、锁定准星、爆裂闪电。
  damage: [
    'M5 19 18 6 28 4 26 14 13 27Z M14 10 22 18 M3 23 9 29',
    'M19 9 25 7 23 13Z M8 19 13 14 15 16 10 21Z'
  ],
  haste: [
    'M3 8H11L18 16 11 24H3L10 16Z M15 8H22L29 16 22 24H15L22 16Z',
    'M3 12H6L9 16 6 20H3L6 16Z M18 9H21L27 16 21 23H18L24 16Z'
  ],
  crit: [
    'M12 5H8L5 8V12 M20 5H24L27 8V12 M27 20V24L24 27H20 M12 27H8L5 24V20 M16 2V9 M16 23V30 M2 16H9 M23 16H30',
    'M16 10 22 16 16 22 10 16Z'
  ],
  critDamage: [
    'M12 9 5 6 8 14 2 18 10 20 6 28 15 24 21 29 22 21 30 19 24 14 28 6 21 9',
    'M16 2H24L18 13H23L11 27 14 17H9Z'
  ],
  // 机动：喷射靴、回转计时器、破冰晶体。
  speed: [
    'M12 5H23L20 15 23 19 29 21V25H7L5 22 10 16Z M3 9H8 M2 14H6 M9 29H25',
    'M13 9H19L16 13H20L11 21 13 15H10Z'
  ],
  skillHaste: [
    'M8 8A12 12 0 1 1 4 19 M3 6V13H10 M24 4 28 8',
    'M16 7H22L17 14H22L12 26 14 18H10Z'
  ],
  slowResistance: [
    'M16 3V29 M5 9 27 23 M5 23 27 9 M11 5 16 10 21 5 M11 27 16 22 21 27 M4 14 10 12 9 6 M23 26 22 20 28 18',
    'M3 26 25 4H30L8 26Z'
  ],
  // 生存：心电、分层装甲、虹吸血滴。
  health: [
    'M16 28 4 16V9L8 5H13L16 8 19 5H24L28 9V16Z',
    'M2 14H10L13 9 17 18 19 14H30V17H21L17 23 13 15 12 17H2Z'
  ],
  defense: [
    'M16 3 28 7 26 20 16 29 6 20 4 7Z M8 18 16 24 24 18',
    'M16 7 23 10 22 15 16 20Z M9 10 14 8V11L9 13Z'
  ],
  lifesteal: [
    'M16 3 24 14Q29 22 21 27Q16 30 11 27Q3 22 8 14Z M3 6 7 10 M29 6 25 10',
    'M14 12H18V16H22V20H18V24H14V20H10V16H14Z'
  ],
  // 战术：击穿护板、医疗十字与护翼、测距镜。
  armorPenetration: [
    'M10 5H21L16 12H9L6 17H13L6 27H3Z M24 5H29L22 27H11L16 20H23L26 15H19Z',
    'M2 20 19 11 18 7 30 8 24 18 22 14 4 24Z'
  ],
  healing: [
    'M11 4H21V11H28V20H21V27H11V20H4V11H11Z M3 24 8 29 M29 24 24 29',
    'M14 8H18V14H24V17H18V23H14V17H8V14H14Z'
  ],
  range: [
    'M11 6A11 11 0 0 0 11 26 M21 6A11 11 0 0 1 21 26 M16 2V9 M16 23V30 M3 16H7',
    'M9 14H19V10L27 16 19 22V18H9Z'
  ]
};

export function growthIcon(key) {
  const [shell, light] = glyphs[key];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <path d="${shell}" stroke="currentColor" stroke-width="2.4" stroke-linejoin="bevel"
      stroke-linecap="square" fill="currentColor" fill-opacity=".24"/>
    <path d="${light}" fill="#f4fcff"/>
  </svg>`;
}
