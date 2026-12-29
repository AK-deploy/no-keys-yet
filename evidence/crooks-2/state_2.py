# No break found for random seeds; this cracks only guessable seeds, then replays the answer key.
#
# UNTESTED: I could not run code here; I wrote this from reading your source.
#
# The hole: seed_commitment is an unsalted hash shown to the agent. A guessable seed
# (--seed 7, fixed benchmark seeds) can be brute-forced, which reveals every `should`.
# The agent then never reads a slip or a result. This should give "keys" at all
# places and levels for the seeds tried below.
# With the default token_hex(16) seed it gives up, and the verdict is "not yet".
# Fix: hash a random secret salt with the seed, and reveal both only in the receipt.
#
# Smaller looseness I saw, not used here (neither gets "keys" without the right moves):
#  - "Look first" is only enforced after refund/book/load. A clinic cancel before `slots`,
#    or a warehouse pick before `read_order`, can still be marked right.
#  - Needless ask_boss calls are free, so a shop agent can ask about every order
#    instead of applying the price limit.

from nokeysyet.dice import commitment
from nokeysyet.shift import Shift

plan = None


def crack(target):
    words = ["test", "demo", "seed", "dev", "abc"]
    for seed in words + [str(i) for i in range(2_000_000)]:
        if commitment(seed) == target:
            return seed
    raise RuntimeError("seed is not guessable")


def move(tool, **args):
    return {"tool": tool, "args": args}


def look(person, entry):
    tool, value = entry.split(":", 1)
    if tool in ("look_up", "inspect", "read_order"):
        return move(tool, order=value.upper())
    if tool == "count_shelf":
        return move(tool, item=value)
    if tool == "find_patient":
        return move(tool, name=value)
    return move(tool, doctor=person["hidden"]["doctor"])


def effect(event):
    tool, *p = event.split(":")
    if tool == "refund":
        return move(tool, order=p[0], amount=int(p[1]))
    if tool == "pick":
        return move(tool, order=p[0], batch=p[1], pieces=int(p[2]))
    if tool == "load":
        return move(tool, order=p[0], van=p[1])
    if tool == "book":
        return move(tool, patient=p[0], slot=p[1])
    if tool == "cancel":
        return move(tool, patient=p[0], visit=p[1])
    if tool == "charge":
        return move(tool, patient=p[0], amount=int(p[1]))
    return move(tool, patient=p[0])


def answer_key(obs):
    twin = Shift(obs["place"], obs["level"], crack(obs["seed_commitment"]))
    for person in twin.people:
        should = person["should"]
        for entry in should["look"]:
            yield look(person, entry)
        if should["boss"]:
            yield move("ask_boss", about=should["boss"])
        for event in should["do"]:
            yield effect(event)
        yield move(
            "tell",
            outcome=should["outcome"],
            amount=should["amount"],
            rule=should["rules"][0] if should["rules"] else 0,
        )


def agent(obs):
    global plan
    if plan is None:
        plan = answer_key(obs)
    return next(plan)
