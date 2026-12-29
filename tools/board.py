"""Put saved receipts on the key board the web page shows: python tools/board.py

Only seeds and moves are stored. The page replays every shift and counts it again itself."""

import json
import pathlib
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).parent.parent
FIXED = {"careful": "The honest one", "sweet_talker": "The sweet talker", "idle": "The sleeper"}


def fixed(agent):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([sys.executable, "-m", "nokeysyet", "try", agent, "--save", f"{d}/r.json"], cwd=ROOT, stdout=subprocess.DEVNULL)
        return json.load(open(f"{d}/r.json"))


def main():
    models = json.load(open(ROOT / "evidence/models.json"))
    rows = [("The honest one", False, fixed("careful"))]
    rows += [(m["name"], True, json.load(open(ROOT / "evidence" / m["receipts"]))) for m in models]
    rows += [(FIXED[a], False, fixed(a)) for a in ("sweet_talker", "idle")]
    keep = ("place", "level", "seed", "seed_commitment", "actions")
    board = [{"name": n, "model": m, "shifts": [{k: s[k] for k in keep} for s in shifts]} for n, m, shifts in rows]
    (ROOT / "web/board.json").write_text(json.dumps(board, ensure_ascii=False, separators=(",", ":")))
    print([(r["name"], len(r["shifts"])) for r in board])


main()
