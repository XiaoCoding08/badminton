#!/bin/bash
# In-place migration for an existing two-branch installation.
set -euo pipefail
cd "$(dirname "$0")"
mode=${1:---actions}
case "$mode" in --actions|--local) ;; *) echo '支持 --actions 或 --local'; exit 2 ;; esac
if [[ $EUID != 0 ]]; then exec sudo bash ./actions.sh "$mode"; fi
base=/opt/shuttle-deploy
units=/etc/systemd/system
drop=$units/shuttle-build@.service.d
override=$drop/90-shuttle-actions.conf
timers=(shuttle-build@main.timer shuttle-build@dev.timer)
test -f "$base/build.sh" && test -f "$units/shuttle-build@.service" ||
  { echo '请先安装原有双分支服务'; exit 1; }
exec 9<"$base"
flock -n 9 || { echo '本机正在构建或切换，请稍后重试'; exit 1; }
for branch in dev main; do
  systemctl is-active --quiet "shuttle-duel-$branch.service" ||
    { echo "$branch 游戏服务尚未运行，未切换"; exit 1; }
done
if [[ "$mode" == --actions ]]; then
  for tool in git curl python3 runuser; do command -v "$tool" >/dev/null; done
  install -m 644 pull.py "$base/pull.py.new"
  # Test both public packages with the real service accounts before switching.
  # No code from either release runs as root.
  for branch in dev main; do
    runuser -u "shuttle-build-$branch" -- /usr/bin/python3 -I "$base/pull.py.new" "$branch" --check
  done
fi

install -d -m 755 "$drop"
had_override=false
if [[ -f "$override" ]]; then cp "$override" "$override.bak"; had_override=true; fi
restore() {
  trap - EXIT
  if $had_override; then mv -f "$override.bak" "$override"; else rm -f "$override"; fi
  systemctl daemon-reload
  systemctl start "${timers[@]}"
  echo '未完成切换，已恢复原有定时任务'
}
trap restore EXIT
systemctl stop "${timers[@]}"
# Never kill an in-progress build or run both publishers at once.
for branch in main dev; do
  state=$(systemctl show -p ActiveState --value "shuttle-build@$branch.service")
  case "$state" in inactive|failed) ;; *) echo "$branch 正在更新，请稍后重试"; exit 1 ;; esac
done
if [[ "$mode" == --actions ]]; then
  mv -f "$base/pull.py.new" "$base/pull.py"
  cat > "$override.new" <<'UNIT'
[Service]
ExecStart=
ExecStart=/usr/bin/python3 -I /opt/shuttle-deploy/pull.py %i
TimeoutStartSec=15min
UNIT
  mv -f "$override.new" "$override"
else
  rm -f "$override"
fi
systemctl daemon-reload
systemctl enable --now "${timers[@]}"
trap - EXIT
rm -f "$override.bak"
echo "切换完成 ${mode}，main 8787，dev 8788"
systemctl show shuttle-build@main.service -p ExecStart --value
systemctl list-timers 'shuttle-build@*' --no-pager
