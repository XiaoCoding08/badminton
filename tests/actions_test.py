import hashlib
import io
import json
from pathlib import Path
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/deploy'))
import pull


class Deploy(unittest.TestCase):
    branch = 'dev'
    sha = 'a' * 40
    old = 'b' * 40

    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.live = self.root / 'live'
        self.live.mkdir()
        self.ready = self.root / 'ready'
        self.ready.write_text(self.old)
        (self.live / 'active').write_text(self.old)
        for i, name in enumerate(['active', 'previous', 'failed']):
            version = 'bcd'[i] * 40
            (self.live / name).write_text(version)
            (self.root / 'releases' / version).mkdir(parents=True)
        self.bundle()
        self.requests = []

    def bundle(self, branch='dev', extra=None):
        buf = io.BytesIO()
        with tarfile.open(fileobj=buf, mode='w:gz') as tar:
            for file, text in [('REVISION', f'{branch} {self.sha}\n'),
                               ('public/index.html', 'game'), ('server.cjs', 'launch'),
                               ('LICENSES.txt', 'MIT')]:
                data = text.encode()
                item = tarfile.TarInfo(file)
                item.size = len(data)
                tar.addfile(item, io.BytesIO(data))
            if extra:
                tar.addfile(extra)
        self.data = buf.getvalue()
        self.tag = 'shuttle-' + self.branch
        self.asset = dict(name=f'{self.tag}-{self.sha}.tar.gz', state='uploaded',
                          size=len(self.data), digest='sha256:' + hashlib.sha256(self.data).hexdigest())

    def fetch(self, url, dest=None):
        self.requests.append(url)
        if not dest:
            self.assertEqual(url, f'https://api.github.com/repos/{pull.REPO}/releases/tags/{self.tag}')
            return json.dumps(dict(tag_name=self.tag, prerelease=True, assets=[self.asset]))
        self.assertTrue(url.endswith('/' + self.tag + '/' + self.asset['name']))
        dest.write_bytes(b'bad mirror' if url.startswith('https://gh-proxy.org/') else self.data)

    def run_sync(self, check=False, final=None):
        with patch.object(pull, 'fetch', self.fetch), patch.object(
                pull, 'head', side_effect=[self.sha, final or self.sha]):
            pull.sync(self.branch, self.root, self.live, check)

    def test_preflight_and_publish(self):
        self.run_sync(check=True)
        self.assertEqual(self.ready.read_text(), self.old)
        self.assertFalse((self.root / 'releases' / self.sha).exists())
        self.assertEqual(len(self.requests), 3)
        self.run_sync()
        self.assertEqual(self.ready.read_text().strip(), self.sha)
        self.assertEqual((self.live / 'active').read_text(), self.old)
        self.assertEqual(len(list((self.root / 'releases').iterdir())), 4)
        self.run_sync()
        self.assertEqual(len(self.requests), 6)

    def test_no_release_or_superseded(self):
        self.asset['name'] = 'older.tar.gz'
        self.run_sync()
        self.assertEqual(self.ready.read_text(), self.old)
        self.bundle()
        with self.assertRaises(ValueError):
            self.run_sync(check=True, final='f' * 40)
        self.assertEqual(self.ready.read_text(), self.old)

    def test_mismatched_digest_and_branch(self):
        self.data += b'tampered'
        with self.assertRaises(ValueError):
            self.run_sync()
        self.bundle(branch='main')
        with self.assertRaises(ValueError):
            self.run_sync(check=True)
        self.assertEqual(self.ready.read_text(), self.old)

    def test_reject_unsafe_archives(self):
        link = tarfile.TarInfo('public/link')
        link.type = tarfile.SYMTYPE
        link.linkname = '../ready'
        for entry in (link, tarfile.TarInfo('../ready'), tarfile.TarInfo('/absolute')):
            self.bundle(extra=entry)
            with self.assertRaises(ValueError):
                self.run_sync(check=True)
        self.assertEqual(self.ready.read_text(), self.old)


if __name__ == '__main__':
    unittest.main()
