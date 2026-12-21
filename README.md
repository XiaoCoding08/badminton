# 羽球对决 · Shuttle Duel

一款用 Phaser 3 和 TypeScript 制作的横版羽毛球游戏。两位玩家通过六位房间号联机，各自始终在左半场。也可以单人挑战电脑或用发球机练习。每局先得 11 分获胜。

![羽球对决主海报](client/assets/shuttle-duel.webp)

## 本地启动

建议使用 Node.js 24 和 npm。在项目根目录执行以下命令，同时安装游戏和 WebSocket 服务的依赖。

```bash
git clone https://github.com/XiaoCoding08/badminton.git
cd badminton
npm ci
npm ci --prefix socket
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
| L | 满怒时释放奥义 |

雷霆帝君可以在对方场内召唤落雷，幻牌魔术师能打出真假难辨的分身球，天才机械师的强化扣杀会击退对手。详见[玩法与练习指南](GAMEPLAY.md)。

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
| `node socket/out/server.cjs` | 构建联机版后，在本机 8787 端口运行 |

离线版 `dist/羽球对决.html` 可直接打开玩单机模式。需要两种产物时，最后运行 `npm run build:socket`，因为 Vite 会清理 `dist/`。海报加载回归测试见 [socket/tests/artwork.cjs](socket/tests/artwork.cjs)，需额外安装 Playwright 和 Chrome。

## 联机服务

浏览器通过同源 WebSocket 路径 `/play` 建房和交换数据。服务器负责配对和转发，1P 负责比赛模拟和判分，2P 做本地预测与状态校正。延迟读数包含到好友浏览器再返回的全程。房间只存在于内存中，断线或重启后需重新开房。

在 Linux 或 macOS 上可以用独立目录测试另一个版本。运行服务前设置 `HOST` 和 `PORT`，默认监听 `127.0.0.1:8787`。两份服务各自管理房间。

```bash
npm run build:socket
HOST=127.0.0.1 PORT=8788 node socket/out/server.cjs
```

Ubuntu 安装包 `dist/shuttle.run` 会将服务安装到 `/opt/shuttle-duel`，通过 systemd 管理，并监听所有 IPv4 网卡的 TCP 8787。安装前请检查 [安装脚本](socket/install.sh)。该版本使用明文 HTTP 和 WS，适合受限的好友测试环境。只向参与测试的地址开放端口。运行 `sudo bash dist/shuttle.run` 会重启同名服务并中断现有对局。更新源码后需要重新构建和发布，单独拉取 Git 不会替换已运行的版本。

## 代码地图

- [client/](client/) 包含菜单、选人、场景、输入、音效和联机客户端。
- [shared/](shared/) 包含球路、角色技能、预测校正、电脑对手和发球机。
- [motion/](motion/) 包含动作帧定义、骨骼绘制和动作预览工具。
- [socket/](socket/) 包含同端口 HTTP 与 WebSocket 服务、构建及安装脚本。
- [tests/](tests/) 包含用 Node.js 测试运行器执行的回归测试。

游戏使用的背景音乐为《Arcade Run》，音轨位于 `client/assets/arcade-run.ogg`。仓库仅收录运行和构建所需的图像与音频。第三方依赖按各自的许可证使用。
