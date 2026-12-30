// 姿势只观察战斗时间，不推进判定。瞬发动作不写入存档。
export const keeperFrames = Array.from({length:9}, (_, i) => 'keeper-' + i);
const events = new WeakMap();

export function keeperCue(boss, type) {
  const cue = events.get(boss) ?? {};
  cue[type] = boss.age;
  events.set(boss, cue);
}

export function keeperPose(boss) {
  const cue = events.get(boss);
  const dash = boss.hazards?.find(h => h.shape === 'dash');
  const slam = boss.hazards?.find(h => h.shape === 'disk');
  if (dash) {
    if (dash.time >= 0) return 5;
    return dash.time < -dash.delay * 0.55 ? 3 : 4;
  }
  if (boss.age - cue?.slam < 0.24) return 7;
  if (slam) return slam.time < -slam.delay * 0.75 ? 3 : 6;
  if (boss.age - cue?.fire < 0.22) return 8;
  if (boss.fireIn < 0.18) return 6;
  if (boss.frozen > 0 || boss.busy) return 1;
  return [0, 1, 2, 1][Math.floor(boss.age * 7) % 4];
}
