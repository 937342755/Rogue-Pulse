# 六层怪物图鉴与小怪

使用 ASF generate2dsprite 与 Codex 原生 image_gen（art_source = host_image），两次生成静态原画。host1.txt、host2.txt 记录实际提示词。source1.png 为四列四行，第 13 格未采用。source2.png 为五列三行，末两格为空。游戏只打包 28 张成品。

按格切分后分别使用 master_still approve 绿幕抠图和 finish_frames pixel。中间标准化有放大提示，最终目标高度 36，画布 80×80，32 色以内。零域冲锋犬使用 centered 目录的重定位结果，其余使用 finished。combat-size.png 为战斗渲染器排版检查图。

src/data/mobs.js 维护每层实际出现的类型、名称与图片 ID，强化近战只在雾林、锈原出现。src/fogArt.js 共用图片缓存，加载失败时回退。src/bestiary.js 复用同一映射、精英池和首领绘制。首页进入怪物图鉴，Q/E 切层，WASD 选怪，Esc 返回。图鉴直接公开，不增加存档字段。

新增素材后运行 npm test 和 npm run build。回退单张时可用旧版 PNG 替换对应文件并重新构建。旧雾林图和几何绘制仍在。
