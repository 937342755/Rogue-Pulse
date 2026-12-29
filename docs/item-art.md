# 道具图标制作记录

图标使用内置 ImageGen 制作。最初按以下三组提示生成透明图集，再按不透明区域的连通轮廓切分，等比缩放至 40 × 40。第四阶段追加一张五列两行的透明图集，共使用 [58 张独立 PNG](../assets/items/)。可对照[图标总览](item-icons.png)和[数据清单](items.md)检查文件名。

## 第四阶段图集

按不透明轮廓截取后等比缩放，在 40 × 40 透明画布中居中。首行依次为赤红双线圈、机械心脏、三层盾、钻头与粉蓝晶体。次行依次为破碎面具、黑洞重甲、怀表、利齿发动机和紫焰圣杯。

```text
emberCoil undyingHeart crimsonWall riftDrill specialShard
brokenIdol leadStar forbiddenClock hungryEngine lastChalice
```

## 共用提示

Single square transparent production SPRITE SHEET, an exact 4 column by 4 row grid of sixteen separate colorful pixel art inventory objects for a neon cyberpunk arcade action game. Canvas square. Objects aligned precisely at 12.5%,37.5%,62.5%,87.5% on each axis. Each icon fits comfortably inside its own square tile with 15% transparent padding on all sides. Every object a compact standalone silhouette of equal scale. No extras or detached particles. Transparent empty gutters. No drawn grid, no border, no tile/card, no shadow on ground, no text, no letters, no numbers, no scenery. Hand-crafted 24x24 style with big crisp square pixel blocks, no anti-aliasing. Highly readable like rare loot in a premium pixel art roguelike. Three quarter view, thick dark navy stepped outline, indigo metal shadows, hard bright white specular pixels top-left and jewel saturated cyan, hot pink, amber, violet accents. 4 shades per material, strong value contrast. Strict count: 4 rows of 4 in this precise order, left to right:

## 图集 1

Row 1: curved black gun magazine with orange cartridges and yellow fast pull tab; long blue telescopic sight with deep cyan glass; amber lightning power cell glowing in a dark futuristic battery; olive and lime pineapple grenade with silver pull ring.

Row 2: crimson fluid siphon in a metal vial with one loop of tubing; square fuchsia microchip with tiny white crosshair; massive golden ring fusion reactor with blazing orange core; emerald green mechanical heart wrapped in silver vines.

Row 3: two interlinked turquoise chain links; purple seismic cracked stone with pink shockwave bands; two blue and pink twin stars united by one orbital ring; red wrapped surprise gift box with lit bomb fuse.

Row 4: blue flat capacitor plate with two electric prongs; tilted frosty blue coolant canister with steel cap; golden hourglass shaped catalyst engine with purple interior; violet electronic chip with cyan echo wave arcs.

按行排列的 ID

```text
quickMagazine longSight powerCell grenade
bloodCell criticalChip reactor lifeCore
linkage aftershock satellite surprise
capacitor coolant catalyst relay
```

## 图集 2

Row 1: triple orange bullets on a linked burst firing mechanism; single diagonal elongated silver and red armor piercing dart with sharp tip; triangular glass prism with purple refracted light beam; blue turbo sneaker boot with cyan jet wings.

Row 2: thick stacked teal padded armor inserts; steel blue armored chestplate with broad shoulders; red heart on fire with a golden flame; stylized fire rune on a dark red hexagon medallion.

Row 3: chunky gold cogwheel with cyan hub; round red optical gunsight with crosshairs and dark navy rim; single chunky upright brass bullet with shiny copper cap; red first aid bag with white plus symbol and handle.

Row 4: violet mechanical Y-shaped projectile splitter with three pink tips; round spiked orange explosive mine with bright core; curved gun magazine frozen in bright blue icicles; heavy rotating multibarrel gatling gun muzzle with 3 black bores and golden casing.

按行排列的 ID

```text
repeater penetrator lens boots
padding armor heart ember
gear scope ammo pack
splitter charge ice barrel
```

## 图集 3

Row 1: tall green overcharged industrial battery with electric spark; pair of overlapping holographic violet copy cubes; spiked steel turtle shell with magenta spikes; little transparent round bottle filled with bright red healing potion, cork stopper.

Row 2: pink four pointed star crystal inside a golden metal star frame; blue sci-fi loot chest with yellow latch; white medical healing station with green plus sign; blue orb with gold upward chevrons representing experience.

Row 3: violet exchange device with two opposite rotating arrows; green industrial recycling machine with metal grinder teeth and chute; violet futuristic printer with a cyan cube on output tray; golden sci fi key with teal gemstone.

Row 4: single white silvery angular broken crystal shard; paired sapphire blue pointed crystals; purple amethyst cluster of three with faceted edges; large precious golden diamond with tiny orange shards at its base.

按行排列的 ID

```text
battery copy spikes potion
cores chest heal xp
exchange scrapper printer bossKey
commonShard rareShard epicShard legendaryShard
```
