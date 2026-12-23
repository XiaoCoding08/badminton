# 羽球对决开发指引

改玩法、角色或表现前先读 [游戏设计总纲](GDD.md)，再按下表读相关章节。跨领域改动合并阅读。查当前可玩规则看 [GAMEPLAY.md](GAMEPLAY.md)，查运行、构建、分支和部署看 [README.md](README.md)。

| 任务 | 修改前先看 |
| --- | --- |
| 新增角色、从样片接入游戏 | [开发与验收流程](docs/design/workflow.md)、[角色设计模板](docs/design/character-template.md) |
| 修改现有角色 | 对应设计页 · [帝君](characters/storm/DESIGN.md) / [魔术师](characters/magician/DESIGN.md) / [机械师](characters/engineer/DESIGN.md) / [奶蛙](characters/naiwa/DESIGN.md) |
| 海报、造型、配色、标准图 | [美术与建模](docs/design/art.md) |
| 骨骼、动作、触点、选帧或图集 | [动作规范](docs/design/animation.md)、[发力逐帧分析](motion/羽毛球动作发力分析.html)、[图集导出](characters/README.md) |
| 技能、充能、被动、平衡或资源界面 | [技能与资源](docs/design/skills.md) |
| 奥义图、释放提示、演出时机 | [高光时刻](docs/design/highlights.md) |
| 特效、遮挡、锚点、低动态显示 | [特效规范](docs/design/effects.md) |
| 顿帧、球速、残影、击球音效与镜头 | [打击感](docs/design/impact.md) |
| 比赛状态、输入、联机回滚 | [验收流程](docs/design/workflow.md)、[比赛模拟](core/match.ts)、[快照与回放](network/online.ts) |

## 工作约定

- 先确认本次范围是设计、独立预览还是实装。保留用户已确认的造型和动作。文档里标为「候选」的方案只在任务明确采用时落地。
- 修改源图、骨骼或时序后重新生成对应产物。交付前主动检查整段动作及前后衔接，特别是换脚、收拍遮挡和回稳。按[验收流程](docs/design/workflow.md)选取对应验证，说明实际检查结果和未验证项。
- 改变对局结果的状态放进可回放的模拟。特效读取结果，画面计时与随机粒子不能改变判定。
- 更新设计决定时同步对应设计页。实装改变玩家操作或规则时同步玩法指南。发现文档与代码不符，先核对测试和实际行为，保留待讨论项的状态。

## 文件放在哪里

- 根目录只放项目入口、配置和共用文档。图片、视频、对照稿、测试记录按下列用途存放。目录与复现命令见[动作制作索引](motion/README.md)。
- 每个角色在 `characters/<id>/DESIGN.md` 标明唯一现行母稿与动作来源。设定放 `design/`，制作素材放 `assets/drafts/`，游戏图集放 `assets/sprites/`，独立动作工程放 `motion/<id>/`。共用逻辑和必要参考随工程入库。
- 试验放 `experiments/<工具或方案>/`。临时比较图、录屏、试听和诊断放 `previews/characters/<id>/`、`previews/effects/` 或 `previews/gameplay/`。历史工程放 `archive/`。这些目录只在本地保存，密钥留在 `.local-only/`。
- `dist/` 与 `server/out/` 只放构建可重建的产物。构建前检查其中有无手工稿。正式工程不得读取实验、临时预览、归档或仅本地存在的原件。转正时提取必要素材和参数，更新脚本、文档和测试，在没有旧目录的环境验证导出。
- 版本确认后主动整理中间产物。清理前核对 Git 状态、引用和可恢复来源。保留未提交的源码、付费原片、唯一原画及独立仓库。只清理任务已授权且确认可丢弃的文件，避免批量清空未跟踪文件。
