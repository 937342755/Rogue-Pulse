// behavior 选择攻击机制，visual 选择绘制方式。新武器可以重用任一现有机制。
export const weaponTypes = {
  gun: {
    name: '普通子弹', detail: '自动瞄准最近的敌人', behavior: 'projectile', visual: 'bullet',
    interval: 0.48, damage: 1, speed: 560, hitRadius: 4, talent: 'damage', draft: false
  },
  wave: {
    rarities: { count: 'legendary', bursts: 'epic' },
    name: '冲击波', detail: '从角色周围发出范围攻击', behavior: 'pulse',
    interval: 4, damage: 2, radius: 112, radiusPerWave: 19, blastColor: '123, 234, 255'
  },
  saw: {
    name: '飞锯', detail: '发射会穿透敌人的旋转锯片', behavior: 'projectile', visual: 'saw',
    interval: 2.8, damage: 2, speed: 340, hitRadius: 10, piercing: true
  },
  orbit: {
    rarities: { interval: 'rare', damage: 'common', count: 'legendary' },
    name: '环绕火球', detail: '火球绕身旋转，接触敌人时造成伤害', behavior: 'orbit',
    interval: 0.65, damage: 1, hitRadius: 9, orbitRadius: 62, angularSpeed: 3
  },
  fireball: {
    name: '火球术', detail: '发射火球，命中后爆炸', behavior: 'projectile', visual: 'fireball',
    interval: 2.5, damage: 3, speed: 415, hitRadius: 8, blastRadius: 60, blastColor: '255, 140, 72'
  },
  frost: {
    name: '减速炸弹', detail: '在怪群中炸开，降低敌人移动速度', behavior: 'bomb',
    interval: 4.5, damage: 1, fuse: 0.5, blastRadius: 108, blastColor: '151, 190, 255', marker: '#a0caff', slowDuration: 3
  },
  grenade: {
    name: '手雷', detail: '投向敌人所在位置，短暂延时后爆炸', behavior: 'bomb',
    interval: 3.8, damage: 4, fuse: 0.8, blastRadius: 82, blastColor: '255, 199, 90', marker: '#fcd071'
  }
};

