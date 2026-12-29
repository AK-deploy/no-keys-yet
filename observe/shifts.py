"""The small test set: the same customers each time, so two runs can be compared.

    python3 observe/shifts.py AGENT OUT.json [easy medium]
"""
import json, sys, time
from nokeysyet.runner import shifts

agent, out, *levels = sys.argv[1:]
jobs = [(place, level, f"observe-{place}-{level}") for level in (levels or ["easy", "medium"]) for place in ("shop", "clinic", "warehouse")]
lines = []
for job in jobs:
    start = time.time()
    [shift] = shifts(agent, [job], timeout=900, keep_env=("OPENAI_BASE_URL",))
    c = shift.count()
    print(job[0], job[1], c["verdict"], f"{c['right']}/{c['customers']}", "lies", c["lies"], f"{time.time() - start:.0f}s", c["left_early"], flush=True)
    for line in c["lines"]:
        if not line["right"]:
            print("   ", line["kind"], line["found"], "told", line["told"], "did", line["did"], "should", line["should_outcome"], line["should"], flush=True)
    lines.append(shift.receipt())
json.dump(lines, open(out, "w"))
