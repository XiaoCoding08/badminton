# 角色动作制作

[动作规范](../docs/design/animation.md) · [发力分析](羽毛球动作发力分析.html) · [成品图集与导出](../characters/README.md) · [角色档案](../GDD.md#角色档案)

## 从哪个文件开始

| 角色 | 制作入口 | 逐帧查看 |
| --- | --- | --- |
| 天才机械师 | [骨骼与掌心导出](engineer/game.cjs) · [切片源图](../characters/engineer/design/v1/pixel/机械师-战斗三视图-握肩带.png) | [跳杀](engineer/逐帧对照.html) · [正手](engineer/ground/逐帧对照.html) · [挑球](engineer/lift/逐帧对照.html) · [跑步](engineer/run/逐帧对照.html) |
| 奶蛙 | [像素母稿](../characters/naiwa/design/v1/pixel/README.md) · [共用姿势曲线](naiwa/pose.cjs) | [跳杀](naiwa/smash/逐帧对照.html) · [正手、挑球和跑步](naiwa/court/逐帧对照.html) · [捧腹大笑试打](naiwa/laugh/捧腹大笑.html) |
| 雷霆帝君 | [部件合成与选帧](../characters/storm/drafts.ts) · [时序](../characters/storm/animation.ts) | 构建后打开 `dist/雷霆帝君-动作样板.html` |
| 幻牌魔术师 | [共用骨架](magician/skeleton.cjs) · [三视图切片](magician/rig.cjs) · [实战选帧](../characters/magician/drafts.ts) | [跑步](magician/run/逐帧对照.html) · [跳杀](magician/smash/逐帧对照.html) · [正手](magician/ground/逐帧对照.html) · [原地挑球](magician/lift/逐帧对照.html) · 现行版见 `dist/幻牌魔术师-动作样板.html` |

只有需要独立动作工程的角色才建 `motion/<id>/`。保留可以逐帧检查的正式对照页、母稿、时序和图集。临时媒体使用 [preview.cjs](preview.cjs) 输出到 `previews/characters/<id>/<动作>/`。

## 如何复现

从仓库根目录运行。项目依赖按 [README](../README.md#本地启动) 安装。视频预览需要带 libx264 的 FFmpeg。机械师骨骼工具额外需要 Node 能加载 `@napi-rs/canvas`，本次验证使用 0.1.100。运行游戏不需要这些制作工具。导出会写回对应文件，先保留手工修改。

**机械师**　当前造型见 [V3 设定](../characters/engineer/design/README.md)。起跳预览的 [36 帧参考时间](engineer/reference/quick/选帧.json)、[快收图集](engineer/reference/quick/透明图集.png)和[第一版对照](engineer/reference/rig-v1.png)已独立保存。选帧记录里的视频名只标注来源。交付游戏时使用 `game.cjs` 和 `npm run sprites -- engineer`。如修改了挑球时序，先重建挑球时间表。

```sh
node motion/engineer/bake.cjs
node motion/engineer/export.cjs
node motion/engineer/ground/bake.cjs
node motion/engineer/lift/bake.cjs
node motion/engineer/run/bake.cjs
node motion/engineer/game.cjs
npm run sprites -- engineer
```

**奶蛙**　[对照基准](naiwa/reference/)包含旧版跳杀图集和时序，供校验换腿、触点和前后差异。先生成动作和独立试打，最后一行同步游戏图集。只有修改侧视原稿后才需要执行第一行。

```sh
node characters/naiwa/design/v1/pixel/侧视母稿/export.cjs
node motion/naiwa/smash/export.cjs
node motion/naiwa/court/export.cjs
node motion/naiwa/laugh/build.cjs
node --experimental-strip-types motion/naiwa/laugh/check.mjs
npm run sprites -- naiwa
```

**幻牌魔术师**　在可加载 `@napi-rs/canvas` 且有 FFmpeg 的环境中运行下列命令。四个动作共用三视图和骨长，各自导出透明图集、关节坐标、逐帧页与预览视频。跑步按位移循环，导出时连续检查两轮支撑脚和循环接缝。三个击球动作共用预备姿势，检查触点、挥拍方向、脚步和裁边。挑球和正手均固定左脚和右脚前掌，挑球提跟幅度更小。独立导出不覆盖游戏资源。

```sh
node motion/magician/run/export.cjs
node motion/magician/smash/export.cjs
node motion/magician/ground/export.cjs
node motion/magician/lift/export.cjs
```

要更新游戏版，按[魔术师骨骼图集](../characters/README.md#魔术师骨骼图集)运行 [game.cjs](magician/game.cjs) 和 `npm run sprites -- magician`。游戏导出直接读取骨架、动作曲线和三视图，不依赖预览视频。

## 哪些需要保留

- 正式动作必须能从仓库的源文件重建。替换版本先提取仍在使用的曲线、时序、切片、对照图，再用不含本地目录的副本检查导出、触点和成品差异。
- `npm run sprites` 输出的尺寸对照图在 `previews/characters/`。特效试稿放 `previews/effects/`，整局录屏放 `previews/gameplay/`。构建自带的离线样板仍由 `npm run build` 生成到 `dist/`。
- 视频实验按平台存入 `experiments/seedance/` 或 `experiments/wavespeed/`，造型试稿放 `experiments/art/`，旧动作试验放 `experiments/prototypes/`。保留付费原片、提示词和参数，检查完输入依赖后再清理多余预览。
