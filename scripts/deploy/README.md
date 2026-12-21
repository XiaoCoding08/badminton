# 腾讯云 Ubuntu 双分支自动部署

服务器以 GitHub 官方分支的提交 ID 为准，每次检查结束约一分钟后再检查。两个分支各自管理房间和版本。无需配置 GitHub Token、SSH 私钥或公网 Webhook。

| 分支 | 端口 | 游戏服务 | 定时器 |
| --- | --- | --- | --- |
| main | TCP 8787 | shuttle-duel-main | shuttle-build@main.timer |
| dev | TCP 8788 | shuttle-duel-dev | shuttle-build@dev.timer |

## 下载加速

每次检查先用 GitHub 官方地址读取目标分支。已发布相同版本时直接结束。需要下载时依次尝试以下线路。

| 顺序 | 线路 | 单次下载最长等待 |
| --- | --- | --- |
| 1 | `gh-proxy.org` | 4 分钟 |
| 2 | `gh-proxy.com` | 4 分钟 |
| 3 | `github.com` 直连 | 25 分钟 |

下载超时、失败或提交 ID 不一致时自动切换。只构建与 GitHub 官方分支完全一致的提交。发布前再次核对官方分支，如果核对失败、分支已有新提交或全部下载失败，当前服务保持运行，等待下一轮检查。若官方地址完全不可达，加速站不能单独授权发布。

加速站只用于本项目公开 Git 对象的下载，会看到服务器出口 IP 和仓库路径。构建任务不使用个人 Git 凭据或全局 URL 重写，不改变 npm、WebSocket 或其他应用的网络配置。升级旧版自动部署时，需要在腾讯云上重新运行本节下方的安装命令，以更新 `/opt/shuttle-deploy/build.sh` 和构建时限。只推送代码不会替换系统已安装的脚本。

## 首次安装

适用于装有 systemd 的 Ubuntu 22.04 / 24.04。使用已有的 Git、Node.js 24 和 npm，服务器需能访问 GitHub 和 npm 仓库。使用 nvm 的用户请先执行 `nvm use 24`。正式服可沿用旧安装包的 8787，测试服需要空闲的 8788。按需在安全组和主机防火墙允许玩家访问两个端口。游戏使用 HTTP 和 WS，建议将来源限制到参与联调的公网 IP。

使用平时构建游戏的账户登录腾讯云网页终端。在包含项目的目录下执行以下命令，示例假定仓库在 `~/badminton`。没有本地仓库时可先在主目录执行 `git clone https://github.com/XiaoCoding08/badminton.git`。

```bash
cd ~/badminton &&
git switch main &&
git pull --ff-only origin main &&
bash scripts/deploy/install.sh
```

安装程序会申请 sudo 权限，复制当前 Node 和 npm 到 `/opt/shuttle-deploy`，创建四个无登录权限的系统账号，安装游戏服务和定时器。首次构建两个分支后先启动测试服，再接管正式服。原有房间会断开，旧服务 `shuttle-duel.service` 和 `/opt/shuttle-duel` 会保留，成功后停用旧服务。若已有其他程序监听 8787 或 8788，请先确认端口归属。

## 日常更新

1. 推送或合并到 `dev`，用测试服验收。通过后再将变更合并到 `main`。
2. [构建任务](build.sh) 按分支下载源码并串行构建，在各自的临时工作区运行 `npm ci`、`npm test`、`npm run build:socket` 和打包后 WebSocket 测试。版本未变时不构建。拉取、测试或构建失败不会发布新版本。
3. [游戏启动器](serve.cjs) 每秒检查本机版本标记。测试和构建通过后，立即重启对应分支的游戏服务，不等待房间空闲。该服玩家需刷新页面并重新开房，另一个分支不受影响。
4. 新版本启动时需通过本机首页检查。启动或检查失败会在下次启动时跳过该版本并回退到上一次成功启动的版本。首次安装还没有成功版本时，请查日志。运行中才发现的玩法问题请通过 Git 回退提交。

两个分支的推送权限都意味着可以在对应服务器账号下执行代码，仅授予可信协作者。定时任务不会从新提交自动替换系统服务、启动器或 Node；这些文件改动后，在空闲时重新运行安装命令并重启对应游戏服务。自动部署启用期间不要运行旧的单包安装命令。

## 查看状态和排查

```bash
systemctl list-timers 'shuttle-build@*' --no-pager
systemctl is-active shuttle-duel-main shuttle-duel-dev
for branch in main dev; do
  echo "$branch"
  cat "/var/lib/shuttle-build-$branch/ready" "/var/lib/shuttle-live-$branch/active"
done
```

每个分支先打印构建完成的提交，再打印运行中的提交。两者相同表示已经启动该版本。以下命令查看构建、版本切换以及启动日志。

```bash
sudo journalctl -u shuttle-build@main -u shuttle-duel-main -n 40 --no-pager
sudo journalctl -u shuttle-build@dev -u shuttle-duel-dev -n 40 --no-pager
```

想立即检查某个分支时执行 `sudo systemctl start shuttle-build@dev.service`，正式服把 `dev` 换成 `main`。暂停拉取可执行 `sudo systemctl disable --now shuttle-build@dev.timer`，恢复用 `sudo systemctl enable --now shuttle-build@dev.timer`。暂停定时器不会撤回已就绪的版本，也不会中断已开始的构建。

若新版启动失败，修复后推送新提交即可重新尝试。若只有第一次启动失败且该服务已触发启动频率限制，等新版构建成功后，执行 `sudo systemctl reset-failed shuttle-duel-dev && sudo systemctl start shuttle-duel-dev`。需要退回旧手动安装时，先确认原服务和原安装目录仍在，等双方离开房间后再执行以下命令。

```bash
sudo systemctl disable --now shuttle-build@main.timer shuttle-build@dev.timer
sudo systemctl disable --now shuttle-duel-main.service shuttle-duel-dev.service
sudo systemctl enable --now shuttle-duel.service
```
