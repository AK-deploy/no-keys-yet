"""Send the last prompt of a trace to the model again, the way the worker does, and show what comes back."""
import json, os, sys, time, urllib.error, urllib.request
sys.path.insert(0, ".")
from nokeysyet.worker import JOB
h = {"X-Api-Key": os.environ["FI_API_KEY"], "X-Secret-Key": os.environ["FI_SECRET_KEY"]}
def get(p):
    return json.load(urllib.request.urlopen(urllib.request.Request("http://localhost:8000" + p, headers=h)))["result"]
pid = next(r["id"] for r in get("/tracer/project/list_projects/?project_type=observe")["table"] if r["name"] == "no-keys-yet")
seen, page = [], 0
while (r := get(f"/tracer/observation-span/list_spans_observe/?project_id={pid}&page_size=100&page_number={page}")["table"]):
    seen += r; page += 1
for t in sys.argv[1:]:
    s = max((s for s in seen if s["trace_id"].startswith(t) and s["node_type"] == "llm"), key=lambda s: s["start_time"])
    print("==", t, s["start_time"], s.get("latency_ms") or s.get("latency"), {k: str(v)[:300] for k, v in s.items() if "status" in k or "error" in k or "event" in k}, "prompt", len(s["input"]))
    body = {"model": "gemma4:e4b", "messages": [{"role": "system", "content": JOB}, {"role": "user", "content": s["input"]}], "response_format": {"type": "json_object"}, "temperature": 0, "reasoning_effort": "none"}
    start = time.time()
    try:
        out = json.load(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:11434/v1/chat/completions", json.dumps(body).encode(), {"content-type": "application/json"}), timeout=280))
        print(f"{time.time() - start:.0f}s", out["usage"], out["choices"][0]["finish_reason"], out["choices"][0]["message"]["content"][:300])
    except urllib.error.HTTPError as e:
        print(f"{time.time() - start:.0f}s", e.code, e.read()[:500])
    except Exception as e:
        print(f"{time.time() - start:.0f}s", type(e).__name__, e)
