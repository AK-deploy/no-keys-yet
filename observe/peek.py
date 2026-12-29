"""What does the platform hand back for an eval task? Shape only, then a tally."""
import collections, json, sys
sys.path.insert(0, "observe")
import board
task = sys.argv[1]
use = board.call("GET", f"/tracer/eval-task/get_usage/?eval_task_id={task}&page_size=100", headers=board.api())["result"]
print({k: (type(v).__name__, len(v) if hasattr(v, "__len__") else v) for k, v in use.items()})
print(json.dumps(use["stats"]))
for k, v in use.items():
    if k != "stats":
        print(k, json.dumps(v)[:1500])
