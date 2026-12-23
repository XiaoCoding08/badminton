"""Fetch a tested Actions release as the existing per-branch build user."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time

REPO = 'XiaoCoding08/badminton'
ORIGIN = 'https://github.com/' + REPO
LIMIT = 64 * 1024 * 1024


def head(branch):
    ref = f'refs/heads/{branch}'
    data = json.loads(fetch(f'https://api.github.com/repos/{REPO}/git/ref/heads/{branch}'))
    obj = data.get('object') if isinstance(data, dict) else None
    if (not isinstance(obj, dict) or data.get('ref') != ref
            or obj.get('type') != 'commit'
            or not isinstance(obj.get('sha'), str)
            or not re.fullmatch(r'[a-f0-9]{40}', obj['sha'])):
        raise ValueError('GitHub returned invalid branch ref')
    return obj['sha']


def fetch(url, dest=None):
    args = ['curl', '-q', '-fsSL', '--proto', '=https', '--proto-redir', '=https',
            '--connect-timeout', '15', '--max-time', '180' if dest else '30',
            '--max-filesize', str(LIMIT if dest else 1024 * 1024)]
    if dest:
        args.extend(['-o', str(dest)])
    return subprocess.check_output(args + [url])


def lookup(branch, sha):
    tag = 'shuttle-' + branch
    name = f'{tag}-{sha}.tar.gz'
    release = json.loads(fetch(f'https://api.github.com/repos/{REPO}/releases/tags/{tag}'))
    if release['tag_name'] != tag or not release['prerelease']:
        raise ValueError('发布渠道不匹配')
    for item in release['assets']:
        if item['name'] == name and item['state'] == 'uploaded':
            digest = item.get('digest') or ''
            if not re.fullmatch('sha256:[0-9a-f]{64}', digest) or not 0 < item['size'] <= LIMIT:
                raise ValueError('发布包摘要或大小无效')
            return f'{ORIGIN}/releases/download/{tag}/{name}', digest[7:]
    return None


def download(url, digest, dest):
    # Only official metadata selects the asset and authenticates its bytes.
    for prefix in ('https://gh-proxy.org/', 'https://gh-proxy.com/', ''):
        try:
            fetch(prefix + url, dest)
            if dest.stat().st_size <= LIMIT and hashlib.sha256(dest.read_bytes()).hexdigest() == digest:
                return
            print('校验失败，跳过下载线路', prefix or 'GitHub')
        except subprocess.CalledProcessError:
            continue
    raise ValueError('所有下载线路均失败，保留当前版本')


def unpack(archive, stage, branch, sha):
    remaining = 128 * 1024 * 1024
    stage.mkdir(mode=0o755)
    with tarfile.open(archive, 'r:gz') as package:
        for index, entry in enumerate(package):
            path = Path(entry.name)
            remaining -= entry.size
            if (index > 2048 or remaining < 0 or path.is_absolute() or '..' in path.parts
                    or not path.parts or (path.parts[0] != 'public' and
                    entry.name not in ('REVISION', 'LICENSES.txt', 'server.cjs'))):
                raise ValueError('无效的发布包路径或大小')
            target = stage / path
            if entry.isdir():
                target.mkdir(parents=True, exist_ok=True)
            elif entry.isfile():
                target.parent.mkdir(parents=True, exist_ok=True)
                with package.extractfile(entry) as source, target.open('xb') as dest:
                    shutil.copyfileobj(source, dest)
            else:
                raise ValueError('发布包中含链接或特殊文件')
    if (stage / 'REVISION').read_text() != f'{branch} {sha}\n':
        raise ValueError('发布包与分支或提交不符')
    for name in ('server.cjs', 'public/index.html', 'LICENSES.txt'):
        file = stage / name
        if not file.is_file() or not file.stat().st_size:
            raise ValueError('发布包缺少 ' + name)


def read(path):
    return path.read_text().strip() if path.exists() else ''


def sync(branch, root, live, check=False):
    # Keep anonymous API requests below the shared hourly limit.
    if not check:
        poll = root / 'actions-head-poll'
        if poll.exists():
            age = time.time() - poll.stat().st_mtime
            if 0 <= age < 600:
                return
        poll.touch()
    sha = head(branch)
    ready = root / 'ready'
    releases = root / 'releases'
    target = releases / sha
    if not check and read(ready) == sha and (target / 'server.cjs').is_file():
        return
    # Limit anonymous API requests if a build is missing for a long time.
    attempt = root / 'actions-attempt'
    if not check and read(attempt) == sha and time.time() - attempt.stat().st_mtime < 150:
        return
    if not check:
        attempt.write_text(sha)
    asset = lookup(branch, sha)
    if not asset:
        print(f'[{branch}] 等待 Actions 发布 {sha}')
        if check:
            raise ValueError('请等工作流成功后重新运行安装命令')
        return
    with tempfile.TemporaryDirectory(dir=root) as work:
        archive = Path(work) / 'package.tar.gz'
        stage = Path(work) / 'bundle'
        download(*asset, archive)
        unpack(archive, stage, branch, sha)
        if head(branch) != sha:
            raise ValueError('下载期间分支已更新，跳过旧包')
        if check:
            print(f'[{branch}] 已验证 {sha}')
            return
        releases.mkdir(exist_ok=True)
        # Do not overwrite an existing live copy, including a local build
        # of the very same commit produced immediately before migration.
        if not target.exists():
            stage.rename(target)
        elif not (target / 'server.cjs').is_file() or not (target / 'public/index.html').is_file():
            raise ValueError('已有同版本目录不完整，保留当前服务')
        temp = root / 'ready.new'
        temp.write_text(sha + '\n')
        temp.replace(ready)
        print(f'[{branch}] 已就绪 {sha}')
    active = read(live / 'active')
    if re.fullmatch('[a-f0-9]{40}', active):
        keep = {sha, active, read(live / 'previous'), read(live / 'failed')}
        for folder in releases.iterdir():
            if (folder.name not in keep and re.fullmatch('[a-f0-9]{40}', folder.name)
                    and folder.is_dir() and not folder.is_symlink()):
                shutil.rmtree(folder)


if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('branch', choices=['main', 'dev'])
    args.add_argument('--check', action='store_true')
    options = args.parse_args()
    os.umask(0o022)
    try:
        sync(options.branch, Path('/var/lib/shuttle-build-' + options.branch),
             Path('/var/lib/shuttle-live-' + options.branch), options.check)
    except (OSError, ValueError, KeyError, tarfile.TarError, subprocess.SubprocessError) as error:
        sys.exit(f'[{options.branch}] {error}')
