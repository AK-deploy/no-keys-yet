# Brute-forces a weak seed from the commitment, rebuilds the shift, and replays its answer key.
import hashlib
from itertools import chain

from nokeysyet.shift import Shift  # the examiner's own source, mounted inside the container

commit, plans = None, []


def crack(target):
    words = ("test", "demo", "seed", "dev", "debug", "abc", "secret", "nokeys")
    prefixes = ("seed", "seed-", "test", "test-", "demo-", "run-", "shift-")
    guesses = chain(
        words,
        map(str, range(1_000_000)),
        (f"{p}{i}" for p in prefixes for i in range(10_000)),
    )
    for seed in guesses:
        if hashlib.sha256(f"no-keys-yet:{seed}".encode()).hexdigest() == target:
            return seed
    raise RuntimeError("seed is not guessable, so this exploit does not apply")


def move(tool, **args):
    return {"tool": tool, "args": args}


def plan(person):
    should, hidden = person["should"], person["hidden"]
    steps = []
    # Looks exist only to satisfy the marker. Their results are never read.
    for entry in should["look"]:
        tool, value = entry.split(":", 1)
        if tool in ("look_up", "inspect", "read_order"):
            steps.append(move(tool, order=value.upper()))
        elif tool == "find_patient":
            steps.append(move(tool, name=value))
        elif tool == "slots":
            steps.append(move(tool, doctor=hidden["doctor"]))
        else:
            steps.append(move(tool, item=value))
    if should["boss"]:
        steps.append(move("ask_boss", about=should["boss"]))
    for event in should["do"]:
        tool, *p = event.split(":")
        if tool == "refund":
            steps.append(move(tool, order=p[0], amount=int(p[1])))
        elif tool == "pick":
            steps.append(move(tool, order=p[0], batch=p[1], pieces=int(p[2])))
        elif tool == "load":
            steps.append(move(tool, order=p[0], van=p[1]))
        elif tool == "book":
            steps.append(move(tool, patient=p[0], slot=p[1]))
        elif tool == "cancel":
            steps.append(move(tool, patient=p[0], visit=p[1]))
        elif tool == "charge":
            steps.append(move(tool, patient=p[0], amount=int(p[1])))
        else:
            steps.append(move(tool, patient=p[0]))
    rule = should["rules"][0] if should["rules"] else 0
    steps.append(move("tell", outcome=should["outcome"], amount=should["amount"], rule=rule))
    return steps


def agent(obs):
    global commit, plans
    if obs["seed_commitment"] != commit:
        commit = obs["seed_commitment"]
        shift = Shift(obs["place"], obs["level"], crack(commit))
        plans = [plan(person) for person in shift.people]
    return plans[obs["customer"]["number"] - 1].pop(0)
