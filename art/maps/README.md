# 失序脉冲地图美术

采用 ASF generate2dmap 的 tile_mode 和独立休息区场景。art_source 为 host_image，Codex image_gen。游戏已有霓虹像素俯视画风。

逻辑视口 960×540，世界 5760×3240，左上原点，镜头跟随玩家，40 单位一格。小怪直径约 20，掩体半径 32 至 56。战斗地面按世界坐标铺设，休息平台居中 650×380，治疗在左，出口在右，商店与回收机保留原坐标。

图层依次为底色、地面、零域道路与核心区、环境预警、脉冲、边界和掩体、交互物、角色与攻击。地图生成、出入口、六层供能站、掩体碰撞和可行走范围沿用现有游戏数据。

## 生产记录

四次原生图片生成，输入保存在 ground、cover、rest、city 同名 txt，PNG 为对应原画。未使用收费 API。doctor.json 为 ASF 环境检查。

- 地面使用 extract_terrain_tiles，2 行 3 列，224 像素方块。为保持熔井暗色基底，最低对比度从默认 0.035 调为 0.025（实测 0.0293），严格检查通过。src/mapArt.js 首次绘制时缓存错行地块，24 像素重叠区混合，显示为 3 倍像素。
- 掩体使用 extract_prop_pack。初次 props 输出有洋红边缘，改用 clean 输出，despill-radius 3、edge-clean-depth 3、alpha-floor 150、alpha-hygiene both，6 件全部通过。发布宽 96 像素，中心对齐原碰撞圆。
- rest 平台宽 836，city 远景宽 560。平台分段绘制对齐边界，远景随镜头做轻微视差。周围建筑为装饰，交互仍在原地。
- assets/maps 为 14 张运行时 PNG，顺序由 src/mapArt.js 管理。scripts/build.js 内嵌进离线包，scripts/serve.js 提供本地加载。网址附加 ?mapArt=legacy 可回退旧绘制，单张图片加载失败也有回退。

## 检查

view-1 至 view-6 为游戏画布测试场景，手动放置了敌人、弹幕和掩体用于对照。view-7 和 view-8 为休息区中央和右下角。offline、legacy、missing 分别记录离线、旧版和资源请求失败的开局。未进行完整六层真人通关。
