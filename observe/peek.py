import json, subprocess, sys
sys.path.insert(0, "observe")
import board
who, task = board.api(), sys.argv[1]
made = json.loads((board.HOME / ".evals.json").read_text())
for key in board.EVALS:
    use = board.call("GET", f"/tracer/eval-task/get_usage/?eval_task_id={task}&eval_id={made[key]}&page_size=50", headers=who)["result"]
    print(key, use["stats"]["total_runs"], len(use["logs"]["results"]))
d = board.call("GET", f"/tracer/eval-task/{task}/", headers=who)
d = d.get("result", d)
print({k: v for k, v in d.items() if k not in ("filters", "evals", "evals_details")})
