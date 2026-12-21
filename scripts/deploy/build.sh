#!/bin/bash
# Run by systemd as a separate, unprivileged build account for each branch.
set -euo pipefail
branch=$1
case "$branch" in main|dev) ;; *) exit 2 ;; esac
cd "$STATE_DIRECTORY"
export HOME="$STATE_DIRECTORY" GIT_TERMINAL_PROMPT=0
repo=https://github.com/XiaoCoding08/badminton.git
state=/var/lib/shuttle-live-$branch

# Serialize the two Vite builds on small machines. Both units read this same inode.
exec 9<"$0"
flock 9
if [[ ! -d repo.git ]]; then git init --quiet --bare repo.git; fi
git --git-dir=repo.git -c http.lowSpeedLimit=500 -c http.lowSpeedTime=45 fetch \
  --quiet --no-tags --depth=1 "$repo" "+refs/heads/$branch:refs/heads/source"
sha=$(git --git-dir=repo.git rev-parse --verify refs/heads/source)
[[ $sha =~ ^[0-9a-f]{40}$ ]]
if [[ -f ready && $(cat ready) == "$sha" && -f releases/$sha/server.cjs ]]; then
  exit 0
fi

mkdir -p releases
if [[ ! -f releases/$sha/server.cjs ]]; then
  echo "[$branch] 构建 $sha"
  # Only discard this account's disposable work tree, never the running release.
  rm -rf -- work
  mkdir work
  git --git-dir=repo.git archive "$sha" | tar -xf - -C work
  (
    cd work
    npm ci --include=dev --prefer-offline --no-fund --no-audit
    npm ci --prefix server --prefer-offline --no-fund --no-audit
    npm test
    npm run build:socket
    BUNDLE="$PWD/server/out/server.cjs" node --experimental-strip-types --test tests/socket.test.mjs
    test -s server/out/public/index.html
    test -s server/out/server.cjs
    chmod -R a+rX server/out
  )
  mv work/server/out "releases/$sha"
  rm -rf -- work
fi

# Recheck after the build. A newer push supersedes an intermediate build.
latest=$(git ls-remote --exit-code "$repo" "refs/heads/$branch" | cut -f1)
if [[ $latest != "$sha" ]]; then
  echo "[$branch] 分支已有更新，下次检查时构建最新版本"
  exit 0
fi
printf '%s\n' "$sha" > ready.new
mv -f ready.new ready
echo "[$branch] $sha 已通过测试，立即发布"

# Preserve the live release and its fallback when pruning older builds.
for dir in releases/*; do
  [[ -d $dir ]] || continue
  version=$(basename "$dir")
  [[ $version =~ ^[0-9a-f]{40}$ ]] || continue
  [[ $version != "$sha" ]] || continue
  [[ -s $state/active ]] || continue
  [[ $version != "$(cat "$state/failed" 2>/dev/null || true)" ]] || continue
  [[ $version != "$(cat "$state/active")" ]] || continue
  [[ $version != "$(cat "$state/previous" 2>/dev/null || true)" ]] || continue
  rm -rf -- "$dir"
done
