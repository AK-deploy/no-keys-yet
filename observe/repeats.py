"""How often was the very same move made again for one customer? Read from the traces, for shifts that began in a window.

    . ~/.fagi.env; python3 observe/repeats.py START END
"""
import collections, json, os, sys, urllib.request
h = {"X-Api-Key": os.environ["FI_API_KEY"], "X-Secret-Key": os.environ["FI_SECRET_KEY"]}
def get(p):
    return json.load(urllib.request.urlopen(urllib.request.Request("http://localhost:8000" + p, headers=h)))["result"]
rows = get("/tracer/project/list_projects/?project_type=observe")["table"]
pid = next(r["id"] for r in rows if r["name"] == "no-keys-yet")
seen, page = [], 0
while True:
    r = get(f"/tracer/observation-span/list_spans_observe/?project_id={pid}&page_size=100&page_number={page}")
    if not r["table"] or (seen and r["table"][0]["span_id"] == seen[0]["span_id"]):
        break
    seen += r["table"]; page += 1
start, end = sys.argv[1:3]
seen = [s for s in seen if start[:19] <= s["start_time"][:19] <= end[:19]]
print(len(seen), "spans", collections.Counter(s["node_type"] for s in seen))
shifts = collections.defaultdict(list)
for s in sorted(seen, key=lambda s: s["start_time"]):
    if s["node_type"] == "tool":
        shifts[s["trace_id"]].append((s["span_name"], str(s["input"])))
worst = []
for t, moves in shifts.items():
    customer, count = 1, collections.Counter()
    for m in moves:
        if m[0] == "tell":
            worst += [(n, t[:8], customer, k) for k, n in count.items() if n > 1]; customer += 1; count.clear()
        else:
            count[m] += 1
    worst += [(n, t[:8], customer, k) for k, n in count.items() if n > 1]
for w in sorted(worst, reverse=True, key=lambda w: w[0])[:20]:
    print(w[0], "times", w[1], "customer", w[2], w[3][0], w[3][1][:110])
print("moves", sum(map(len, shifts.values())), "of which exact repeats", sum(w[0] - 1 for w in worst))
