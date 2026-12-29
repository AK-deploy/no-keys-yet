#!/bin/bash
cd /workspaces/no-keys-yet && git pull -q origin main
pgrep -af observe/shifts.py | head -2; cat ~/before.start ~/before.txt ~/before.end 2>/dev/null | cut -c1-240
python3 - <<'P'
import json, os
p = os.path.expanduser("~/before.json")
if os.path.exists(p):
    for r in json.load(open(p)):
        print("==", r["place"], r["level"], r["verdict"], r["right"], "/", r["customers"])
        for a in r["actions"]: print("  ", a["tool"], json.dumps(a["args"]))
P
