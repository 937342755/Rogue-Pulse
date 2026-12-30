import { manualSkillRange } from './aim.js';

// 触屏笔记本优先按主输入设备判断，避免鼠标玩家也出现整套摇杆。
export const touchInput = window.matchMedia('(pointer: coarse)');

export function bindJoystick(joystick) {
  const thumb = joystick.firstElementChild;
  const movement = { x: 0, y: 0 };
  let pointer = null;

  function reset() {
    const previous = pointer;
    pointer = null;
    movement.x = movement.y = 0;
    thumb.style.transform = '';
    if (previous !== null && joystick.hasPointerCapture(previous)) {
      joystick.releasePointerCapture(previous);
    }
  }

  function move(event) {
    if (event.pointerId !== pointer) return;
    const rect = joystick.getBoundingClientRect();
    const travel = (rect.width - thumb.offsetWidth) / 2;
    const x = (event.clientX - rect.left - rect.width / 2) / travel;
    const y = (event.clientY - rect.top - rect.height / 2) / travel;
    const length = Math.hypot(x, y);
    const limit = Math.max(1, length);
    thumb.style.transform = `translate(${x / limit * travel}px, ${y / limit * travel}px)`;
    // 摇杆中心保留死区，避免手指静止时角色漂移。
    const strength = length > 0.15 ? Math.min(1, (length - 0.15) / 0.85) / length : 0;
    movement.x = x * strength;
    movement.y = y * strength;
  }

  joystick.addEventListener('pointerdown', event => {
    if (pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    joystick.setPointerCapture(pointer);
    move(event);
  });
  joystick.addEventListener('pointermove', move);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    joystick.addEventListener(type, event => {
      if (event.pointerId === pointer) reset();
    });
  }
  return { movement, reset };
}

export function bindAimButtons(controls, start, activate) {
  const deadZone = 8;
  let gesture = null;

  function finish(cancelled) {
    if (!gesture) return;
    const { button, pointer, action, dragged } = gesture;
    gesture = null;
    delete button.dataset.aiming;
    if (button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
    action.end(dragged, cancelled);
  }

  function move(event) {
    if (event.pointerId !== gesture?.pointer) return;
    const x = event.clientX - gesture.x;
    const y = event.clientY - gesture.y;
    const distance = Math.hypot(x, y);
    if (distance >= deadZone) {
      gesture.dragged = true;
      const scale = manualSkillRange / Math.max(gesture.reach, distance);
      gesture.action.move({ x: x * scale, y: y * scale });
    } else if (gesture.dragged) {
      gesture.action.move(null);
    }
  }

  controls.addEventListener('pointerdown', event => {
    const button = event.target.closest('[data-aim-action]');
    if (gesture || !button || button.disabled || event.button !== 0) return;
    const action = start(button.dataset.aimAction);
    if (!action) return;
    gesture = { button, action, pointer: event.pointerId, x: event.clientX, y: event.clientY,
      reach: Math.max(44, button.offsetWidth), dragged: false };
    button.dataset.aiming = '';
    button.setPointerCapture(event.pointerId);
  });
  controls.addEventListener('pointermove', move);
  controls.addEventListener('pointerup', event => {
    if (event.pointerId !== gesture?.pointer) return;
    move(event);
    finish(false);
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    controls.addEventListener(type, event => {
      if (event.pointerId === gesture?.pointer) finish(true);
    });
  }
  controls.addEventListener('click', event => {
    const button = event.target.closest('[data-aim-action]');
    // 指针由抬手处理，键盘或辅助技术仍可激活原生按钮。
    if (!gesture && button && !button.disabled && event.detail === 0 && !event.pointerType) activate(button.dataset.aimAction);
  });
  controls.addEventListener('contextmenu', event => event.preventDefault());
  return () => finish(true);
}
