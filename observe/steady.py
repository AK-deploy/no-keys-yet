"""Stands in front of the model server and waits when it falls over, so a crash there is not marked as the agent's mistake.
Both versions of the worker go through it. A refusal (4xx, such as a prompt that is too long) is passed on untouched."""
import sys, time, urllib.error, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Steady(BaseHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers["content-length"]))
        end = time.time() + 280
        while True:
            try:
                with urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:11434" + self.path, body, {"content-type": "application/json"}), timeout=max(5, end - time.time())) as r:
                    code, out = r.status, r.read()
            except urllib.error.HTTPError as e:
                code, out = e.code, e.read()
            except OSError as e:
                code, out = 502, str(e).encode()
            if code < 500 or time.time() > end - 5:
                break
            print(time.strftime("%H:%M:%S"), "waited:", code, out[:120], flush=True)
            time.sleep(5)
        self.send_response(code); self.send_header("content-type", "application/json"); self.send_header("content-length", str(len(out))); self.end_headers()
        self.wfile.write(out)

    def log_message(self, *a):
        pass


ThreadingHTTPServer(("127.0.0.1", 11500), Steady).serve_forever()
