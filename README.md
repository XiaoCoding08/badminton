# 羽球对决 · Shuttle Duel

一款用 Phaser 3 和 TypeScript 制作的横版羽毛球游戏。两位玩家通过六位房间号联机，各自始终在左半场。也可以单人挑战电脑或用发球机练习。每局先得 11 分获胜。

[游戏设计总纲与角色档案](GDD.md) · [角色开发与验收](docs/design/workflow.md) · [AI 开发指引](AGENTS.md)

![羽球对决主海报](assets/shuttle-duel.webp)

## 本地启动

建议使用 Node.js 24 和 npm。在项目根目录执行以下命令，同时安装游戏和 WebSocket 服务的依赖。

```bash
git clone https://github.com/XiaoCoding08/badminton.git
cd badminton
npm ci
npm ci --prefix server
npm run dev
```

用电脑浏览器打开终端打印的本地网址。在两个窗口各打开一次，选择「好友联机」。1P 创建房间，2P 在 3 分钟内输入房间号。双方可同时预选和锁定角色，允许选择同一角色。调试时让两个窗口都保持可见，切到后台会暂停对局。

## 操作

| 按键 | 效果 |
| --- | --- |
| A / D | 后退 / 上网，选人时切换角色 |
| W | 跳跃 |
| J | 发球、高远球、起跳后扣杀，选人时确认 |
| K | 地面或空中吊球、接杀挡网，选人时取消预选 |
| L | 帝君满天威后开启雷场 |

雷霆帝君可以在对方场内召唤落雷，幻牌魔术师在地面回球或空中吊球时自动使用普通牌制造幻影，持有王牌时地面 J 或 K 回球都会触发瞬移扣杀，天才机械师的强化扣杀会击退对手。详见[玩法与练习指南](GAMEPLAY.md)。

## 共同开发

`main` 保存稳定版本，`dev` 用于联调。开发新功能时从最新的 `dev` 切出分支，完成后发起合并到 `dev` 的 Pull Request。双方联机验证通过后，再把 `dev` 合并到 `main`。

```bash
git switch dev
git pull --ff-only
git switch -c feature/new-shot
```

| 命令 | 用途 |
| --- | --- |
| `npm test` | 测试比赛逻辑、角色动作、联机同步和房间管理 |
| `npm run build` | 类型检查，生成静态页面、单文件离线版和动作预览 |
| `npm run build:socket` | 构建联机版网页、Node.js 服务和 Ubuntu 安装包，需要 tar |
| `node server/out/server.cjs` | 构建联机版后，在本机 8787 端口运行 |

离线版 `dist/羽球对决.html` 可直接打开玩单机模式。需要两种产物时，最后运行 `npm run build:socket`，因为 Vite 会清理 `dist/`。浏览器回归测试需要 Playwright 和 Chrome。构建完成后运行 `node server/tests/artwork.cjs` 检查海报失败恢复，运行 `node server/tests/loading.cjs --offline` 检查按需加载、双端开局和离线版。只构建了联机版时省略 `--offline`。

## 资源加载

构建时自动压缩角色动作图，逐像素比对 RGBA，校验失败则停止构建。WebP 比原图小时才会使用，源 PNG 保持不变。静态网站和联机版均使用独立的带哈希文件名的图片，只有单文件版内嵌全部素材。

封面和球场就绪后开放菜单，后台准备选人海报。海报就绪后，菜单和房间大厅最多并发预取两张动作图，优先上次的阵容，仅保留压缩文件。选人时最多并发处理四张图，优先下载和解码当前预选的角色，包括电脑和好友。练习模式只预选玩家角色。浏览器报告省流量模式或 2G 时跳过预取，3G 时从选人开始预取。页面隐藏时暂停安排新的预取。

锁定后直接复用缓存和进行中的请求，只等待本局所需角色。同角色只下载一次，后台失败不弹提示，开局所需文件失败会自动重试三次，仍失败时可手动重试。默认在开赛后播放音乐，静音偏好保存在当前浏览器中。

## 联机服务

推送到 `main` 或 `dev` 会触发 [GitHub Actions](.github/workflows/deploy.yml) 测试、构建并发布对应分支的联机包。腾讯云已有的双分支服务需要[一次性切换下载模式](scripts/deploy/README.md)，切换前仍按原流程在本机构建。`main` 用于正式服 8787，`dev` 用于测试服 8788。首次安装后约每分钟检查一次，测试与构建通过后立即切换对应分支，会断开该服现有对局。启用自动部署后，不再手动执行 `sudo bash dist/shuttle.run`，避免两个服务争用同一端口。

本版使用 `shuttle-v19`。奶蛙对战时不能用技能接发球，大笑出球前停 0.25 秒，机械师完美追击立即充满能量。魔术师只持有一张牌，独立的抽牌进度上限为 34 点，满条出牌后立即补抽。帝君的落雷每层减速 15%，最多 3 层。双方须按相同规则预测和回放。快照包含奶蛙的黄青音符、免费回击机会与音浪状态、魔术师手牌、抽牌与王牌累计进度、瞬移扣杀阶段与黑金标记，机械师追击机会和免费重炮标记、雷场计时、高光机会、闪电扣杀标记、雷圈半径、落雷减速层数及剩余时间、全场顿帧剩余步数和双方缓存操作。更新后双方需刷新页面，旧版客户端不能混用。双方锁定角色后各自准备本局资源，交换同一局的 `assetsReady` 消息后才开赛。

浏览器通过同源 WebSocket 路径 `/play` 建房和交换数据。服务器负责配对和转发，1P 负责比赛模拟和判分，2P 做本地预测与状态校正。延迟读数包含到好友浏览器再返回的全程。房间只存在于内存中，断线或重启后需重新开房。

### 联机诊断

对局中按 N 或点击右下角延迟数字打开面板，顶部「复制数据」包含当前诊断。运行 `npm run build:socket` 后可用 `node server/tests/diagnostics.cjs` 做双端回归，需要 Chrome 和 Playwright。

- **线路**　每 500 毫秒发送一次应用层 ping。服务器向发起者回送独立的 `serverPong`，同时照常转发 ping。对手在自己的下一次 ping 附带最近的服务器往返耗时。两端采样时刻不同，包含浏览器调度，不宜直接相加或相减推算服务器处理时间。旧服务或对手不支持测量时，对应值显示「—」。
- **走势、抖动与 P95**　折线按最近 60 次双方往返采样自动缩放。抖动取相邻读数绝对差的平均值，P95 取第 95 百分位。比赛预测仍沿用双方往返中位数。
- **同步**　每秒统计房主实际发出或访客收到的状态快照数。房主因迟到输入回到历史状态并重新模拟时计一次回滚，同一批输入即使需要重算多步也只计一次。回滚计数随快照传给访客，独立于比赛状态。
- **上行与队列**　按实际采样时长统计本机提交给 WebSocket 的 UTF-8 消息载荷，单位为千比特每秒，不含协议头。发送队列为采样时本机浏览器的 `bufferedAmount`，可能错过短暂积压。

在 Linux 或 macOS 上可以用独立目录测试另一个版本。运行服务前设置 `HOST` 和 `PORT`，默认监听 `127.0.0.1:8787`。两份服务各自管理房间。

```bash
npm run build:socket
HOST=127.0.0.1 PORT=8788 node server/out/server.cjs
```

Ubuntu 安装包 `dist/shuttle.run` 会将服务安装到 `/opt/shuttle-duel`，通过 systemd 管理，并监听所有 IPv4 网卡的 TCP 8787。安装前请检查 [安装脚本](scripts/install.sh)。该版本使用明文 HTTP 和 WS，适合受限的好友测试环境。只向参与测试的地址开放端口。运行 `sudo bash dist/shuttle.run` 会重启同名服务并中断现有对局。更新源码后需要重新构建和发布，单独拉取 Git 不会替换已运行的版本。

## 代码地图

| 目录 | 主要职责 |
| --- | --- |
| [characters/](characters/) | 角色注册、各自的技能、动作、立绘和帧图。共用的动作计算和裁切工具在 `common/` |
| [motion/](motion/README.md) | 正式动作工程、逐帧对照、发力分析和导出方法 |
| [docs/design/](GDD.md#从哪里开始) | 美术、技能、动作、特效、打击感与验收规范 |
| [core/](core/) | 比赛状态、击球、物理、计分、电脑对手和发球机 |
| [client/](client/) | Phaser 场景、菜单、选人、键盘、音效和通用绘制 |
| [maps/](maps/) | 体育馆和沙滩球场 |
| [network/](network/) | 浏览器的 WebSocket 连接、输入同步、预测和回滚 |
| [server/](server/) | 同端口 HTTP 与 WebSocket 服务、房间管理和海报加载测试 |
| [assets/](assets/) | 主菜单海报和背景音乐《Arcade Run》 |
| [scripts/](scripts/) | 离线打包、动作预览、联机版构建和 Ubuntu 安装脚本 |
| [tests/](tests/) | Node.js 回归测试 |

本地工作文件按用途分开。试验过程放 `experiments/`，临时预览放 `previews/`，历史项目放 `archive/`，密钥放 `.local-only/`。这些目录均由 Git 忽略。构建可能清空 `dist/` 和 `server/out/` 中的文件，请把手工稿放到预览目录。

## 角色动作图

[打开四名角色的草图和动作图索引](characters/README.md)。修改草图或动作顺序后运行 `npm run sprites`。日常启动与部署直接读取已导出的动作图。

## 两个人怎样分工改角色

可以各自负责 [雷霆帝君](characters/storm/)、[幻牌魔术师](characters/magician/)、[天才机械师](characters/engineer/) 或 [奶蛙](characters/naiwa/) 中的一个。调整已有角色时，优先在该角色的目录内修改。

| 文件 | 改什么 |
| --- | --- |
| `DESIGN.md` | 角色定位、造型依据、动作检查点、现行技能和候选改版。新建时参考[角色模板](docs/design/character-template.md) |
| `config.ts` | 名称、技能说明、选人裁切与奥义特写参数 |
| `skill.ts` | 技能规则、持续时间与数值。可回滚的状态保存在比赛对象里 |
| `animation.ts`、`renderer.ts` | 动作顺序、触球分支和成品帧播放 |
| `drafts.ts`、`assets/drafts/` | 选帧、对齐和草图源文件，仅在导出时使用 |
| `effects.ts` | 奥义演出和角色特效 |
| `assets/`、`assets/sprites/` | 立绘和动作图集。图集文件以角色 ID 加连字符开头，游戏和预览共用 |
| `index.ts` | 组合角色配置和技能，供纯逻辑层引用 |

新增角色时，在 [registry.ts](characters/registry.ts) 登记角色和选人顺序，在 [presentation.ts](characters/presentation.ts) 接入浏览器渲染，再在 [index.html](index.html) 添加 ID 为「角色 ID + Art」的立绘。新动作类型还需检查 [预览工具](scripts/preview.ts) 和 [步法](client/footwork.ts)。新增比赛状态时，同步修改 [比赛逻辑](core/match.ts)、[联机校验与回滚](network/online.ts) 和相关测试。

从旧目录结构更新后，先执行 `npm ci --prefix server`。构建命令不变，联机版默认输出目录改为 `server/out/`。仓库保留可重建动作图的源素材，客户端只加载成品动作图。第三方依赖按各自的许可证使用。
