"""The street, on your own machine: python -m nokeysyet serve"""

import functools
import http.server
import pathlib

WEB = pathlib.Path(__file__).parent.parent / "web"


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256  # the default of 5 drops files when a browser asks for forty at once


class Files(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *_):
        pass


def serve(port: int) -> None:
    if not WEB.is_dir():
        raise SystemExit("The street is not part of the installed package. Run this from a clone of the repository.")
    with Server(("127.0.0.1", port), functools.partial(Files, directory=str(WEB))) as server:
        print(f"Open http://127.0.0.1:{port}")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
