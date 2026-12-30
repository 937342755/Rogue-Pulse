# 噬金箱与商店美术交接

原图 source.png、merchant.png 由 Codex image_gen 生成（art_source = host_image），经 ASF extract_prop_pack.py 品红抠图，处理记录在 frames/prop-pack.json 和 shop/prop-pack.json。运行时只引用 assets/enemies/mimic0–5.png 和 assets/title/merchant.png，构建时内嵌。
六帧依次为待机、左步、右步、蓄力、张嘴冲锋、咬合硬直。src/fogArt.js 依据实际 action 与 recovery 切换，src/encounters.js 处理减速扇射。src/expedition.js 控制每层陷阱数、四怪出场间隔、生命倍率和独立传说判定。
src/exploration.js 以 60 世界单位网格记录已见区域，按层保存。首领死亡只揭示箱店标记，探索记录不变。旧档从当前位置建图。
截图使用 Chrome 测试场景。ambush.png 为模拟首领死亡后触发陷阱的画面。gold.png、core.png、small.png 使用测试余额。
