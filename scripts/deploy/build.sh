#!/bin/bash
# Run by systemd as a separate, unprivileged build account for each branch.
set -euo pipefail
branch=$1
case "$branch" in main|dev) ;; *) exit 2 ;; esac
exec 9<"$0"
cd "$STATE_DIRECTORY"
export HOME="$STATE_DIRECTORY" GIT_TERMINAL_PROMPT=0
repo=https://github.com/XiaoCoding08/badminton.git
ref=refs/heads/$branch
state=/var/lib/shuttle-live-$branch

# No user URL rewrites, auth helpers or redirects for public, read-only fetches.
public_git() {
  local seconds=$1
  shift
  GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null GIT_ASKPASS=/bin/false \
    timeout -k 5 "$seconds" git -c credential.helper= -c http.extraHeader= \
      -c http.followRedirects=false -c http.sslVerify=true -c http.version=HTTP/1.1 \
      -c http.lowSpeedLimit=500 -c http.lowSpeedTime=30 -c fetch.fsckObjects=true "$@"
}

# Only GitHub can choose which commit we build. Do not trust a mirror's HEAD.
official_head() {
  local result
  result=$(public_git 30 ls-remote --exit-code --refs "$repo" "$ref") || return 1
  local id=${result%%$'\t'*}
  [[ $id =~ ^[0-9a-f]{40}$ && $result == "$id"$'\t'"$ref" ]] || return 1
  printf '%s\n' "$id"
}

fetch_verified() {
  local url limit actual
  for url in "https://gh-proxy.org/$repo" "https://gh-proxy.com/$repo" "$repo"; do
    limit=240
    if [[ $url == "$repo" ]]; then limit=1500; fi
    echo "[$branch] 下载 $sha  $url"
    if ! public_git "$limit" --git-dir=repo.git fetch --quiet --no-tags --depth=1 \
        --no-recurse-submodules "$url" "$ref"; then
      echo "[$branch] 下载失败或超时  $url" >&2
      continue
    fi
    actual=$(git --git-dir=repo.git rev-parse --verify 'FETCH_HEAD^{commit}') || continue
    if [[ $actual == "$sha" ]]; then
      git --git-dir=repo.git update-ref refs/heads/source "$sha" || return 1
      return 0
    fi
    echo "[$branch] 提交不符，跳过 $actual  $url" >&2
  done
  return 1
}

sha=$(official_head) || { echo "[$branch] 无法向 GitHub 确认版本，保留当前服务" >&2; exit 1; }
if [[ -f ready && $(cat ready) == "$sha" && -f releases/$sha/server.cjs ]]; then
  exit 0
fi

mkdir -p releases
if [[ ! -f releases/$sha/server.cjs ]]; then
  if [[ ! -d repo.git ]]; then git init --quiet --bare repo.git; fi
  if [[ $(git --git-dir=repo.git rev-parse --verify -q refs/heads/source || true) != "$sha" ]]; then
    fetch_verified || { echo "[$branch] 未取得 GitHub 指定版本，取消构建" >&2; exit 1; }
  fi
  # Serialize CPU-heavy builds, not downloads or idle checks.
  flock 9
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
  exec 9<&-
fi

# Recheck after the build. A newer push supersedes an intermediate build.
latest=$(official_head) || { echo "[$branch] 无法复核 GitHub 版本，取消发布" >&2; exit 1; }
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
