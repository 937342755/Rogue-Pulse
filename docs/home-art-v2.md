# 首页射手形象接入

用户确认首页测试母图后，使用 generate2dsprite 的 master_still.py approve 登记，使用 ASF finish_frames.py pixel 整理为正式资源。生成路线为 host_image，累计一次图片生成，本次接入没有新增生图、视频或收费 API 请求。

## 资源与显示

运行时资源为 assets/title/home-scout-v2.png，160×160、39 色、二值透明，主体目标高度 132。固定脚底锚点为 80、148，首页逻辑画布中的位置为 245、146。使用整数像素的一像素上下浮动，尊重减少动态效果设置。没有制作分帧动作动画。

src/ui/home/config.js 保存版本、位置和路径，src/ui/home/titleArt.js 负责缓存和加载失败回退，src/ui/home/title.js 在原场景中调用。战斗角色、背包人物和原像素部件保留。图片首次加载完成前显示原角色，失败时警告一次并继续使用原角色。

scripts/serve.js 仅增加 assets/title 下 PNG 的受限访问。scripts/build.js 读取相同资源并内嵌 data URL，因此离线版不需要额外图片文件。ASF 目录和 Python 不是游戏运行时依赖。

## 回滚

网页或离线版地址后加 ?titleArt=legacy，只切回原首页形象。也可将 src/ui/home/config.js 的 enabled 设为 false 后重新构建。原素材未删除。

## 来源、质量和验证

[完整生成记录](../art/home-scout-v2/README.md)保存母图、提示词、去底、构图、正式像素输出和预览。正式资源 SHA-256 为 2394f9cfc8142de4862e10f9b8d73dc38813c2aec083818b76bf8255d4ec671a，与 ASF 输出一致。

ASF 的 finish 自动检查无警告，透明、调色板、身高和未放大检查通过。单帧 flicker 检查为 skipped，整体工具状态为 needs-visual-review。已查看输出对照和真实网页、离线截图完成静态目视检查，不能据此声称完成多帧动画质量验收。

141 项原有测试通过，离线版构建成功。Chrome 在 970×661 与 568×320 横屏触屏模拟下，各验证网页版、file 协议离线版、旧版开关、故意缺图回退共八种组合。每种均验证图鉴、成长、新游戏、暂停、回首页和继续游戏，无页面异常。缺图测试只出现预期回退提示。未在实体手机上测试。

[实际首页](../art/home-scout-v2/home-final-970-web.png) · [横屏](../art/home-scout-v2/home-final-568-web.png)
