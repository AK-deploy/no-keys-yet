"""Print the newest spans of the project, oldest first: what the trace view shows, as text."""
import json, os, sys, urllib.request
h = {"X-Api-Key": os.environ["FI_API_KEY"], "X-Secret-Key": os.environ["FI_SECRET_KEY"]}
def get(p):
    return json.load(urllib.request.urlopen(urllib.request.Request("http://localhost:8000" + p, headers=h)))
rows = get("/tracer/project/list_projects/?project_type=observe")["result"]["table"]
pid = next(r["id"] for r in rows if r["name"] == "no-keys-yet")
r = get(f"/tracer/observation-span/list_spans_observe/?project_id={pid}&page_size={sys.argv[1]}")["result"]["table"]
for s in sorted(r, key=lambda s: s["start_time"]):
    if s["span_name"] == "customer turn":
        continue
    what = s["output"] if s["node_type"] != "tool" else f"{s['input']} -> {s['output']}"
    print(s["start_time"][14:19], s["node_type"][:5], s["span_name"][:22], "|", str(what)[:int(sys.argv[2])].replace("\n", " "))
