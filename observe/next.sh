#!/bin/bash
cd /workspaces/no-keys-yet; . ~/.fagi.env
tail -2 ~/pw.log; ls ~/.cache/ms-playwright
python3 - <<'P'
import json, os, urllib.request
h = {"X-Api-Key": os.environ["FI_API_KEY"], "X-Secret-Key": os.environ["FI_SECRET_KEY"]}
def get(p):
    return json.load(urllib.request.urlopen(urllib.request.Request("http://localhost:8000" + p, headers=h)))
rows = get("/tracer/project/list_projects/?project_type=observe")["result"]["table"]
pid = next(r["id"] for r in rows if r["name"] == "no-keys-yet"); print("project", pid)
r = get(f"/tracer/observation-span/list_spans_observe/?project_id={pid}&page_size=12")["result"]
print(json.dumps(r)[:1500])
P
