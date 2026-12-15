"""Local-only MP3 library and HTTP range streaming for MyMusicPlayer."""
import argparse
import json
import re
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit

ROOT = Path(__file__).resolve().parent
MUSIC = ROOT / 'musics'


def library(root):
    root = root.resolve()
    paths = []
    for path in root.rglob('*'):
        if path.suffix.lower() != '.mp3' or not path.is_file():
            continue
        try:
            resolved = path.resolve(strict=True)
            resolved.relative_to(root)
        except (OSError, RuntimeError, ValueError):
            continue
        if path.is_symlink():
            continue
        paths.append(path.relative_to(root).as_posix())
    return [{'name': Path(p).name, 'path': p,
             'url': '/musics/' + quote(p, safe='/')}
            for p in sorted(paths, key=lambda p: (p.casefold(), p))]


def byte_range(value, size):
    """Return inclusive (start, end), or raise ValueError for invalid ranges."""
    match = re.fullmatch(r'bytes=(\d*)-(\d*)', value or '')
    if not match or size == 0:
        raise ValueError('invalid range')
    start, end = match.groups()
    if not start:
        if not end or int(end) <= 0:
            raise ValueError('invalid suffix')
        return max(0, size - int(end)), size - 1
    start = int(start)
    end = min(int(end), size - 1) if end else size - 1
    if start > end or start >= size:
        raise ValueError('unsatisfiable range')
    return start, end


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.serve(False)

    def do_HEAD(self):
        self.serve(True)

    def serve(self, head):
        # Prevent DNS rebinding of the private, loopback-only library.
        if self.headers.get('Host', '').lower() not in {
            f'127.0.0.1:{self.server.server_port}',
            f'localhost:{self.server.server_port}',
        }:
            self.send_error(403)
            return
        path = urlsplit(self.path).path
        if path == '/api/tracks':
            try:
                data = json.dumps(library(self.server.music_root), ensure_ascii=False).encode('utf-8')
            except OSError:
                self.send_error(500, 'Cannot read music directory')
                return
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            if not head:
                self.wfile.write(data)
            return
        if path in ('/', '/index.html'):
            target, mime = ROOT / 'index.html', 'text/html; charset=utf-8'
        elif path.startswith('/musics/'):
            root = self.server.music_root.resolve()
            try:
                relative = unquote(path[len('/musics/'):], errors='strict')
                parts = relative.split('/')
                if any(p in ('', '.', '..') or '\\' in p or ':' in p or '\x00' in p for p in parts):
                    raise ValueError('invalid path')
                candidate = root.joinpath(*parts)
                if candidate.is_symlink() or candidate.suffix.lower() != '.mp3':
                    raise ValueError('not a music file')
                target = candidate.resolve(strict=True)
                target.relative_to(root)
                if not target.is_file():
                    raise ValueError('not a file')
            except (OSError, RuntimeError, ValueError):
                self.send_error(404)
                return
            mime = 'audio/mpeg'
        else:
            self.send_error(404)
            return
        try:
            file = target.open('rb')
        except OSError:
            self.send_error(404)
            return
        with file:
            file.seek(0, 2)
            size = file.tell()
            start, end = 0, size - 1
            partial = bool(self.headers.get('Range'))
            if partial:
                try:
                    start, end = byte_range(self.headers['Range'], size)
                except ValueError:
                    self.send_response(416)
                    self.send_header('Content-Range', f'bytes */{size}')
                    self.send_header('Content-Length', '0')
                    self.end_headers()
                    return
            remaining = end - start + 1
            self.send_response(206 if partial else 200)
            self.send_header('Content-Type', mime)
            self.send_header('Content-Length', str(remaining))
            self.send_header('Accept-Ranges', 'bytes')
            self.send_header('Cache-Control', 'no-cache')
            self.send_header('X-Content-Type-Options', 'nosniff')
            if partial:
                self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
            self.end_headers()
            if head:
                return
            file.seek(start)
            try:
                while remaining:
                    chunk = file.read(min(remaining, 128 * 1024))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
            except (BrokenPipeError, ConnectionResetError):
                pass  # A seek or track change can cancel a browser request.


def make_server(port=0, music_root=MUSIC):
    music_root = Path(music_root)
    music_root.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(('127.0.0.1', port), Handler)
    server.music_root = music_root
    return server


def main():
    parser = argparse.ArgumentParser(description='MyMusicPlayer local MP3 player')
    parser.add_argument('--port', type=int, default=0)
    parser.add_argument('--no-browser', action='store_true')
    args = parser.parse_args()
    with make_server(args.port) as server:
        url = f'http://127.0.0.1:{server.server_port}/'
        print(f'MyMusicPlayer: {url}\nPasta de musicas: {MUSIC}\nMantenha esta janela aberta. Ctrl+C para sair.', flush=True)
        if not args.no_browser:
            threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
