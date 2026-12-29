#!/bin/bash
clear; cd /workspaces/no-keys-yet; git fetch -q origin main; rm -rf ~/code-probe; git worktree prune; git worktree add -f -q --detach ~/code-probe 5d2561c && cd ~/code-probe
python3 - <<'P'
import time
from nokeysyet.runner import shifts
t = time.time()
[s] = shifts("model:gemma4:e4b", [("clinic", "medium", "observe-clinic-medium")], timeout=900)
c = s.count()
print("PROBE", c["verdict"], c["right"], "of", c["customers"], f"{time.time() - t:.0f}s", c["left_early"])
for a in s.actions: print("  ", a["tool"], str(a["args"])[:110])
for l in c["lines"]: print(l["kind"], l["right"], l["found"], l["told"], l["did"])
P
