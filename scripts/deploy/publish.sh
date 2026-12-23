#!/bin/bash
# Only publish the tested bundle. The server treats the full SHA, not the
# channel's permanent tag, as the version identifier.
set -euo pipefail
branch=${1:-$GITHUB_REF_NAME}
sha=$GITHUB_SHA
case "$branch" in main|dev) ;; *) exit 2 ;; esac
[[ "$sha" =~ ^[0-9a-f]{40}$ && $(git rev-parse HEAD) == "$sha" ]]
tag=shuttle-$branch
name=$tag-$sha.tar.gz
api=repos/$GITHUB_REPOSITORY
current() {
  local head
  head=$(gh api "$api/git/ref/heads/$branch" --jq .object.sha)
  if [[ "$head" != "$sha" ]]; then
    echo "Skipping $branch at $head, tested $sha"
    exit 0
  fi
}
current
file=$RUNNER_TEMP/$name
test -s server/out/public/index.html
test -s server/out/server.cjs
printf '%s %s\n' "$branch" "$sha" > server/out/REVISION
tar -czf "$file" -C server/out REVISION server.cjs LICENSES.txt public
digest=sha256:$(sha256sum "$file" | cut -d' ' -f1)
if ! gh release view "$tag" >/dev/null 2>&1; then
  gh release create "$tag" --target "$sha" --prerelease --latest=false \
    --title "Shuttle Duel · $branch" \
    --notes "自动部署渠道。以文件名中的完整提交号为准，标签仅标记渠道创建时间。"
fi
metadata() { gh api "$api/releases/tags/$tag"; }
release=$(metadata)
jq -e '.prerelease and (.immutable != true)' <<<"$release" >/dev/null
asset() { jq -r --arg name "$name" '.assets[] | select(.name==$name and .state=="uploaded") | .digest' ; }
existing=$(asset <<<"$release")
if [[ ! "$existing" =~ ^sha256:[a-f0-9]{64}$ ]]; then
  current
  gh release upload "$tag" "$file" --clobber
  release=$(metadata)
  [[ $(asset <<<"$release") == "$digest" ]] || { echo 'Upload digest mismatch'; exit 1; }
else
  echo "Reusing already published $name"
fi
current
echo "Published $name"
# Retain the current package and two earlier ones. Only prune this channel's
# generated files. Running and previous copies live independently on the host.
jq -r --arg tag "$tag" --arg name "$name" '
  [.assets[] | select(.name != $name and (.name | test("^"+$tag+"-[0-9a-f]{40}[.]tar[.]gz$")))]
  | sort_by(.created_at) | reverse | .[2:][] | .id' <<<"$release" |
while read -r id; do
  gh api --method DELETE "$api/releases/assets/$id"
done
