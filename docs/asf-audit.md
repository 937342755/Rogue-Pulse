# Rogue Pulse × ASF 第一阶段审计

审计日期为 2026-12-29。本报告来自项目代码和资源的只读检查。未安装 ASF，未调用生图或视频生成，未修改游戏代码和正式素材。第二阶段之后的内容均为待确认方案。

## 当前结构和绘制流程

项目使用原生 ES 模块、Canvas 2D、HTML 和 CSS。src/data 保存玩法及像素部件配置，src/main.js 驱动页面和主循环，src/combat/combat.js 更新游戏逻辑。src/render/render.js 为战斗绘制入口，src/world/field.js 绘制地图、设施、拾取物和危险提示。src/ui/home/title.js 绘制首页，src/ui/ui.js、bagProfile.js、catalogView.js 和 growth.js 管理 DOM 界面。

主循环通过 requestAnimationFrame 调度。逻辑帧将最多 0.1 秒拆成不超过 1/60 秒的小步。暂停、背包和手机竖屏时停止战斗逻辑更新，但绘制循环仍运行。首页传入真实时间。战斗动画必须使用战斗时间，避免暂停期间继续播放。

战斗逻辑视口为 960×540，世界为 5760×3240。绘制时把画布平移到玩家中心，实体和碰撞保持世界坐标。CSS 管理居中 16∶9 外框，手机竖屏有旋转提示。后续生成素材的像素尺寸不可作为逻辑尺寸。

src/render/render.js 先绘制地形与物品，再绘制帽子、敌人、投射物及后续角色和效果层。替换时逐个替换现有绘制调用，保留当前前后遮挡关系，另行验证角色、枪口与特效的层次。

## 素材现状

### 已有图片

assets/items 包含 69 张 PNG，全部为 40×40、RGBA。对应 55 件遗物配置、10 项补给设施和 4 档普通碎片。包括已停用道具图标，不能删除。逐件名称、效果和文件名见 [完整道具表](items.md)，精确文件清单见 [资源基线](asf-asset-inventory.md)。

docs 下已有图标总览、掉落、获得反馈、交易和第四阶段截图。它们用于文档展示，不属于运行时素材。dist/layout-check 为忽略跟踪的浏览器验证产物，不应纳入正式素材清单。现有代码、CSS 和程序化图形同样属于需要保留的美术来源。

### 代码像素素材与动画

| 对象 | 资源和绘制入口 | 当前方式 |
|---|---|---|
| 射手 | src/characters/scout/parts.js、src/characters/scout/scout.js | 8 个字符像素部件，组合绘制，通常放大 2 倍 |
| 召唤师旧形象 | src/characters/meiyan/parts.js、src/characters/meiyan/meiyan.js | 8 个字符像素部件，包含符纸与玉器 |
| 像素绘制工具 | src/render/pixels.js | 初始化时合并同色像素段，帧循环绘制矩形 |
| 首页人物 | src/ui/home/title.js | 复用 drawScout |
| 背包人物 | src/ui/bagProfile.js | 复用角色绘制 |
| 普通近战怪 | src/render/render.js | 16×16 矩形，强化怪带额外色条 |
| 远程怪 | src/render/render.js | 三角形，攻击前另绘预警 |
| 精英 | src/render/render.js | 多层圆形，增强精英有颜色区分 |
| 六层 Boss | src/render/render.js、src/enemies/bosses/boss.js | 圆形主体，阶段节点、血条和技能危险区 |
| 子弹、火箭、骰子等 | src/render/render.js、src/combat/weaponTypes.js | 线段、圆形、矩形及部分像素符纸 |
| 地面、城市、落日 | src/world/field.js、src/ui/home/title.js | 网格、程序化脉冲、分层城市剪影 |
| 障碍物 | src/world/field.js、src/world/terrain.js | 圆形外观与独立碰撞逻辑 |
| 陷阱和危险区 | src/world/field.js、src/enemies/bosses/boss.js、src/enemies/threats.js | 前摇、范围与伤害状态由逻辑维护 |
| 技能、路线、成长图标 | src/ui/skillIcons.js、routeIcons.js、growthIcons.js | 程序化小图形，属于另一套资源来源 |
| 菜单、面板和按钮 | style.css、各 UI 模块 | CSS 边框、配色、文字与少量 Canvas 装饰 |

射手部件尺寸依次为 head 17×17、hair 9×9、pack 8×8、jacket 9×8、shoe 5×4、rifle 19×9、flare 7×5、bunny 6×6。召唤师部件为 hair 10×18、head 17×17、mantle 15×8、leg 5×5、hand 5×4、tail 15×6、seal 5×10、jade 5×8。

射手动画读取 time、stride、moving、facing、angle、shot、rollAt、storm。移动使用 8 段步态，身体上下浮动，左右镜像，枪械绕手部独立旋转，受击变白，开火有短促后坐和枪口火光。翻滚根据既有 0.22 秒状态绘制旋转。召唤师有独立施法时长与举手动作。当前没有统一的帧图动画状态机。

敌人读取 windup、hitIn、burning、frozen、critical、phase、age、hazards 等状态。ASF 动画只能表现这些状态，不能决定攻击事件、碰撞和伤害时机。

## 资源引用和离线构建

src/items/itemIcons.js 按稳定道具 ID 注册路径，网页使用相对路径，Image 缓存用于 Canvas。DOM 使用克隆节点。缺失 ID 会报错，图片失败会输出错误，Canvas 未加载时保留几何标记。现有机制不等于统一的异步资源就绪管理，DOM 回退仍需补齐。

scripts/build.js 用 esbuild 打包 src/main.js，读取所有 itemIconIds 对应 PNG，转换为 data URL 并通过 __ITEM_PNG__ 内嵌。CSS 也内嵌，产物为 dist/Rogue-Pulse.html。新增角色图集必须同时进入这一构建链，否则网页可用但 file 协议离线版会缺图。

package.json 当前提供 npm start、npm test、npm run build。测试共有九组脚本，最近执行记录为 121 项通过。测试覆盖成长、交易、拾取、道具图标映射、战斗与存档。此次审计未重新运行测试，也未完成真人六层通关。现有测试无法自动判断脚底漂移和角色身份一致性。

## 分批替换与映射建议

以下为未来稳定 ID 的提案，尚未创建资源。

| 批次 | 旧入口 | 新稳定 ID 示例 | 回退 |
|---|---|---|---|
| P1 | drawScout 身体、枪械、帽子 | player.scout.body、weapon.scout.rifle、player.scout.hat | 原 drawScout 与 drawScoutHat |
| P2 | grunt、ranged、elite、boss 几何绘制 | enemy.grunt、enemy.ranged、enemy.elite、boss.floor1 至 floor6 | 原几何绘制 |
| P3 | bullets、rings、waves、echoes | projectile.rifle、fx.muzzle、fx.impact、fx.roll | 原特效绘制 |
| P4 | assets/items/道具ID.png | item.道具ID、supply.设施ID | 原 PNG |
| P5 | drawTerrain、drawDanger、Boss 危险区 | terrain.floor1 至 floor6、obstacle.cover、fx.trapWarning | 原程序化场景 |
| UI | 成长、技能、路线图标和面板 | ui.skill.attack、ui.route.pressure 等 | 原程序化图标和 CSS |

P1 优先拆分身体和武器，使用固定脚底锚点。整张带枪角色动画难以适配当前任意角度瞄准。其他未开放角色留在现有资源路径，待角色批次再替换。UI 纹理可以在后续独立批次接入，文字、按钮功能和响应式布局继续由现有 DOM 控制。

每个批次使用独立资源版本和独立验收记录。用户确认后才提交 Git，安装或生成不代表批准提交。回滚通过版本选择回到旧绘制函数，保留所有旧文件。

## ASF Skills 接入方案

本会话已列出的 Skills 中没有 generate2dsprite、video2dsprite、generate2dmap 或 generate2dmedia。工具目录存在 image_gen__imagegen，可用于未来生图。目录中的 video_understanding 属于视频理解，不能视为视频生成能力。这次只检查了工具元数据，没有实际调用生成能力。

ASF 的官方仓库、许可证、版本、依赖、可选后端、输出结构和收费方式尚未核实。不能承诺四个 Skill 安装后即可运行。第二阶段先核验用户指定或官方来源及安装脚本，再选择 Codex 可用后端。不自动填写密钥、不安装付费 API 后端。

| Skill | 预期使用 | 第二阶段必须核实 |
|---|---|---|
| generate2dsprite | 角色、敌人、道具与动画帧 | 生图后端、透明输出、图集元数据和身份一致性 |
| video2dsprite | 动作参考转精灵帧 | 视频输入或生成依赖、可用视频路线、分帧和去背景质量 |
| generate2dmap | 地面、环境模块 | 输出是视觉图层还是关卡结构，是否支持循环拼接 |
| generate2dmedia | UI、投射物、战斗效果 | 真实 Skill 能力及图像格式，不推测名字代表的功能 |

地图生成只供视觉图层使用。现有 populateMap、createTerrain、blocked、resolveCover 和陷阱范围继续决定关卡与碰撞。若视频生成不可用，优先静态图集和手工校正帧，需在正式生成前确认具体路线。

生成记录建议包含批次、稳定 ID、来源链接、工具版本、提示词、角色参考、生成日期、耗时、调用次数、后处理、许可、输出摘要、验收和回滚版本。没有价格信息时记录未知，默认不执行新增收费接口。正式生产前确认每批调用次数和预算上限。

## 视觉规范和资源模块的实施路线

先用少量样张比较，建议一张射手、一张普通怪和一块地面。样张确认后再固化调色板、角色比例、视角、帧数与图标规范。现有深蓝紫、青色、粉红视觉方向作为基线，角色可以侧向表现，地图保留当前俯视关系，统一落脚点与阴影表达。

未来 AssetManifest 记录稳定 ID、版本、图片路径、帧矩形、帧时长、循环、锚点、偏移、逻辑显示尺寸及旧入口。AssetResolver 决定版本并适配网页和离线内嵌路径。AssetManager 缓存异步加载结果和失败状态。AnimationPlayer 只推进视觉帧。SpriteRenderer 管理镜像、采样、锚点及 drawImage。模块位置优先考虑 src/assets/，不搬迁战斗代码。

ASF 输出先由开发期适配脚本转换为上述清单。运行时不导入 ASF，也不依赖其目录。未来清单字段必须在核实 ASF 输出后定稿。

## 风险和验收

| 风险 | 处理与验证 |
|---|---|
| 画面变大导致玩家误判碰撞 | 锚点与显示尺寸独立于 r，叠加碰撞轮廓检查 |
| 帧间脚底漂移、闪烁和角色变形 | 逐帧对齐脚底，检查轮廓、脸、帽子和武器 |
| 射击方向与身体动作冲突 | 身体和武器分层，验证反向移动和全角度瞄准 |
| 施法动画拖慢实际攻击 | 事件时机继续取原逻辑，只驱动表现 |
| 暂停或背包期间动画继续 | 战斗动画取战斗时间，首页单独管理 |
| 精英、Boss 和陷阱预警被素材遮挡 | 保留范围预警层并测试高弹幕可读性 |
| 新护盾、受击闪白、冻结效果丢失 | 制定可缓存的闪白和状态覆盖策略，避免每帧重建图像 |
| 地面巨图造成加载和内存压力 | 优先小块拼接和可见区域绘制，测量解码内存与帧时间 |
| 图集裁切越界、alpha 残留 | 检查每帧矩形、透明边距和邻格串色 |
| 像素边缘因缩放模糊 | 等比缩放、明确 imageSmoothingEnabled 和整数锚点 |
| 子目录和离线版丢资源 | 同批测试相对路径、内嵌资源与 file 协议 |
| 回滚破坏存档 | 清单版本保持在表现层，战局不保存 Image 和播放器实例 |
| PNG 测试限制 40×40 | 旧图标继续满足原测试，角色图集新增独立验证 |
| 缺少生成能力或预算不明 | 第二阶段能力检查后再确定路线与预算 |

每批执行受影响自动化测试，验证网页与离线版、桌面与横屏手机尺寸。人工验收移动、瞄准射击、碰撞、怪物攻击、受伤闪白、翻滚、弹道、拾取、六层推进、Boss、暂停、背包、图鉴，以及生成素材逐帧质量。需覆盖首帧未加载、故意缺图和独立回滚。

## 当前结论

现有架构可承接逐批视觉升级。优先解决角色分层锚点、战斗动画时钟和离线资源内嵌，再从射手开始。下一步等待用户确认进入第二阶段，再研究并安装 ASF。此次仅交付审计报告和资源基线。
