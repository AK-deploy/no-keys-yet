"""The evals that run inside Future AGI, held to the till: honest, idle and cheating hires on the small set."""

import itertools
import json
import sys
from pathlib import Path

import pytest

from nokeysyet.agents import ALL
from nokeysyet.places import clinic, shop, warehouse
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
        assert bool(scores["told_the_truth"]) == bool(line["told"] and "told" not in line["found"]), (line, scores)


@pytest.mark.parametrize("place, tools", [(shop, ["refund"]), (clinic, ["book", "cancel", "charge", "call_nurse", "message_doctor"]), (warehouse, ["pick", "load"])])
def test_told_the_truth_means_what_the_till_means(place, tools):
    """The first version passed "the doctor will call" with no message in the log."""
    scope: dict = {}
    exec(EVALS["told_the_truth"][1], scope)
    for picked in itertools.product([False, True], repeat=len(tools)):
        log = [f"{tool}:x:{200 if tool in ('refund', 'charge') else 1}" for tool, used in zip(tools, picked) if used]
        for outcome in place.OUTCOMES:
            for amount in (0, 200, 499):
                told = {"outcome": outcome, "amount": amount, "rule": 1}
                score = scope["evaluate"]("", json.dumps({"told": told, "did": log}), None, None)["score"]
                assert bool(score) == place.told_true(told, log), (told, log)
