import { itemRarities, relics } from '../items/definitions.js';
import { iconElement } from '../items/itemIcons.js';

function node(tag, text = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}

// 选中与扣费分开。不可分解、余额不足的道具也允许查看。
export function renderScrapper(root, options, ready) {
  const grid = node('div');
  grid.className = 'bag-items';
  const side = node('section');
  const head = node('strong');
  const tier = node('span');
  const effect = node('p');
  const cost = node('b');
  const confirm = node('button', '分解一件');
  const back = node('button', '离开');
  const list = options.slice(0,-1);
  let active;
  function inspect(index) {
    const option = list[index];
    const item = relics[option.icon];
    if (active !== undefined) grid.children[active].setAttribute('aria-pressed','false');
    active = index;
    grid.children[index].setAttribute('aria-pressed','true');
    side.style.setProperty('--quality',option.color);
    head.replaceChildren(iconElement(item.icon),option.label);
    tier.textContent = itemRarities[item.tier].name + ' · 单件效果';
    effect.textContent = item.detail;
    cost.textContent = option.detail;
    confirm.disabled = option.disabled;
  }
  for (const [index, option] of list.entries()) {
    const button = node('button');
    button.style.setProperty('--quality',option.color);
    const item = relics[option.icon];
    button.append(iconElement(item.icon),item.name,node('span','×'+option.amount));
    button.onfocus = () => inspect(index);
    button.onclick = () => {
      inspect(index);
      if (ready() && !confirm.disabled) confirm.focus({preventScroll:true});
    };
    grid.append(button);
  }
  confirm.onclick = () => {
    if (ready() && !confirm.disabled) list[active].select();
  };
  back.onclick = () => { if (ready()) options.at(-1).select(); };
  side.append(head,tier,effect,cost,confirm,back);
  root.append(grid,side);
  inspect(Math.max(0,list.findIndex(o => o.preferred)));
}
