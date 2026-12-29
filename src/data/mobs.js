// 顺序同时决定各层图鉴的排列。heavy 是近战强化标记，不改变战斗类型。
export const populations = [
  { grunt:'赤牙甲虫', ranged:'金翼炮蛾', ring:'钩足蛛', heavy:'金钳锹甲' },
  { grunt:'废铁吞噬者', ranged:'黄蜂巡机', ring:'锈刺轮', heavy:'履带铁颚', charger:'铲锋战车' },
  { grunt:'珊瑚钳蟹', ranged:'潮光水母', ring:'刺壳鲀', charger:'独角剑鱼' },
  { grunt:'熔岩石灵', ranged:'炽翼蝠', ring:'焰刺鬼', charger:'黑曜獠猪', bomber:'熔炮蛙' },
  { grunt:'紫晶裂爪', ranged:'棱镜飞蛾', ring:'碎晶海星', charger:'裂隙角龙', bomber:'晶簇炮龟' },
  { grunt:'白刃螳螂', ranged:'红翼巡机', ring:'零式锯轮', charger:'穿刺猎犬', bomber:'蜂巢炮机' }
];

export function mobImage(floor, kind, reinforced = false) {
  const role = kind === 'grunt' && reinforced ? 'heavy' : kind;
  return Object.hasOwn(populations[floor - 1] ?? {}, role) ? 'm' + floor + '-' + role : null;
}
