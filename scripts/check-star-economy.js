import { createRound } from '../src/combat/combat.js';
import { difficulties } from '../src/core/balance.js';
import { expectedCores, coreRefreshCost } from '../src/shops/starEconomy.js';

// 收支情景表，不代替实际关卡通关数据。每层10只精英、3次刷新，危险按0/10/20/30/40/50取样。
for(const difficulty of [difficulties.normal,difficulties.hard,difficulties.nightmare]){
  const s=createRound({},'scout',difficulty);
  let income=0,expense=0;
  const rows=[];
  for(let floor=1;floor<=6;floor++){
    s.floor=floor;s.danger=(floor-1)*10;
    const expected=10*.3*expectedCores(s,'elite')+expectedCores(s,'boss');
    const refresh=[0,1,2].reduce((sum,n)=>sum+coreRefreshCost(s,n),0);
    income+=expected;expense+=refresh;
    rows.push({floor,danger:s.danger,expectedIncome:Number(expected.toFixed(2)),refreshExpense:refresh,expectedRemainder:Number((expected-refresh).toFixed(2))});
  }
  console.log(JSON.stringify({difficulty:difficulty.name,rows,totalIncome:Number(income.toFixed(2)),totalRefreshExpense:expense,expectedRemainder:Number((income-expense).toFixed(2))},null,2));
}
