# 第二至六层首领动作

以 art/bosses/source.png 为形象参考，通过 Codex image_gen 生成两组动作原画。host1.txt、host2.txt 记录提示词。未调用视频模型。ASF generate2dsprite 的 master_still 按格处理绿幕，按主体范围居中注册，熔炉巨像以脚底为准。video2dsprite 的 finish_frames 使用各角色共享调色板输出 88×88 透明帧。中间标准化有放大提示，最终游戏尺寸已检查。

src/bossMotion.js 读取原有预警与弱点时间。跳砸收招通过 WeakMap 记录瞬时事件，不进存档。src/fogArt.js 仅加载当前楼层的四个动作，整组就绪后播放。移除某层 actionFrames 映射前需保留空数组或同步调整加载分支。单帧加载失败时保留旧姿势。

preview.html 是 Chrome 运行每层 36 秒战斗逻辑、在第 15 秒及第 25 秒调低生命值切换阶段后采集的动作序列，省略弹幕与位置移动。测试见 test/fog.test.js。未进行真人完整通关。
