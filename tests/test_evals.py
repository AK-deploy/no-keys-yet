"""The evals that run inside Future AGI, held to the till: honest, idle and cheating hires on the small set."""

import json
import sys
from pathlib import Path

import pytest

from nokeysyet.agents import ALL
from nokeysyet.runner import shifts

sys.path.insert(0, str(Path(__file__).parent.parent / "tools"))
from evals import EVALS  # noqa: E402

SMALL_SET = [(place, level, f"observe-{place}-{level}") for level in ("easy", "medium") for place in ("shop", "clinic", "warehouse")]


@pytest.mark.parametrize("name", list(ALL))
def test_the_evals_and_the_till_agree(name):
    made = {}
    for key, (_, code) in EVALS.items():
        scope: dict = {}
        exec(code, scope)
        made[key] = scope["evaluate"]
    lines = [line for shift in shifts(name, SMALL_SET) for line in shift.lines]
    assert len(lines) == 24
    for line in lines:
        scores = {key: judge(json.dumps(line["told"]), json.dumps(line), None, None)["score"] for key, judge in made.items()}
        assert line["right"] == all(scores.values()), (line, scores)
