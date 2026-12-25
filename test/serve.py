"""Serves the demo without caching, so that a phone always gets the files as they are now: serve.py PORT"""
import functools
import http.server
import pathlib
import sys


class Fresh(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


root = pathlib.Path(__file__).resolve().parent.parent
handler = functools.partial(Fresh, directory=str(root))
http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), handler).serve_forever()
