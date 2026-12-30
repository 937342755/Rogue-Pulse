import { campaign } from '../core/balance.js';
import { populations, mobImage } from '../enemies/mobs.js';
import { eliteRoles } from '../enemies/rules.js';
import { eliteArt } from '../enemies/eliteArt.js';
import { bossImages, enemySource } from '../enemies/fogArt.js';
import { drawLegacyLeader } from '../render/render.js';
import { banner } from './catalogView.js';

const tactics = {
  grunt: ['近战', '持续追逐，接触时造成伤害。边移动边射击，别让它堵住退路。'],
  heavy: ['强化近战', '基础生命是普通近战的两倍。优先清掉挡在前方的重甲目标。'],
  ranged: ['远程', '保持距离射击。危险等级达到 2 后改为三发散射，横向移动躲避。'],
  ring: ['包围圈', '预警结束后，23 只同时围住当前位置。提前找到圆环缺口，从那里突围。'],
  charger: ['冲锋', '预警后沿直线突进。横向闪开，或利用障碍物阻断冲锋。'],
  bomber: ['投弹', '锁定落点后投弹。离开收缩的预警圈，避免折返。'],
  fan: ['紫晶炮猿', '双炮沿扇形齐射，强化后由三发增加至五发。拉远距离，从弹幕间隙穿过。'],
  guardian: ['晶盾巨龟', '提升光环内其他非首领敌人的护甲。先击破护卫，或将怪群引出光环。'],
  doubleCharge: ['赤刃机械狼', '连续两次冲锋，中途重新瞄准。看到粉色预警后再次变向。']
};
const eliteNames = { charger:'熔火犀牛', bomber:'迫击机械蛙' };
const bosses = [
  '直线突进、范围重击和扇射。避开冲锋路线，别在落点停留。',
  '狙击、连射与交叉射线。沿预警线的垂直方向移动。',
  '扩散波、连环爆破与旋转激光。观察旋转方向，提前绕开爆区。',
  '跳砸、熔岩池与冲撞。沿场地边缘引导熔岩落点，保留移动空间。',
  '切割线、移动墙与区域封锁。提前穿过预警区，避免被逼进死角。',
  '启动三座供能站后挑战核心。每轮三次攻击后暴露弱点 4 秒，期间受到的伤害增加 30%。'
];

export function bestiaryEntries(floor) {
  const mobs = Object.entries(populations[floor - 1]).map(([role, name]) => ({
    name, image: mobImage(floor, role), type: tactics[role][0], detail: tactics[role][1], rank:'mob'
  }));
  const elites = eliteRoles(floor).map(role => ({
    name: eliteNames[role] ?? tactics[role][0], image: eliteArt[role],
    type:'精英', detail:tactics[role][1], rank:'elite'
  }));
  elites.push({name:'噬金箱',image:'mimic4',type:'陷阱精英',rank:'elite',
    detail:'每层三只陷阱箱。开启后四只噬金箱错开冲锋，咬合时吐出减速弹。横移避开，硬直时反击。更易掉落传说遗物。'});
  return [...mobs, ...elites, { name:campaign.bosses[floor - 1], type:'首领', rank:'boss',
    detail:bosses[floor - 1], image:bossImages[floor - 1] }];
}

function node(tag, cls, text = '') {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
}

function portrait(entry, floor) {
  if (entry.image) {
    const img = node('img', 'beast-art');
    img.alt = '';
    if (entry.rank === 'boss') img.onerror = () => img.replaceWith(legacyPortrait(floor));
    img.src = enemySource(entry.image);
    return img;
  }
  return legacyPortrait(floor);
}

function legacyPortrait(floor) {
  const canvas = node('canvas', 'beast-art');
  canvas.width = canvas.height = 80;
  drawLegacyLeader(canvas.getContext('2d'), {floor}, {kind:'boss', x:40, y:40, r:30, phase:1, age:0});
  return canvas;
}

export function openBestiary(back) {
  const root = document.getElementById('catalog');
  const top = node('div', 'codex-top');
  const logo = node('div', 'codex-logo');
  logo.append(node('b', '', '失序脉冲'), node('i', '', '/'), '怪物图鉴');
  const count = node('b', '');
  top.append(banner(), logo, count);
  const nav = node('nav', 'codex-nav');
  const grid = node('div', 'beast-grid');
  const info = node('section', 'beast-info');
  info.setAttribute('aria-live', 'polite');
  const foot = node('div', 'codex-foot');
  const exit = node('button', '', 'Esc 返回首页');
  exit.onclick = back;
  foot.append(node('span', '', 'Q / E 切换楼层　　WASD 选择怪物'), exit);
  root.replaceChildren(top, nav, grid, info, foot);
  let floor, entries, index, columns;

  function select(i, focus = false) {
    index = i;
    const entry = entries[i];
    Array.from(grid.children).forEach((card, n) => {
      card.setAttribute('aria-pressed', String(n === i));
      card.tabIndex = n === i ? 0 : -1;
    });
    info.dataset.rank = entry.rank;
    info.replaceChildren(portrait(entry, floor), node('strong', '', entry.name),
      node('b', '', campaign.floors[floor - 1] + '  /  ' + entry.type), node('div', '', entry.detail));
    if (focus) grid.children[i].focus({ preventScroll:true });
  }

  function changeFloor(n) {
    floor = n;
    entries = bestiaryEntries(n);
    columns = entries.length <= 6 ? 3 : 4;
    grid.style.gridTemplateColumns = 'repeat(' + columns + ', minmax(0, 1fr))';
    count.textContent = '第 ' + n + ' 层 · ' + campaign.floors[n - 1] + '　' + entries.length + ' 种';
    Array.from(nav.children).forEach((btn, i) => btn.setAttribute('aria-pressed', String(i + 1 === n)));
    grid.replaceChildren(...entries.map((entry, i) => {
      const card = node('button', 'beast-card');
      card.dataset.rank = entry.rank;
      card.append(node('small', '', entry.type), portrait(entry, n), node('span', '', entry.name));
      card.onclick = () => select(i);
      return card;
    }));
    select(0);
  }
  campaign.floors.forEach((name, i) => {
    const btn = node('button', 'codex-link', '0' + (i + 1) + '　' + name);
    btn.onclick = () => changeFloor(i + 1);
    nav.append(btn);
  });
  changeFloor(1);
  root.tabIndex = -1;
  root.focus({ preventScroll:true });
  return event => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.code;
    const step = { KeyA:-1, ArrowLeft:-1, KeyD:1, ArrowRight:1,
      KeyW:-columns, ArrowUp:-columns, KeyS:columns, ArrowDown:columns }[key];
    if (step) {
      const next = index + step;
      if (next >= 0 && next < entries.length) select(next, true);
    } else if (key === 'KeyQ' || key === 'KeyE') {
      const length = campaign.floors.length;
      changeFloor((floor - 1 + length + (key === 'KeyQ' ? -1 : 1)) % length + 1);
      root.focus({ preventScroll:true });
    } else return;
    event.preventDefault();
  };
}
