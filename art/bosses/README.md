# 首领美术交接

使用 Codex 原生 image_gen 和 ASF generate2dsprite，两次生成，提示词见 host.txt、keyframes.txt。source.png 为后五层首领和零域弱点形态。熔炉巨像的烟雾靠近上边缘，已检查缩小效果。keeper.png 以 art/fog/boss/master_rgba.png 为身份参考。

守门者九格按行编号 0 至 8。poses 仅用于切格，绿色背景由 master_still 处理。按原比例和脚底锚点注册后用 finish_frames pixel 统一调色，使用 aligned/frames 的 96 像素画布版本，忽略初试 motion 输出。

src/keeperMotion.js 从首领年龄、预警和瞬发事件选帧。冲锋和重击优先于齐射，动作重叠时仍按原逻辑发射子弹。瞬时反馈由 WeakMap 保存，不持久化。缺帧退回原始守门者。其余首领使用 80 像素画布，零域主宰读取原弱点时钟。src/fogArt.js 维护战斗和图鉴共用的资源清单。

preview.png、keeper-preview.png 为 Chrome 画布对照图。运行 npm test 与 npm run build 回归及打包。
