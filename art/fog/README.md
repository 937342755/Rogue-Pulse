# 第一层雾林

art_source = host_image。使用 generate2dsprite 提示词和 Codex image_gen，一次生成四个静态设计，实际提示词见 host.txt。source.png 按 x=627、y=530 的空白分隔带拆分，依次为 grunt、ranged、elite、boss。ASF master_still approve 后使用 finish_frames pixel，80×80 透明画布，目标高度分别为 18、20、37、68。两个小怪在中间标准化时有放大提示，已在最终尺寸检查。preview.png 是 Chrome 中通过真实渲染器摆放的测试场景。

运行时只使用 assets/enemies 中的 PNG。src/fogArt.js 控制浮动、蓄力弧、受击和阶段反馈。让 drawFogEnemy 返回 false 即可恢复旧绘制。第一层弹道拖尾在 src/field.js 中独立控制。

信标击败后圈内倍率由 campaign.relayAfterBossRate 控制。血包由 talents.potionDrop 控制，普通怪独立判定，清场后乘原有掉落衰减。未清场时每 200 次普通怪击杀期望掉落 20 至 60 个，另有地图固定药品，需试玩评估续航。回归测试见 test/fog.test.js。
