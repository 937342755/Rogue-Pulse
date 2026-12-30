import { createRound, update } from '../src/combat/combat.js';
import { enterFloor } from '../src/world/expedition.js';
import { changeRelic, convertGold } from '../src/shops/economy.js';
import { advanceLevels, experienceNeeded } from '../src/progression/progression.js';
import { cast } from '../src/combat/skills.js';

// 固定种子、移动路线和逐层装备，用真实战斗逻辑采样经验吞吐。
// 测试角色免伤以排除死亡中断，因此结果不能作为真人通关速度。
let seed = 20261228;
Math.random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 2**32);
const state=createRound({});
const rows=[];
const dt=1/30;
for(let floor=1;floor<=6;floor++){
  state.floor=floor;
  enterFloor(state);
  changeRelic(state,'powerCell',2);
  changeRelic(state,'gear',2);
  changeRelic(state,'grenade');
  const gold=state.gold, kills=state.kills;
  let earned=0;
  const windows=[];
  let previous=0;
  for(let frame=0;frame<240/dt;frame++){
    state.player.invulnerable=1;
    const direction=['KeyD','KeyS','KeyA','KeyW'][Math.floor(frame*dt/8)%4];
    if(!state.cooldowns.e)cast(state,'e');
    if(!state.cooldowns.r)cast(state,'r');
    const xp=state.xp;
    update(state,{},new Set([direction]),dt);
    earned+=state.xp-xp;
    let offer;
    while((offer=advanceLevels(state)))offer.choices[0].apply();
    if((frame+1)%(60/dt)===0){windows.push(Number((earned-previous).toFixed(2)));previous=earned;}
  }
  const remainder=state.gold;
  // 给出金币全留到出口的最大换经验值，不把它误当作必然收入。
  const conversion=convertGold(state);
  rows.push({floor,kills:state.kills-kills,level:state.level,battleXP:earned,minuteXP:windows,gold:state.gold-gold+remainder,maxExitXP:conversion});
}
console.log(JSON.stringify({
  note:'固定路线免伤模拟，每层240秒，每层增加2动力电芯、2齿轮、1榴弹；不购物、不开箱、不打Boss；出口金币全换经验是上界。',
  curve:[17,18,19,20,25,30].map(level=>({level,xp:experienceNeeded(level)})),
  rows
},null,2));
