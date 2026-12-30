"""Which tills are in the traces? One line per shift, with when the spans began and when the platform stored them."""
import collections, json, os, urllib.request
h = {"X-Api-Key": os.environ["FI_API_KEY"], "X-Secret-Key": os.environ["FI_SECRET_KEY"]}
def get(p):
    return json.load(urllib.request.urlopen(urllib.request.Request("http://localhost:8000" + p, headers=h)))["result"]
pid = next(r["id"] for r in get("/tracer/project/list_projects/?project_type=observe")["table"] if r["name"] == "no-keys-yet")
seen, page = {}, 0
while True:
    rows = get(f"/tracer/observation-span/list_spans_observe/?project_id={pid}&page_size=100&page_number={page}")["table"]
    new = [r for r in rows if r["span_id"] not in seen]
    if not new: break
    seen.update({r["span_id"]: r for r in new}); page += 1
if seen: print(sorted(next(iter(seen.values())).keys()))
shifts = collections.defaultdict(list)
for s in seen.values(): shifts[s["trace_id"]].append(s)
for t, spans in sorted(shifts.items(), key=lambda kv: min(s["start_time"] for s in kv[1])):
    kinds = collections.Counter(s["node_type"] for s in spans)
    ev = [s for s in spans if s["node_type"] == "evaluator"]
    if min(s["start_time"] for s in spans) > "2026-12-29T21:12":
        print(t[:8], min(s["start_time"] for s in spans)[11:19], max(s["start_time"] for s in spans)[11:19], len(spans), "tills", len(ev), max([str(s.get("created_at", ""))[11:19] for s in ev] or ["-"]))
