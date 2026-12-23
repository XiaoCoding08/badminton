# 天才机械师

角色打法、被动重炮和高光追击见[机械师角色档案](../DESIGN.md)。

当前游戏采用 [V3 角色设定集](v3/天才机械师-角色设定集-v3.pdf) 的背包式双臂与腿部支架。整体比例以 [全装三视图](v3/01-全装三视图.png) 为准。核对游戏轮廓时可对照 [战斗三视图](v3/pixel/机械师-战斗三视图-握肩带.png) 和 [游戏实帧](v3/pixel/机械师-游戏实帧.png)。

- [背包与机械臂](v3/05-背包与机械臂.png) 展示背包横轴两端的机械肩和底部双喷口。女孩双手握住肩带，右机械掌击球。
- [下肢外骨骼](v3/07-下肢外骨骼.png) 展示腿侧支杆、膝踝转轴、橙色护胫和动力靴。
- [绘图记录](v3/绘图提示词.md) 保留入选稿的制作提示词。

## 游戏动作

V1 战斗稿是骨骼切片的固定坐标源，请保留原始尺寸与位置。游戏在切片上绘制腿部支架。机械臂跟随背包转动。相对原背包版，上臂、肘部、前臂和机械掌加宽 5%，肩轴、臂长、手指长度和掌心坐标不变。宽度参数位于 [rig.cjs](../../../motion/engineer/rig.cjs) 的 `breadthScale`。

从仓库根目录运行 `node motion/engineer/game.cjs` 后执行 `npm run sprites -- engineer`。设定集中的动作来自这些图集，使用 macOS 字体和 ReportLab，可用 `python3 characters/engineer/design/v3/book.py` 重新排版。

## 历史方案

[轻型折叠背包](concepts/轻型背包-收拢与展开.png) 留作造型对照。V2 重装外骨骼全套 11 个文件保存在 Git 历史中。在含该提交的仓库根目录运行以下命令，可将原版 PDF、源图和排版脚本导出到本地归档，当前设定保持不变。

```sh
mkdir -p archive/engineer-v2
git archive fd5e90ffb2532323d7db5de854ddaaff92553169 characters/engineer/design/v2 | tar -xf - -C archive/engineer-v2
```
