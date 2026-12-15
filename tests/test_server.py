import http.client
import json
import tempfile
import threading
import unittest
from pathlib import Path

from server import make_server, byte_range


class LibraryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name) / 'musics'
        self.root.mkdir()
        (self.root / 'sub').mkdir()
        (self.root / 'sub' / 'Canção #2.MP3').write_bytes(b'abcdefghij')
        (self.root / 'A.mp3').write_bytes(b'0123456789')
        (self.root / 'ignore.txt').write_text('not audio')
        (self.root.parent / 'private.mp3').write_bytes(b'secret')
        self.server = make_server(music_root=self.root)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()
        self.temp.cleanup()

    def request(self, path, method='GET', headers=None):
        conn = http.client.HTTPConnection('127.0.0.1', self.server.server_port)
        try:
            conn.request(method, path, headers=headers or {})
            response = conn.getresponse()
            return response.status, dict(response.getheaders()), response.read()
        finally:
            conn.close()

    def test_recursive_library_and_unicode(self):
        status, headers, data = self.request('/api/tracks')
        self.assertEqual(status, 200)
        self.assertEqual(headers['Cache-Control'], 'no-store')
        items = json.loads(data)
        self.assertEqual([item['path'] for item in items], ['A.mp3', 'sub/Canção #2.MP3'])
        self.assertEqual(self.request(items[1]['url'])[2], b'abcdefghij')
        (self.root / 'new.mp3').write_bytes(b'new')
        self.assertEqual(len(json.loads(self.request('/api/tracks')[2])), 3)

    def test_audio_ranges_and_head(self):
        status, headers, data = self.request('/musics/A.mp3', headers={'Range': 'bytes=2-5'})
        self.assertEqual((status, headers['Content-Range'], data), (206, 'bytes 2-5/10', b'2345'))
        self.assertEqual(self.request('/musics/A.mp3', headers={'Range': 'bytes=-3'})[2], b'789')
        self.assertEqual(self.request('/musics/A.mp3', headers={'Range': 'bytes=8-'})[2], b'89')
        status, headers, data = self.request('/musics/A.mp3', 'HEAD')
        self.assertEqual((status, headers['Content-Length'], data), (200, '10', b''))
        self.assertEqual(self.request('/musics/A.mp3', headers={'Range': 'bytes=20-'})[0], 416)

    def test_private_paths(self):
        for path in ['/musics/%2e%2e/private.mp3', '/musics/%2e%2e%2fprivate.mp3', '/musics/ignore.txt', '/server.py', '/musics/']:
            self.assertEqual(self.request(path)[0], 404, path)
        self.assertEqual(self.request('/api/tracks', headers={'Host': 'evil.example'})[0], 403)
        try:
            (self.root / 'escape.mp3').symlink_to(self.root.parent / 'private.mp3')
        except OSError:
            return
        self.assertEqual(self.request('/musics/escape.mp3')[0], 404)
        self.assertEqual(len(json.loads(self.request('/api/tracks')[2])), 2)

    def test_empty_library_and_index(self):
        for path in self.root.rglob('*.mp3'):
            path.unlink()
        (self.root / 'sub' / 'Canção #2.MP3').unlink()
        self.assertEqual(json.loads(self.request('/api/tracks')[2]), [])
        self.assertIn(b'MP3', self.request('/')[2])

    def test_range_parser(self):
        self.assertEqual(byte_range('bytes=0-999', 10), (0, 9))
        for value in ('bytes=-', 'bytes=2-1', 'bytes=0-2,5-9', 'bytes=-0', 'invalid'):
            with self.assertRaises(ValueError):
                byte_range(value, 10)


if __name__ == '__main__':
    unittest.main()
