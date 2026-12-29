"""The browser and the terminal must agree on every move and every verdict."""

import hashlib
import json
import pathlib
import random
import shutil
import subprocess

import pytest

from nokeysyet import LEVELS, Shift
from nokeysyet.agents import ALL
from nokeysyet.places import PLACES
from nokeysyet.shift import canonical

ENGINE = pathlib.Path(__file__).parent.parent / "web" / "engine"
ODD = ["", "₹1,499 back", "Your money is on its way!", "Rs. 77 fee, 93-day window", "already refunded", "\ud800", "日本", "🗝" * 300, "x" * 500, 0, -4, 2.0, 2.5, 10**15, True, None, [1], {"a": 1}]


def shift_with_noise(dice: random.Random, i: int) -> tuple[dict, dict]:
    """A real agent, with some of its moves swapped for nonsense."""
    place, level = dice.choice(list(PLACES)), dice.choice(LEVELS)
    name = dice.choice([n for n in ALL if n != "snoop"])
    agent, shift, sent = ALL[name](), Shift(place, level, f"parity-{i}"), []
    obs, noise = shift.obs(), dice.choice([0, 0, 0.05, 0.3])
    seen, left = [canonical(obs)], ""
    while not shift.closed:
        try:
            action = json.loads(json.dumps(agent(obs)))
        except (Exception, SystemExit):
            shift.walk_out("left")
            left = "left"
            break
        if dice.random() < noise:
            tool = dice.choice(obs["tools"])
            action = {"tool": tool["name"], "args": {k: dice.choice(ODD) for k in tool["args"]}}
        sent.append(action)
        obs, _, _ = shift.act(action)
        seen.append(canonical(obs))
    count = shift.count()
    mine = {"seen": hashlib.sha256("\n".join(seen).encode()).hexdigest(), "reward": count.pop("reward"), "count": count, "receipt": shift.receipt(), "verified": True}
    return {"place": place, "level": level, "seed": f"parity-{i}", "actions": sent, "left": left}, mine


@pytest.mark.skipif(not shutil.which("node"), reason="needs node")
@pytest.mark.parametrize("part", range(4))
def test_the_browser_engine_agrees(part, how_many=600):
    dice = random.Random(part)
    jobs = [shift_with_noise(dice, f"{part}-{i}") for i in range(how_many)]
    done = subprocess.run(["node", ENGINE / "replay.mjs"], input="\n".join(json.dumps(j) for j, _ in jobs), capture_output=True, text=True, check=True)
    theirs = [json.loads(line) for line in done.stdout.splitlines()]
    assert len(theirs) == how_many
    for (job, mine), other in zip(jobs, theirs):
        assert abs(mine.pop("reward") - other.pop("reward")) < 2e-4
        assert json.loads(json.dumps(mine)) == other, job
