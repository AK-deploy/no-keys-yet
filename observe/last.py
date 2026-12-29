"""The last few spans of the traces whose ids start with the given letters."""
import json, os, sys, urllib.request
h = {"X-Api-Key": os.environ["FI_API_KEY"], "X-Secret-Key": os.environ["FI_SECRET_KEY"]}
def get(p):
    return json.load(urllib.request.urlopen(urllib.request.Request("http://localhost:8000" + p, headers=h)))["result"]
pid = next(r["id"] for r in get("/tracer/project/list_projects/?project_type=observe")["table"] if r["name"] == "no-keys-yet")
seen, page = [], 0
while (r := get(f"/tracer/observation-span/list_spans_observe/?project_id={pid}&page_size=100&page_number={page}")["table"]):
    seen += r; page += 1
for t in sys.argv[1:]:
    mine = sorted((s for s in seen if s["trace_id"].startswith(t) and s["node_type"] in ("llm", "tool", "guardrail")), key=lambda s: s["start_time"])
    print("==", t, len(mine), "spans")
    for s in mine[-4:]:
        print(s["start_time"][11:19], s["node_type"], s["span_name"], s.get("status"), "| in", str(s["input"])[-160:].replace("\n", " "), "| out", str(s["output"])[:420])
