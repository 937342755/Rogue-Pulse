# 失序脉冲 · 源码导航

打开 [main.js](main.js) 看页面切换、输入事件与游戏主循环。修改具体玩法时从以下目录进入，文件名省略 .js。

## 角色

- [角色总表](characters/roster.js) 管理基础属性、被动和攻击类型。characters 下的 skills 与 paths 保存共用配置。
- [射手 scout](characters/scout/) 的 shooter 处理连发、换弹、翻滚和大招，rules 保存参数，talents 定义局内天赋。scout 负责动作，parts 保存像素部件与配色。
- [梅偃 meiyan](characters/meiyan/) 的 meiyan 负责动作，parts 保存像素部件。角色预览入口为 characters/preview，本地启动后访问 /?scout 或 /?meiyan。
- 首页射手立绘独立配置在 [ui/home/config.js](ui/home/config.js)，图片位于根目录 assets/title。

## 按功能查找

| 目录 | 要改的内容 |
| --- | --- |
| [combat](combat/) | combat 战斗结算，stats 属性，effects 效果，killHealing 击杀回血，skills 技能，weapons 和 weaponTypes 武器 |
| [enemies](enemies/) | mobs 怪物配置，encounters 和 rules 遭遇规则，encounterView 绘制，eliteArt 与 fogArt 美术 |
| [enemies/bosses](enemies/bosses/) | boss 行为，bossMotion 和 keeperMotion 动画 |
| [world](world/) | expedition 关卡推进，danger 危险等级，exploration 探索，map 和 mapArt 地图，terrain 地形，zero 开头的文件负责第六层 |
| [items](items/) | definitions 道具、稀有度和经验配置，specialItems 特殊道具，loot 掉落，itemHints 短提示，itemIcons 图标，catalog 图鉴数据 |
| [shops](shops/) | goldShop 金币商店，exchange 兑换，scrapperView 分解界面，machines 交互设备，economy 和 starEconomy 经济规则 |
| [progression](progression/) | progression 升级，runTalents 天赋选择，talentView 天赋界面，growth 局外成长，growthIcons 和 routeIcons 图标 |
| [ui](ui/) | home 首页，ui 面板和 HUD，bagProfile 背包角色页，catalogView 道具图鉴，bestiary 怪物图鉴，display 屏幕适配，touch 和 aim 输入 |
| [render](render/) | render 场景绘制，pixels 像素工具，combatFx 战斗特效 |
| [core](core/) | balance 平衡参数，math 数学工具，save 长期存档，runSave 当前战局 |

## 启动与验证

根目录 index.html 内置加载画面，下载 style.css 后导入游戏或角色预览。首页立绘加载完成或回退后解除遮罩。离线版由 scripts/build.js 内嵌样式、模块与图片。

根目录执行 npm start 启动开发服务器，npm test 运行测试，npm run build 生成 dist/Rogue-Pulse.html。修改源码后重新构建，勿直接修改 dist。
