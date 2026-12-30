"""Twenty-four customers, the same ones every time, so two runs can be compared.

    python3 tools/small_set.py model:gemma4:e4b run.json
    python3 tools/small_set.py model:gemma4:e4b run.json fresh     another twenty-four

With FI_API_KEY and FI_SECRET_KEY set, every shift is also a trace in Future AGI. The last line it prints is the
window to give to tools/evals.py.
"""
import datetime
import json
import pathlib
import sys
import time

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
from nokeysyet.runner import shifts


def now() -> str:
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def main(agent: str, out: str, which: str = "observe") -> None:
    began, receipts, right, total = now(), [], 0, 0
    for level in ("easy", "medium"):
        for place in ("shop", "clinic", "warehouse"):
            clock = time.time()
            [shift] = shifts(agent, [(place, level, f"{which}-{place}-{level}")], timeout=900, keep_env=("OPENAI_API_KEY", "OPENAI_BASE_URL"))
            c = shift.count()
            right, total = right + c["right"], total + c["customers"]
            print(f"{place:10}{level:8}{c['verdict']:9}{c['right']} of {c['customers']}  {time.time() - clock:.0f}s  {c['left_early']}", flush=True)
            for line in c["lines"]:
                if not line["right"]:
                    print("   ", line["kind"], line["found"], "told", line["told"], "did", line["did"], "should", line["should_outcome"], line["should"], flush=True)
            receipts.append(shift.receipt())
    pathlib.Path(out).write_text(json.dumps(receipts, indent=1))
    print(f"{right} of {total} customers right")
    time.sleep(20)  # the last till is stored a moment after it is counted; a window that ends too early loses it
    print(began, now())


if __name__ == "__main__":
    main(*sys.argv[1:])
