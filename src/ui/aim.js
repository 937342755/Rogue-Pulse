import { viewport } from '../core/balance.js';

export const manualSkillRange = 360;

// 镜头跟随角色，只保存相对画面中心的偏移。玩家移动时鼠标方向不漂移。
export function aimOffset(rect, clientX, clientY) {
  return {
    x: ((clientX - rect.left) / rect.width - 0.5) * viewport.width,
    y: ((clientY - rect.top) / rect.height - 0.5) * viewport.height
  };
}

export function manualTarget(state, offset = state.aim) {
  if (!offset || Math.hypot(offset.x, offset.y) < 4) return null;
  return { x: state.player.x + offset.x, y: state.player.y + offset.y };
}

export function resetAim(state) {
  state.aim = null;
  state.preview = null;
  state.touchPreview = false;
  state.touchSkillAim = null;
}

export function bindAim(canvas, getState, enabled) {
  const move = event => {
    if (event.pointerType === 'touch') return;
    const state = getState();
    if (!enabled() || !(event.buttons & 1)) {
      state.aim = null;
      return;
    }
    state.aim = aimOffset(canvas.getBoundingClientRect(), event.clientX, event.clientY);
  };
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' || !enabled()) return;
    if (event.button === 2) {
      getState().preview = null;
    } else if (event.button === 0) {
      canvas.setPointerCapture(event.pointerId);
      move(event);
    }
  });
  canvas.addEventListener('pointermove', event => {
    if (getState().aim) move(event);
  });
  canvas.addEventListener('contextmenu', event => {
    if (enabled()) event.preventDefault();
  });
  canvas.addEventListener('pointercancel', event => {
    if (event.pointerType !== 'touch') resetAim(getState());
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (event.pointerType !== 'touch') getState().aim = null;
  });
  // 鼠标同时按住左右键时浏览器不一定再次发送 pointerdown。
  canvas.addEventListener('mousedown', event => {
    if (event.button === 2) getState().preview = null;
  });
  window.addEventListener('mouseup', event => {
    if (event.button === 0) getState().aim = null;
  });
}
