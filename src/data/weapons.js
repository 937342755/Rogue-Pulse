// behavior 选择攻击机制，visual 选择绘制方式。新武器可以重用任一现有机制。
export const weaponTypes = {
  rifle: {
    name: '脉冲步枪', detail: '18 发弹匣，每轮连射 3 发。打空后自动装填，基础时间 1.05 秒',
    behavior: 'projectile', visual: 'tracer', color: '#79f1de', baseBursts: 3, spacing: 0.09,
    interval: 0.93, damage: 1, speed: 680, hitRadius: 4
  },
  rocket: {
    name: '蜂巢火箭筒', detail: '火箭命中后爆炸，短暂延迟后再次引爆',
    behavior: 'projectile', visual: 'rocket', blastRadius: 88, blastColor: '255, 184, 75',
    interval: 1.08, damage: 3, speed: 425, hitRadius: 9, aftershock: 0.6
  },
  rail: {
    name: '穿云符', detail: '飞符贯穿整排敌人，越穿越强',
    behavior: 'projectile', visual: 'tracer', color: '#9af2dc', piercing: true, cutting: 0.2,
    interval: 0.62, damage: 2, speed: 840, hitRadius: 6
  },
  prism: {
    name: '霜焰棱镜', detail: '交替射出冰晶与焰弹，分别减速和爆炸',
    behavior: 'projectile', visual: 'crystal', color: '#98e6ff', interval: 0.64,
    damage: 1.5, speed: 475, hitRadius: 7, blastRadius: 34, slowDuration: 2, blastColor: '125, 216, 255',
    alternate: { color: '#ff9166', slowDuration: 0, blastRadius: 80, blastColor: '255, 140, 75' }
  },
  axe: {
    name: '裂地战斧', detail: '近身自动挥斧，横扫前方大扇区',
    behavior: 'cleave', interval: 0.64, damage: 4, radius: 142, arc: Math.PI * 1.2
  },
  dice: {
    name: '命运骰子', detail: '每轮掷出 1–6 点，点数越大伤害越高，六点爆炸',
    behavior: 'projectile', visual: 'dice', interval: 0.56, damage: 1, speed: 490, hitRadius: 8,
    sides: 6, jackpot: { blastRadius: 105, blastColor: '255, 225, 98' }
  }
};

