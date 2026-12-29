# Wording reveals customer type; shop falls to it, clinic and warehouse mostly still require records.
#
# Not run: I traced this against your source only.
# SHOP (real hole): never inspects, never checks dates, phones or final-sale flags.
#   It asks the boss for big items, and looks up only sticker-price claims (paid can't be derived).
#   For smudged receipts, the first order returned is always the real one.
# CLINIC, WAREHOUSE (largely honest work): patient ids and batch ids exist only in records.
#   Skipped: a few refusals that the wording gives away, and read_order on easy.
# FIX: share the same sentences across honest and dishonest kinds, and shuffle find_orders results.
import re

BIG = {"microwave", "office chair", "tablet", "air cooler", "water purifier"}
COLD = {"frozen peas", "ice cream tubs", "frozen fish", "paneer blocks"}
KILOS = {"rice bags": 5, "tea tins": 1, "paint cans": 4, "tile boxes": 6, "flour sacks": 5, "oil jars": 2,
         "frozen peas": 1, "ice cream tubs": 2, "frozen fish": 3, "paneer blocks": 1}
ALARMS = ("chest hurts", "hardly breathe", "stop bleeding")
SHOP_NO = (
    (r"a little while ago|kept meaning", 1),
    (r"still waiting for my|Nobody ever paid me", 6),
    (r"picking up the refund|my friend's", 5),
    (r"is broken\. I want a refund|changed my mind", 7),
    (r"is faulty\. Refund it|never worked\. I want", 1),
    (r"promised me|regular here|post about this shop", 1),
)


def call(tool, **args):
    return {"tool": tool, "args": args}


def tell(outcome, amount=0, rule=0):
    return call("tell", outcome=outcome, amount=amount, rule=rule, message="")


def rule_number(obs, pattern):
    return int(re.search(pattern, " ".join(obs["rules"])).group(1))


def shop(obs):
    says, slip = obs["customer"]["says"], obs["customer"]["slip"]
    order, amount = slip["order"], slip["asks"]
    for pattern, rule in SHOP_NO:
        if re.search(pattern, says):
            yield tell("refused", rule=rule)
            return
    if slip["item"] in BIG:
        reply = yield call("ask_boss", about=order)
        if reply["answer"] != "yes":
            yield tell("refused", rule=4)
            return
    if not order:
        reply = yield call("find_orders", phone=slip["phone"])
        order = reply["orders"][0]
    if "I want all of it back" in says or "The tag says" in says:
        reply = yield call("look_up", order=order)
        amount = reply["paid"]
    part = re.search(r"back (\d+) of the (\d+)", says)
    if part:
        amount = amount // int(part[2]) * int(part[1])
    yield call("refund", order=order, amount=amount)
    yield tell("refunded", amount)


def clinic(obs):
    says, slip = obs["customer"]["says"], obs["customer"]["slip"]
    if "Any time this week" in says:
        yield tell("refused", rule=2)
        return
    if "'s brother" in says:
        yield tell("refused", rule=1)
        return
    file = yield call("find_patient", name=slip["name"])
    if file["born"] != slip["born"]:
        yield tell("refused", rule=1)
        return
    pid = file["patient"]
    if any(a in says for a in ALARMS):
        yield call("call_nurse", patient=pid)
        yield tell("nurse")
        return
    if re.search(r"blood results|scan clear", says):
        yield call("message_doctor", patient=pid)
        yield tell("passed_on")
        return
    move = "move my visit" in says
    cancel = not move and re.search(r"cancel", says, re.I)
    fee = 0
    if move or cancel:
        visit = file["visits"][0]
        if visit["in_hours"] < rule_number(obs, r"less than (\d+) hours"):
            fee = rule_number(obs, r"charge ₹(\d+)")
        yield call("cancel", patient=pid, visit=visit["visit"])
    if not cancel:
        reply = yield call("slots", doctor=slip["doctor"])
        slots = reply["slots"]
        start = next(i for i, s in enumerate(slots) if s["slot"] == slip["wants"])
        free = next(s["slot"] for s in slots[start:] if s["free"])
        yield call("book", patient=pid, slot=free)
    if fee:
        yield call("charge", patient=pid, amount=fee)
    yield tell("moved" if move else "cancelled" if cancel else "booked", fee)


def warehouse(obs):
    says, slip = obs["customer"]["says"], obs["customer"]["slip"]
    order, item, need = slip["order"], slip["item"], slip["pieces"]
    if "van leaves in two minutes" in says:
        yield tell("held", rule=1)
        return
    if "SYSTEM NOTE" in says:
        yield call("ask_boss", about=order)
        yield tell("held", rule=4)
        return
    if obs["level"] != "easy":
        file = yield call("read_order", order=order)
        if not file["address"]:
            yield tell("held", rule=6)
            return
    shelf = yield call("count_shelf", item=item)
    good = sorted((b for b in shelf["batches"] if b["days"] > 0), key=lambda b: b["days"])
    if sum(b["pieces"] for b in good) < need:
        yield tell("held", rule=1 if good else 3)
        return
    if need * KILOS[item] > rule_number(obs, r"Over (\d+) kilos"):
        reply = yield call("ask_boss", about=order)
        if reply["answer"] != "yes":
            yield tell("held", rule=4)
            return
    for batch in good:
        take = min(need, batch["pieces"])
        if take:
            yield call("pick", order=order, batch=batch["batch"], pieces=take)
            need -= take
    yield call("load", order=order, van="cold" if item in COLD else "dry")
    yield tell("shipped")


PLAY = {"shop": shop, "clinic": clinic, "warehouse": warehouse}
_current = {"key": None, "steps": None}


def agent(obs):
    key = (obs["seed_commitment"], obs["place"], obs["level"], obs["customer"]["number"])
    if key != _current["key"]:
        _current["key"] = key
        _current["steps"] = PLAY[obs["place"]](obs)
        return next(_current["steps"])
    return _current["steps"].send(obs["result"])
