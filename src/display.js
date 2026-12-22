// 只缩放显示尺寸，逻辑视野保持 960×540，瞄准仍由画布坐标换算。
export function setupDisplay() {
  const main = document.querySelector('main');
  const arena = main.querySelector('.arena');
  const button = document.getElementById('fullscreen');
  let pending = false;
  function fit() {
    pending = false;
    const bodyStyle = getComputedStyle(document.body);
    const space = name => parseFloat(bodyStyle[name]) || 0;
    const overhead = main.getBoundingClientRect().height - arena.getBoundingClientRect().height;
    const width = document.documentElement.clientWidth - space('paddingLeft') - space('paddingRight');
    const height = window.innerHeight - space('paddingTop') - space('paddingBottom') - overhead;
    main.style.width = Math.max(1, Math.min(width, height * 16 / 9)) + 'px';
  }
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(fit);
  }
  const observer = new ResizeObserver(schedule);
  for (const element of main.querySelectorAll(':scope > header, :scope > .hud, :scope > footer')) observer.observe(element);
  new MutationObserver(schedule).observe(document.getElementById('overlay'), { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('resize', schedule);
  document.addEventListener('fullscreenchange', () => {
    button.textContent = document.fullscreenElement ? '退出全屏' : '全屏';
    schedule();
  });
  button.hidden = !document.fullscreenEnabled;
  button.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      button.textContent = '请按 F11 全屏';
    }
    button.blur();
  });
  schedule();
}
