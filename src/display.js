// 外框尺寸由 CSS 统一计算。竖屏提示期间暂停输入和战斗，保留当前面板。
export function setupDisplay(clearInput) {
  const main = document.querySelector('main');
  const button = document.getElementById('fullscreen');
  const hint = document.getElementById('rotate-device');
  const rotate = document.getElementById('rotate-fullscreen');
  const portrait = window.matchMedia('(pointer: coarse) and (orientation: portrait)');

  function syncDisplay() {
    hint.hidden = !portrait.matches;
    main.inert = portrait.matches;
    if (portrait.matches) clearInput();
    const fullscreen = !!document.fullscreenElement;
    button.textContent = fullscreen ? '退出全屏' : '全屏';
    button.hidden = !document.fullscreenEnabled;
    rotate.hidden = fullscreen || !document.fullscreenEnabled || !screen.orientation?.lock;
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
        if (window.matchMedia('(pointer: coarse)').matches && screen.orientation?.lock) {
          // 部分移动浏览器只允许在用户主动进入全屏后锁定方向。
          try { await screen.orientation.lock('landscape'); } catch { /* 保留手动旋转提示 */ }
        }
      }
    } catch {
      if (portrait.matches) rotate.hidden = true;
      else button.textContent = '全屏不可用';
    }
    button.blur();
  }

  portrait.addEventListener('change', syncDisplay);
  document.addEventListener('fullscreenchange', syncDisplay);
  button.addEventListener('click', toggleFullscreen);
  rotate.addEventListener('click', toggleFullscreen);
  syncDisplay();
  return portrait;
}
