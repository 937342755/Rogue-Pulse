export const touchInput = window.matchMedia('(any-pointer: coarse)');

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
