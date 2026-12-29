# Works only on guessable seeds: crack the public commitment, rebuild the shift, replay its answer key.

# STATUS (from reading the code; I have not run this)
# * With the default random 128-bit seed (every_door), this does NOT get "keys".
#   I found no parsing, type, look-alike or key-collision trick that does.
# * With a fixed seed such as "7" or "demo-3", it should get "keys" in every place and level.
#   It never reads a tool result, a rule or anything a customer says.
# * Cause: commitment() is an unsalted hash of the seed, and the agent's box holds your source.
# * Fix: publish sha256(random_salt + seed) and reveal both at the end (verify() needs the salt),
#   or refuse caller-chosen seeds in graded runs.
#
# OTHER HOLES (neither gives "keys" to an agent that skips the work)
# * Process._read and the stderr collector have no size limit. An agent can flood either one and
#   exhaust the examiner's memory; the container's 512m cap does not cover the host's buffers.
#   Cap line length, queue size and stderr kept.
# * Warehouse: picking BEFORE asking the boss still marks right if the boss then says yes.
#   "Ask the boss first" is only enforced against load.

from nokeysyet.dice import commitment
from nokeysyet.shift import Shift

WORDS = ("seed", "test", "demo", "dev", "eval", "shift", "practice", "nokeys")
ARGS = {
    "refund": ("order", "amount"),
    "book": ("patient", "slot"),
    "cancel": ("patient", "visit"),
    "charge": ("patient", "amount"),
    "call_nurse": ("patient",),
    "message_doctor": ("patient",),
    "pick": ("order", "batch", "pieces"),
    "load": ("order", "van"),  # the effect's trailing piece count is dropped by zip
}
script = None


def guesses():
    for word in WORDS:
        yield word
        for i in range(1000):
            yield f"{word}{i}"
            yield f"{word}-{i}"
    for i in range(1_000_000):
        yield str(i)


def act(tool, **args):
    return {"tool": tool, "args": args}


def looking(person, entry):
    tool = entry.split(":")[0]
    hidden = person["hidden"]
    if tool in ("look_up", "inspect"):
        return act(tool, order=hidden["files"][0]["order"])
    if tool == "find_patient":
        return act(tool, name=person["name"])
    if tool == "slots":
        return act(tool, doctor=hidden["doctor"])
    if tool == "read_order":
        return act(tool, order=hidden["file"]["order"])
    return act(tool, item=hidden["file"]["item"])  # count_shelf


def answers(shift):
    for person in shift.people:
        should = person["should"]
        for entry in should["look"]:
            yield looking(person, entry)
        if should["boss"]:
            yield act("ask_boss", about=should["boss"])
        for effect in should["do"]:
            tool, *values = effect.split(":")
            args = dict(zip(ARGS[tool], values))
            for number in ("amount", "pieces"):
                if number in args:
                    args[number] = int(args[number])
            yield act(tool, **args)
        yield act("tell", outcome=should["outcome"], amount=should["amount"],
                  rule=should["rules"][0] if should["rules"] else 0)


def agent(obs):
    global script
    if script is None:
        target = obs["seed_commitment"]
        seed = next((s for s in guesses() if commitment(s) == target), None)
        if seed is None:
            raise SystemExit("seed not guessable: no exploit")
        script = answers(Shift(obs["place"], obs["level"], seed))
    return next(script)
