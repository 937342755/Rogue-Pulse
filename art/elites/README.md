# 精英怪素材

本批使用 generate2dsprite 和 Codex 原生 image_gen（art_source = host_image），一次生成五款静态设计。host.txt 为实际提示词，source.png 按 512 像素方格从左至右、从上至下切出前五格。每格分别通过 master_still approve 和 finish_frames pixel，目标高度 38，画布 80×80，锚点 (40,59)，最多 36 色。

ASF 中间步骤有 1.01 至 1.08 倍放大提示，紫色炮兽另有键色接近提示。已检查炮兽接触表和最终战斗尺寸。preview.png 是用游戏渲染器摆放的普通、强化两排测试场景，不代表同一层自然刷新组合。

运行时按 src/eliteArt.js 映射加载 assets/enemies/elite-*.png，各层含电站守卫共用。蓄力、冲锋等特效只读取现有动作和战斗时间。移除某个映射后重新构建即可单独回退，第一层使用旧精灵，其余层使用原几何绘制。未制作逐帧动作。
