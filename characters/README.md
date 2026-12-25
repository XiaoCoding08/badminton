# 角色动作图

[角色档案](../GDD.md#角色档案) · [美术与建模](../docs/design/art.md) · [动作与发力](../docs/design/animation.md) · [开发与验收](../docs/design/workflow.md)

制作前先看[羽毛球动作发力分析](../motion/羽毛球动作发力分析.html)。打开本地页面可以逐帧对照跳杀、地面正手、挑球和跑步。核对支撑脚、转体、触球和随挥之后再选帧。

每位角色的 `assets/drafts/` 存放制作素材，`assets/sprites/` 存放游戏和动作样板直接读取的透明 PNG。图集从左向右、从上到下排列。一个格子是一张完整的人物图。下面的数字是有效帧数，末行留白不参与播放。

| 角色 | 草图 | 待机 | 奔跑 | 地面击球 | 跳杀 |
| --- | --- | --- | --- | --- | --- |
| 天才机械师 | [原画](engineer/assets/drafts/) | [4](engineer/assets/sprites/engineer-idle.png) | [16](engineer/assets/sprites/engineer-run.png) | [24](engineer/assets/sprites/engineer-ground.png) | [36](engineer/assets/sprites/engineer-smash.png) |
| 幻牌魔术师 | [原画](magician/assets/drafts/) | [1](magician/assets/sprites/magician-idle.png) | [16](magician/assets/sprites/magician-run.png) | [24](magician/assets/sprites/magician-ground.png) | [36](magician/assets/sprites/magician-smash.png) |
| 奶蛙 | [动作工程](../motion/naiwa/) | [正手首帧](naiwa/assets/sprites/naiwa-ground.png) | [16](naiwa/assets/sprites/naiwa-run.png) | [24](naiwa/assets/sprites/naiwa-ground.png) | [36](naiwa/assets/sprites/naiwa-smash.png) |
| 雷霆帝君 | [原画](storm/assets/drafts/) | [1](storm/assets/sprites/storm-idle.png) | [32](storm/assets/sprites/storm-run.png) | [28](storm/assets/sprites/storm-ground.png) | [47](storm/assets/sprites/storm-smash.png) |

机械师的[游戏版跳杀](engineer/smash.ts)取自[骨骼 V2](../motion/engineer/逐帧对照.html)。53 帧预览的第 30 帧对应游戏 36 格图集的第 22 格，实战按触点从第 22～25 格中选择。第 32 格开始落地，第 36 格切回预备。喷焰已经画进图集，游戏只负责场地位移和跳跃高度。

机械师的[奔跑](engineer/assets/sprites/engineer-run.png)和[低手挑球](engineer/assets/sprites/engineer-lift.png)各有 16 帧。挑球第 7 帧触球，第 12 帧转体停顿，第 13～16 帧卸力回位。实战按来球高度调整触球帧。动作样板会在单项击球前额外显示一格待机。

## 后续角色的帧数标准

- 跑步一轮 16 帧，左右脚各 8 帧。每移动 6 个场地单位切换一帧，后退按相反顺序播放。
- 平地正手击球 24 帧，包含准备、引拍、触球、随挥和回位。时间零点对齐触球。机械师第 9 帧掌击，魔术师第 8 帧击球。
- 独立低手挑球可参照机械师和奶蛙的 16 帧样板，默认第 7 帧触球。按角色臂长、步幅和实际触点校准。
- 跳杀约 36 帧，覆盖起跳到落地回位，保留瞄球、转体和换腿。已有的雷霆帝君保留原采样密度。

机械师和魔术师的平地击球按[共用时间表](common/ground.ts)播放。按比赛时间计算，触球后 0.18 秒到达随挥终点，保持到 0.36 秒，再用 0.30 秒回位。停顿由播放时间控制，图集中只存一帧定势。移动、起跳和新击球可以打断回位。

按完整动作统计有效帧，独立待机和末行空格不计入。保持原有移动速度与触球时机，刷新率较低时按实际进度取帧。用动作样板的慢放或单步查看每一帧。

## 补充动作

这些图收录特殊球路需要的姿势。实战根据触球高度、距离和球种决定起始帧，再接回相应的随挥和回位动作。

- 机械师有[低手挑球](engineer/assets/sprites/engineer-lift.png)、[伸手拦截](engineer/assets/sprites/engineer-reach.png)、[防守](engineer/assets/sprites/engineer-defence.png)。
- 魔术师有[挑球](magician/assets/sprites/magician-lift.png)、[反手](magician/assets/sprites/magician-backhand.png)、[跨步救球](magician/assets/sprites/magician-reach.png)、[防守](magician/assets/sprites/magician-defence.png)、[平抽](magician/assets/sprites/magician-drive.png)、[空中变招](magician/assets/sprites/magician-air.png)。
- 帝君有[蓄力](storm/assets/sprites/storm-load.png)、[落地](storm/assets/sprites/storm-land.png)、[发球](storm/assets/sprites/storm-serve.png)、[吊球](storm/assets/sprites/storm-drop.png)、[平抽](storm/assets/sprites/storm-drive.png)、[跳吊](storm/assets/sprites/storm-slice.png)、[前伸扣杀](storm/assets/sprites/storm-stretch.png)、[挑球](storm/assets/sprites/storm-lift.png)、[挡网](storm/assets/sprites/storm-block.png)、[身后球](storm/assets/sprites/storm-behind.png)。

## 查看和选帧

运行 `npm run build` 后打开 `dist/` 里的角色动作样板。选择一个动作，点击「选帧」，再点击缩略图加入或移除姿势。「导出帧图」按时间顺序下载选中的透明 PNG。默认不选开头用作对照的待机帧。下载单独的选帧图不会改动游戏文件。

## 更新游戏

### 跨动作尺寸检查

1. 每次生成都带上同一张待机全身图和上一段动作的末帧，保持侧视、固定镜头和相同的脚底基准。助跑接起跳时，先确定前脚落地、屈膝和蹬地这三个姿势。
2. 按原比例并排看待机、跑步、起跳、挥击和落地。先比护目镜到下巴、背包宽度和靴长，再检查脚底位置。屈膝、抬臂和马尾摆动都会改变外框高度。用同一个比例校准一段素材，在导出时连同掌心坐标一起换算。
3. `npm run sprites` 会对机械师的几个阶段做[尺寸检查](../scripts/sprite-scale.ts)。以非透明像素面积中位数的平方根估算大小。起跳与跑步相差超过 5% 时停止导出，跳杀前 6 帧也会逐帧检查。这个估算会受肢体遮挡影响。
4. 导出后逐个检查 `previews/characters/<角色 ID>-scale.png`。每个角色的对照图都按图集原尺寸绘制，标号是各自动作内的帧序。最后在「助跑跳杀」用 0.25× 复查落脚、离地和触球。

### 魔术师骨骼图集

在能加载 `@napi-rs/canvas` 的 Node.js 24+ 环境中运行 `node motion/magician/game.cjs`，再运行 `npm run sprites -- magician`。[动作表](magician/clips.ts)记录游戏格序。[制作脚本](../motion/magician/game.cjs)直接采样四个动作，生成 `magician/assets/drafts/magician-rig-*.png` 与[裁边和拍面数据](magician/rig.ts)。助跑制动、发球和救球共用同一三视图。旧 WebP 草图仅供对照。

### 机械师骨骼图集

改骨骼或动作曲线后，在能加载 `@napi-rs/canvas` 的 Node.js 24+ 环境运行 `node motion/engineer/game.cjs`。它使用标准三视图和各动作的采样函数，生成 `assets/drafts/engineer-rig-*.png` 与[格子和掌心坐标](engineer/rig.ts)。地面正手和跳杀的触球角度按游戏击球区校准，跳杀会先扣掉原图中的腾空位移。生成器还会核对预备姿势和落地复位帧。

运行 `npm run sprites -- engineer` 只导出机械师。旧视频抽帧和四格草图保留作参考。已生成的素材可直接用于构建，无需重新渲染骨骼。

### 奶蛙动作图集

执行 [奶蛙制作命令](../motion/README.md) 更新原尺寸图集后，运行 `npm run sprites -- naiwa` 同步正手、[挑球](naiwa/assets/sprites/naiwa-lift.png)、跑步和跳杀，并从姿势曲线生成 [18 格捧腹大笑](naiwa/assets/sprites/naiwa-laugh.png)。时序与图集同时更新，保留 336 像素格子和脚底对齐点。

### 导出流程

1. 把新的草图放在角色的 `assets/drafts/`，命名为「角色 ID-素材名.webp」或 PNG。此目录下的 `originals/` 只在本地保存高清原画和早期尝试，不参与打包。
2. 在 `drafts.ts` 标明选用的格子、脚底和触球位置。在 `animation.ts` 设置动作顺序和时机。机械师的平地击球分支在 [ground.ts](engineer/ground.ts)。帝君的原始部件、球拍和转体姿势在导出时合成，采样时刻见 [animation.ts](storm/animation.ts)。
3. 在项目根目录运行 `npm run sprites`。需要 Node.js 24 和 Chrome 或 Chromium。macOS 默认使用应用程序目录中的 Google Chrome，其他系统默认使用 chromium。可用 `CHROME_BIN` 指定浏览器路径。脚本会检查空帧、越界和重复选帧，再写入 PNG 及配套的 `tips.ts` 或 `anchors.ts`。
4. 运行 `npm test` 和 `npm run build` 验证并刷新离线游戏及动作样板。联机包使用 `npm run build:socket`。提交草图源文件、动作定义、成品图和对应坐标文件。日常运行和部署不需要执行导出脚本。

[共用规格](common/sheet.ts)为每格 336 × 336 像素，每行最多 6 格，脚底基准点在格内 (168, 282)。3 个像素对应一个场地单位。人物水平移动与跳跃高度由比赛控制。雷电、拖尾和技能状态单独绘制。
