#!/bin/bash
# Run from the project as the same user who already runs npm run build:socket.
set -euo pipefail
cd "$(dirname "$0")"
base=/opt/shuttle-deploy
if [[ ${1:-} != --system ]]; then
  for tool in git node npm systemctl flock ss timeout; do
    command -v "$tool" >/dev/null || { echo "未找到 $tool"; exit 1; }
  done
  node -e 'const [major,minor]=process.versions.node.split(".").map(Number); if (major<22||major===22&&minor<13) process.exit(1)' ||
    { echo '请先切换到构建用的 Node.js 24，例如 nvm use 24'; exit 1; }
  runner=()
  if [[ $EUID != 0 ]]; then runner=(sudo); fi
  exec "${runner[@]}" bash ./install.sh --system "$(node -p 'process.execPath')" "$(readlink -f "$(command -v npm)")"
fi
[[ $EUID == 0 ]]
node=$2
npm=$3
units=/etc/systemd/system
if [[ ! -d /run/systemd/system ]]; then echo '需要使用 systemd 的 Ubuntu 主机'; exit 1; fi
if [[ ! -f $units/shuttle-duel-dev.service && -n $(ss -Hln 'sport = :8788') ]]; then
  echo '8788 已被其他服务占用，未改动线上服务'; exit 1
fi
install -d -m 755 "$base/bin"
# nvm lives under a private home directory. Give the units a fixed runtime
# without reading shell profiles, credentials or the developer checkout.
install -m 755 "$node" "$base/bin/node"
if [[ $npm == /usr/share/nodejs/npm/* ]]; then
  ln -sfn /usr/bin/npm "$base/bin/npm"
else
  npmdir=$(dirname "$(dirname "$npm")")
  test -f "$npmdir/bin/npm-cli.js"
  install -d "$base/npm"
  cp -a "$npmdir/." "$base/npm/"
  ln -sfn ../npm/bin/npm-cli.js "$base/bin/npm"
fi
chmod -R a+rX "$base"
install -m 755 build.sh "$base/build.sh"
install -m 644 serve.cjs "$base/serve.cjs"
for role in build live; do
  for branch in main dev; do
    user=shuttle-$role-$branch
    if ! id "$user" >/dev/null 2>&1; then
      useradd --system --user-group --no-create-home --home-dir "/var/lib/$user" --shell /usr/sbin/nologin "$user"
    fi
  done
done
cat > "$units/shuttle-build@.service" <<'UNIT'
[Unit]
Description=Build and test Shuttle Duel %i
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
User=shuttle-build-%i
StateDirectory=shuttle-build-%i
StateDirectoryMode=0755
Environment=PATH=/opt/shuttle-deploy/bin:/usr/bin:/bin
ExecStart=/opt/shuttle-deploy/build.sh %i
TimeoutStartSec=45min
Nice=12
CPUQuota=100%
MemoryMax=1200M
NoNewPrivileges=yes
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=strict
UMask=0022
UNIT
cat > "$units/shuttle-build@.timer" <<'UNIT'
[Unit]
Description=Watch Shuttle Duel %i

[Timer]
OnActiveSec=60s
OnUnitInactiveSec=60s
AccuracySec=3s

[Install]
WantedBy=timers.target
UNIT
for branch in main dev; do
  cat > "$units/shuttle-duel-$branch.service" <<UNIT
[Unit]
Description=Shuttle Duel $branch
After=network.target
StartLimitIntervalSec=60
StartLimitBurst=6

[Service]
User=shuttle-live-$branch
StateDirectory=shuttle-live-$branch
StateDirectoryMode=0755
Environment=NODE_ENV=production
ExecStart=$base/bin/node $base/serve.cjs $branch
Restart=always
RestartSec=1
MemoryMax=384M
NoNewPrivileges=yes
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=strict
UMask=0022

[Install]
WantedBy=multi-user.target
UNIT
done
systemctl daemon-reload
for branch in main dev; do
  echo "首次同步 $branch，请等待测试和构建完成"
  if ! systemctl start "shuttle-build@$branch.service"; then
    journalctl -u "shuttle-build@$branch.service" -n 25 --no-pager
    exit 1
  fi
  test -s "/var/lib/shuttle-build-$branch/ready" || { echo '首次构建期间有更新，请重新运行安装命令'; exit 1; }
done
start_game() {
  local branch=$1
  systemctl reset-failed "shuttle-duel-$branch.service" 2>/dev/null || true
  systemctl start "shuttle-duel-$branch.service" || return 1
  for i in {1..25}; do
    sleep 1
    if systemctl is-active --quiet "shuttle-duel-$branch.service" &&
      [[ -s /var/lib/shuttle-live-$branch/active ]] &&
      cmp -s "/var/lib/shuttle-live-$branch/active" "/var/lib/shuttle-build-$branch/ready"; then
      systemctl enable "shuttle-duel-$branch.service"
      return
    fi
  done
  journalctl -u "shuttle-duel-$branch.service" -n 15 --no-pager
  return 1
}
# A failed first build or unavailable test port leaves the old service running.
start_game dev
legacy=false
if systemctl is-active --quiet shuttle-duel.service; then
  echo '正在切换 8787，旧房间将断开'
  systemctl stop shuttle-duel.service
  legacy=true
fi
if ! start_game main; then
  if $legacy; then
    systemctl stop shuttle-duel-main.service
    systemctl start shuttle-duel.service
  fi
  exit 1
fi
if $legacy; then systemctl disable shuttle-duel.service; fi
systemctl enable --now shuttle-build@main.timer shuttle-build@dev.timer
echo '自动部署已启用。main 使用 8787，dev 使用 8788。'
systemctl list-timers 'shuttle-build@*' --no-pager
