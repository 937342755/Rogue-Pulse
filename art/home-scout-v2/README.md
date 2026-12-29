# 首页射手形象测试

用户已确认候选母图。正式首页现已接入此形象，战斗角色和旧素材保留。

## 文件

- spec.json 为角色外观、方向、构图和背景色要求。
- prompt/prompt.txt 为 generate2dsprite 的 master_still.py 输出提示词。
- source.png 为当前会话 image_gen__imagegen 生成的原图。
- padded/padded_rgba.png 为 ASF pad 输出的透明候选，1024×1024。
- padded/pad.json 保存去底、尺寸和构图记录。
- home-preview-970.png 与 home-preview-568.png 为独立浏览器临时替换首页绘制后的预览。
- home-before-970.png 与 home-before-568.png 为对照截图。
- doctor.json 保存本次能力检查，沿用独立 Python 与 ASF 安装。
- approved/master.json 为用户确认后生成的母图记录，route 为 host-image_gen。
- finished/finish.json 为正式像素整理记录，frames/idle-000.png 为输出。
- assets/title/home-scout-v2.png 为运行时副本，160×160，脚底锚点为 80、148。

## 来源和预算

生成路线为 host_image，工具为 image_gen__imagegen。用户授权本次首页形象试做，共执行一次图片生成。没有调用收费 API。底层模型和价格未由工具返回，均记录为未知。

ASF 源提交为 76e432ef1901038731ef4404508fe63ab9468342。源图原始路径为 C:/Users/y/.codex/generated_images/01a2963b-80a5-7ab2-9178-3f646cdc04c2/exec-5622c119-245e-4c20-8b7d-2e9440aa9d7b.png，已复制到本目录。

## 当前质量与限制

pad 输出 warnings 为空，opaque_key_px 为 0，outer_ring_spill_fraction 为 0，enclosed_key_pockets 为 0。去底中间图的 semitransparent_fraction 为 0.02712531760963594。此中间图尚未经过正式像素网格整理和二值透明处理，不能将其称为最终像素精灵。

Doctor 的 python.path 警告为 PATH 中存在 WindowsApps 的 python.exe 别名，本次使用虚拟环境绝对路径。可选 FFmpeg、resvg-py 和视频生成路线仍缺失，不影响本次图片生成与去底。本轮没有制作动画。

初期预览采用临时浏览器响应替换。确认后使用 ASF approve 登记母图，finish_frames.py pixel 按 132 像素身高、160×160 固定画布处理。输出使用 39 色、二值透明、无抖动，没有新增生成调用。本轮累计仍为一次图片生成。

finish 的自动检查无警告，未放大、身高、透明和调色板检查通过。单帧素材没有相邻帧，因此 flicker 项为 skipped，工具总状态保留 needs-visual-review。已人工检查原图、输出对照和实际首页截图。角色只保留原有一像素上下浮动，不是新制作的分帧动作动画。

## 接入和回滚

src/data/titleArt.js 记录资源版本、尺寸、锚点和显示位置。src/titleArt.js 缓存图片，未加载或加载失败时返回旧的 drawScout 绘制。src/title.js 在原背景和菜单中使用新图。正式静态 PNG 位于 assets/title，开发服务器已加入这一受限资源目录。scripts/build.js 将图片内嵌进离线单文件。

地址后加 ?titleArt=legacy 可以只回滚首页形象，也可在 titleArt 配置中设置 enabled 为 false。原角色像素数据和绘制函数未删除。此模块仅用于首页，不改变战斗角色、背包人物、数值或存档。

141 项测试通过，离线版已更新。实际网页版、离线版、旧版切换和缺图回退在桌面与横屏触屏模拟中共八种组合通过。详见[接入交接文档](../../docs/home-art-v2.md)。
