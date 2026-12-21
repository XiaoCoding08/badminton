#!/bin/bash
set -euo pipefail
if [ "$(id -u)" != 0 ]; then echo '请使用 sudo bash shuttle.run'; exit 1; fi
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
line=$(awk '/^__SHUTTLE_ARCHIVE__$/{print NR+1;exit}' "$0")
tail -n +"$line" "$0" > "$work/game.tgz"
echo "DIGEST  $work/game.tgz" | sha256sum -c -
tar -xzf "$work/game.tgz" -C "$work"
if [ ! -x /usr/bin/node ]; then
  apt-get update
  DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends nodejs
fi
/usr/bin/node -e 'if (!require("crypto").randomInt) throw Error("Node >=12.19 required")'
/usr/bin/node --check "$work/server.cjs"
dir=/opt/shuttle-duel
install -d -m 755 "$dir"
cp -R "$work/public" "$dir/"
chmod -R a+rX "$dir/public"
install -m 644 "$work/server.cjs" "$work/LICENSES.txt" "$dir/"
cat >/etc/systemd/system/shuttle-duel.service <<'SERVICE'
[Unit]
Description=Shuttle Duel HTTP and WebSocket
After=network.target
[Service]
DynamicUser=yes
WorkingDirectory=/opt/shuttle-duel
Environment=HOST=0.0.0.0 PORT=8787 NODE_ENV=production
ExecStart=/usr/bin/node /opt/shuttle-duel/server.cjs
Restart=on-failure
RestartSec=3
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
MemoryMax=384M
[Install]
WantedBy=multi-user.target
SERVICE
systemctl daemon-reload
systemctl enable shuttle-duel
systemctl restart shuttle-duel
for i in {1..15}; do
  sleep 1
  if /usr/bin/node -e 'require("http").get("http://127.0.0.1:8787/", r=>{let b=""; r.on("data",s=>b+=s); r.on("end",()=>process.exit(r.statusCode===200&&b.includes("羽球对决")?0:1))}).on("error",()=>process.exit(1))' && systemctl is-active --quiet shuttle-duel; then
    echo '羽球对决启动成功，服务器本机 HTTP 检查通过。请确认安全组和防火墙允许两位玩家访问 TCP 8787。'
    exit 0
  fi
done
journalctl -u shuttle-duel -n 15 --no-pager
exit 1
__SHUTTLE_ARCHIVE__
