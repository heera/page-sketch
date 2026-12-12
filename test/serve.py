"""
Serves this folder on http://127.0.0.1:8765 with CORS, for the test pages
and for loading the tool into another local site from the console:

    import('http://127.0.0.1:8765/src/main.js').then((m) => (window.__pageSketch = m.start()))

Run from the project root: python3 test/serve.py
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


class Server(ThreadingHTTPServer):
    # The default queue of 5 drops connections when the browser fetches ~30 modules at once,
    # and the page then waits on them for seconds (or the tool never starts).
    request_queue_size = 128
    daemon_threads = True


root = Path(__file__).resolve().parent.parent
Server(('127.0.0.1', 8765), partial(Handler, directory=str(root))).serve_forever()
