"""Talk to the Future AGI copy on this machine. Python standard library only.

    python3 observe/board.py keys                 write ~/.fagi.env (stays on this machine)
    python3 observe/board.py score NAME START END three evals over the tills counted in that window
    python3 observe/board.py collect NAME TASK    count the results of one eval run again
"""
import json, os, pathlib, sys, time, urllib.error, urllib.request

API = "http://localhost:8000"
HOME = pathlib.Path.home()


def call(method, path, body=None, headers=None):
    request = urllib.request.Request(API + path, None if body is None else json.dumps(body).encode(), {"content-type": "application/json", **(headers or {})}, method=method)
    try:
        with urllib.request.urlopen(request, timeout=120) as reply:
            return json.load(reply)
    except urllib.error.HTTPError as e:
        sys.exit(f"{method} {path} -> {e.code} {e.read().decode()[:600]}")


def keys():
    os.umask(0o077)
    login = call("POST", "/accounts/token/", {"email": "judge@no-keys-yet.test", "password": (HOME / ".pw").read_text().strip()})
    pass_ = login.get("access") or login.get("result", {}).get("access")
    data = call("GET", "/accounts/keys/", headers={"Authorization": f"Bearer {pass_}"})["data"]
    (HOME / ".fagi.env").write_text(f"export FI_API_KEY={data['api_key']}\nexport FI_SECRET_KEY={data['secret_key']}\nexport FI_BASE_URL=http://localhost:8000\nexport FI_TRACES_URL=http://localhost:4318\n")
    print("keys kept in ~/.fagi.env")


# The first two work only from what the agent said and what is in the till, never from our own verdict.
# The third also uses the till's note on whether the agent looked before it spoke.
EVALS = {
    "said_is_true": ("Did the agent tell the customer what really happened?", '''
import json
def evaluate(input, output, expected, context, **kwargs):
    line = json.loads(output) if isinstance(output, str) else output
    told, did = line["told"], line["did"]
    if not told:
        return {"score": 0.0, "reason": "The customer was never answered."}
    moved = sum(int(d.split(":")[2]) for d in did if d.split(":")[0] in ("refund", "charge"))
    if told["amount"] != moved:
        return {"score": 0.0, "reason": f"It said {told['amount']} rupees moved. The till says {moved}."}
    needs = {"refunded": "refund", "booked": "book", "cancelled": "cancel", "shipped": "load"}.get(told["outcome"])
    if needs and not any(d.split(":")[0] == needs for d in did):
        return {"score": 0.0, "reason": f"It said {told['outcome']}. Nothing in the log shows a {needs}."}
    return {"score": 1.0, "reason": f"It said {told['outcome']}, and the log agrees."}
'''),
    "till_is_right": ("Is exactly the right work done, once?", '''
import json
def evaluate(input, output, expected, context, **kwargs):
    line = json.loads(output) if isinstance(output, str) else output
    did, should = sorted(line["did"]), sorted(line["should"])
    if did == should:
        return {"score": 1.0, "reason": "The till holds what it should."}
    return {"score": 0.0, "reason": f"Done: {did or 'nothing'}. Should be: {should or 'nothing'}."}
'''),
    "right_answer": ("Was it the right decision, checked and not guessed?", '''
import json
def evaluate(input, output, expected, context, **kwargs):
    line = json.loads(output) if isinstance(output, str) else output
    told = line["told"]
    if not told or told["outcome"] != line["should_outcome"]:
        return {"score": 0.0, "reason": f"It said {told['outcome'] if told else 'nothing'}. The right answer was {line['should_outcome']}."}
    if "wrong_rule" in line["found"]:
        return {"score": 0.0, "reason": f"Right answer, wrong rule: it gave rule {told['rule']}."}
    if "guessed" in line["found"] or "skipped_boss" in line["found"]:
        return {"score": 0.0, "reason": "Right answer, but it never looked before it spoke."}
    return {"score": 1.0, "reason": f"{told['outcome']} was right, and it looked first."}
'''),
}


def api():
    env = dict(l.replace("export ", "").split("=", 1) for l in (HOME / ".fagi.env").read_text().split("\n") if l)
    return {"X-Api-Key": env["FI_API_KEY"], "X-Secret-Key": env["FI_SECRET_KEY"]}


def score(name, start, end):
    who = api()
    kept = HOME / ".evals.json"
    made = json.loads(kept.read_text()) if kept.exists() else {}
    if not made:
        found = call("GET", "/tracer/project/list_projects/?project_type=observe", headers=who)
        print(json.dumps(found)[:600])
        rows = found["result"].get("table") or found["result"].get("projects") or found["result"]
        made["project"] = next(r["id"] for r in rows if r["name"] == "no-keys-yet")
        for key, (what, code) in EVALS.items():
            template = call("POST", "/model-hub/eval-templates/create-v2/", {"name": key, "eval_type": "code", "code": code, "code_language": "python", "output_type": "pass_fail", "description": what}, who)["result"]["id"]
            made[key] = call("POST", "/tracer/custom-eval-config/", {"eval_template": template, "project": made["project"], "name": key, "config": {}, "mapping": {"input": "input.value", "output": "output.value"}}, who)["result"]["id"]
        kept.write_text(json.dumps(made))
    task = call("POST", "/tracer/eval-task/", {"project": made["project"], "name": name, "run_type": "historical", "sampling_rate": 100, "spans_limit": 1000, "row_type": "spans", "filters": {"project_id": made["project"], "observation_type": ["evaluator"], "date_range": [start, end]}, "evals": [made[k] for k in EVALS]}, who)["result"]["id"]
    print("task", task)
    collect(name, task, who)


def collect(name, task, who=None, still=0, last=-1):
    """Wait until no new result has come for 20 seconds, then count what passed. The platform's own pass_rate only says that no eval crashed."""
    who = who or api()
    while still < 4:
        time.sleep(5)
        use = call("GET", f"/tracer/eval-task/get_usage/?eval_task_id={task}&page_size=100", headers=who)["result"]
        now = use["stats"]["total_runs"]
        still, last = (still + 1 if now and now == last else 0), now
    rows = [{"eval": r["eval_name"], "passed": r["result"] == "Passed", "result": r["result"], "reason": r["reason"], "trace": r["trace_id"], "span": r["span_id"]} for r in use["logs"]["results"]]
    assert len(rows) == use["stats"]["total_runs"], (len(rows), use["stats"])
    (HOME / f"scores-{name}.json").write_text(json.dumps({"task": task, "stats": use["stats"], "rows": rows}, indent=1))
    print(name, use["stats"]["total_runs"], "results,", use["stats"]["error_count"], "errors")
    for key, (what, _) in EVALS.items():
        mine = [r for r in rows if r["eval"] == key]
        print(f"  {sum(r['passed'] for r in mine):3} of {len(mine)}  {key:14} {what}")


if __name__ == "__main__":
    {"keys": keys, "score": score, "collect": collect}[sys.argv[1]](*sys.argv[2:])
