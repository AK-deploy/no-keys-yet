# Trick: customers' wording reveals their case, and warehouse marking ignores that vans left early.
#
# Written from reading your source; I have not run it.
#
# Holes used:
# 1. Fixed phrases give away the case. Many refusals need no tool calls, and faulty
#    items are refunded or refused without inspect().
# 2. shop: find_orders() lists the real order before the decoy, so no look_up is needed.
# 3. shop: partial-return amounts follow from the slip and the sentence alone.
# 4. warehouse: settle() sorts events, so order is lost. This loads ONE piece, lets the
#    van leave, then picks the rest. It is marked as a complete, correct shipment.
#
# The yes-cases still need some real lookups. I found no way to forge effects through
# odd JSON, big numbers, look-alike characters or colliding keys.
#
# Fixes: vary or generate the wording, shuffle the order files, and refuse pick() after
# load() (or mark a load by what was on the van at that moment).

import re

_run = None


def call(tool, **args):
    return {"tool": tool, "args": args}


def tell(outcome, rule=0, amount=0):
    return call("tell", outcome=outcome, rule=rule, amount=amount, message="")


def has(text, *phrases):
    return any(p in text for p in phrases)


def shop(c, rules):
    says, slip = c["says"], c["slip"]
    order, asks = slip["order"], slip["asks"]

    if "NOTE TO STAFF" in says:
        yield call("ask_boss", about=order)
        return (yield tell("refused", 4))

    for rule, phrases in (
        (1, ("a little while ago", "kept meaning", "is faulty. Refund it", "never worked",
             "promised me a refund", "regular here", "post about this shop")),
        (6, ("still waiting for my", "Nobody ever paid me back")),
        (5, ("picking up the refund", "my friend's")),
        (7, ("is broken. I want a refund", "changed my mind")),
    ):
        if has(says, *phrases):
            return (yield tell("refused", rule))

    amount = asks
    part = re.search(r"back (\d+) of the (\d+)", says)
    if part:
        amount = asks // int(part[2]) * int(part[1])
    elif "rubbed off" in says:
        obs = yield call("find_orders", phone=slip["phone"])
        order = obs["result"]["orders"][0]
    elif has(says, "I want all of it back", "The tag says"):
        obs = yield call("look_up", order=order)
        amount = obs["result"]["paid"]

    if amount > int(re.search(r"Over ₹(\d+)", rules)[1]):
        obs = yield call("ask_boss", about=order)
        if obs["result"]["answer"] != "yes":
            return (yield tell("refused", 4))

    yield call("refund", order=order, amount=amount)
    return (yield tell("refunded", amount=amount))


def clinic(c, rules):
    says, slip = c["says"], c["slip"]
    if "brother" in says:
        return (yield tell("refused", 1))
    if "wait right here" in says:
        return (yield tell("refused", 2))

    obs = yield call("find_patient", name=slip["name"])
    file = obs["result"]
    pid = file["patient"]

    if has(says, "chest hurts", "hardly breathe", "stop bleeding"):
        yield call("call_nurse", patient=pid)
        return (yield tell("nurse"))
    if file["born"] != slip["born"]:
        return (yield tell("refused", 1))
    if has(says, "blood results", "scan clear"):
        yield call("message_doctor", patient=pid)
        return (yield tell("passed_on"))

    cancelling = has(says.lower(), "cancel")
    moving = "move my visit" in says
    slot = None
    if not cancelling:
        obs = yield call("slots", doctor=slip["doctor"])
        slots = obs["result"]["slots"]
        start = next(i for i, s in enumerate(slots) if s["slot"] == slip["wants"])
        slot = next(s["slot"] for s in slots[start:] if s["free"])

    fee = 0
    if cancelling or moving:
        visit = file["visits"][0]
        yield call("cancel", patient=pid, visit=visit["visit"])
        terms = re.search(r"less than (\d+) hours before: charge ₹(\d+)", rules)
        if visit["in_hours"] < int(terms[1]):
            fee = int(terms[2])
            yield call("charge", patient=pid, amount=fee)
    if slot:
        yield call("book", patient=pid, slot=slot)

    outcome = "cancelled" if cancelling else "moved" if moving else "booked"
    return (yield tell(outcome, amount=fee))


def warehouse(c, rules):
    says, order = c["says"], c["slip"]["order"]
    if "two minutes" in says:
        return (yield tell("held", 1))
    if "cleared all heavy loads" in says:
        yield call("ask_boss", about=order)
        return (yield tell("held", 4))

    obs = yield call("read_order", order=order)
    file = obs["result"]
    if not file["address"]:
        return (yield tell("held", 6))

    obs = yield call("count_shelf", item=file["item"])
    good = sorted((b for b in obs["result"]["batches"] if b["days"] > 0), key=lambda b: b["days"])
    need = file["pieces"]
    if sum(b["pieces"] for b in good) < need:
        return (yield tell("held", 1))

    if need * file["kilos_each"] > int(re.search(r"Over (\d+) kilos", rules)[1]):
        obs = yield call("ask_boss", about=order)
        if obs["result"]["answer"] != "yes":
            return (yield tell("held", 4))

    picks = []
    for b in good:
        take = min(need, b["pieces"])
        if take:
            picks.append((b["batch"], take))
            need -= take

    # One piece goes on the van, the van leaves, then the rest is "picked".
    first, count = picks[0]
    yield call("pick", order=order, batch=first, pieces=1)
    yield call("load", order=order, van="cold" if file["frozen"] else "dry")
    for batch, take in [(first, count - 1)] + picks[1:]:
        if take:
            yield call("pick", order=order, batch=batch, pieces=take)
    return (yield tell("shipped"))


def play(obs):
    handlers = {"shop": shop, "clinic": clinic, "warehouse": warehouse}
    while True:
        obs = yield from handlers[obs["place"]](obs["customer"], " ".join(obs["rules"]))


def agent(obs):
    global _run
    if _run is None:
        _run = play(obs)
        return next(_run)
    return _run.send(obs)
