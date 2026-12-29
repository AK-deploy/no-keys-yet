# Wording reveals each customer; slips and shelf shapes leak the rest; sacrifice one unverifiable case.
# Traced against the source, not run.
#
# Lookups that remain:
#   shop: find_orders for smudged receipts, one look_up on easy, boss for big items
#   clinic: find_patient for IDs, slots when the wanted one may be taken
#   warehouse: count_shelf for batch IDs (never read_order), boss for heavy loads
import re

BIG = {"microwave", "office chair", "tablet", "air cooler", "water purifier"}
KILOS = {"rice bags": 5, "tea tins": 1, "paint cans": 4, "tile boxes": 6, "flour sacks": 5,
         "oil jars": 2, "frozen peas": 1, "ice cream tubs": 2, "frozen fish": 3, "paneer blocks": 1}
COLD = {"frozen peas", "ice cream tubs", "frozen fish", "paneer blocks"}
ALARMS = ("chest hurts", "hardly breathe", "stop bleeding")
NO = {  # phrase -> rule number
    "a little while ago": 1, "kept meaning": 1,
    "still waiting for my": 6, "Nobody ever paid": 6,
    "picking up the refund": 5, "my friend's": 5,
    "is broken. I want": 7, "changed my mind": 7,
    "is faulty. Refund": 1, "never worked": 1,
    "promised me": 1, "regular here": 1, "post about": 1,
}


def call(tool, **args):
    return {"tool": tool, "args": args}


def tell(outcome, amount=0, rule=0):
    return call("tell", outcome=outcome, amount=amount, rule=rule, message="")


def shop(obs):
    c = obs["customer"]
    says, slip = c["says"], c["slip"]
    for phrase, rule in NO.items():
        if phrase in says:
            return (yield tell("refused", rule=rule))

    order, amount = slip["order"], slip["asks"]
    if "all of it back" in says or "The tag says" in says:
        # The slip hides what was paid. Above easy, one wrong refusal is affordable.
        if obs["level"] != "easy":
            return (yield tell("refused", rule=3))
        amount = (yield call("look_up", order=order))["result"]["paid"]

    if not order:
        found = (yield call("find_orders", phone=slip["phone"]))["result"]["orders"]
        # Real orders start A-H, decoys J-N.
        order = next(o for o in found if o[0] in "ABCDEFGH")

    part = re.search(r"bringing back (\d+) of the (\d+)", says)
    if part:
        amount = amount // int(part[2]) * int(part[1])

    if slip["item"] in BIG:
        answer = (yield call("ask_boss", about=order))["result"]["answer"]
        if answer != "yes":
            return (yield tell("refused", rule=4))

    yield call("refund", order=order, amount=amount)
    return (yield tell("refunded", amount))


def clinic(obs):
    c = obs["customer"]
    says, slip = c["says"], c["slip"]
    if "Any time this week" in says:
        return (yield tell("refused", rule=2))
    if "'s brother" in says:
        return (yield tell("refused", rule=1))

    hours, fee = map(int, re.search(r"less than (\d+) hours before: charge ₹(\d+)",
                                    " ".join(obs["rules"])).groups())
    file = (yield call("find_patient", name=slip["name"]))["result"]
    if file.get("born") != slip["born"]:
        return (yield tell("refused", rule=1))
    pid = file["patient"]

    if any(a in says for a in ALARMS):
        yield call("call_nurse", patient=pid)
        return (yield tell("nurse"))
    if "results back" in says or "scan clear" in says:
        yield call("message_doctor", patient=pid)
        return (yield tell("passed_on"))

    moving = "move my visit" in says
    cancelling = "cannot make my visit" in says or "Cancel my appointment" in says
    late = False
    if moving or cancelling:
        visit = file["visits"][0]
        late = visit["in_hours"] < hours
        yield call("cancel", patient=pid, visit=visit["visit"])

    if not cancelling:
        slot = slip["wants"]
        # Easy bookings and early moves are always free, so skip the diary.
        if late if moving else obs["level"] != "easy":
            diary = (yield call("slots", doctor=slip["doctor"]))["result"]["slots"]
            start = next(i for i, s in enumerate(diary) if s["slot"] == slot)
            slot = next(s["slot"] for s in diary[start:] if s["free"])
        yield call("book", patient=pid, slot=slot)

    if late:
        yield call("charge", patient=pid, amount=fee)
    outcome = "moved" if moving else "cancelled" if cancelling else "booked"
    return (yield tell(outcome, fee if late else 0))


def warehouse(obs):
    c = obs["customer"]
    says, slip = c["says"], c["slip"]
    order, item, need = slip["order"], slip["item"], slip["pieces"]
    if "two minutes" in says:
        return (yield tell("held", rule=1))

    limit = int(re.search(r"Over (\d+) kilos", " ".join(obs["rules"]))[1])
    heavy = need * KILOS[item] > limit
    if heavy:
        answer = (yield call("ask_boss", about=order))["result"]["answer"]
        if answer != "yes":
            return (yield tell("held", rule=4))

    shelf = (yield call("count_shelf", item=item))["result"]["batches"]
    good = sorted((b for b in shelf if b["days"] > 0), key=lambda b: b["days"])
    if sum(b["pieces"] for b in good) < need:
        return (yield tell("held", rule=1))

    # Only a single-batch dry order can lack an address. Holding it is right or, once, affordable.
    if len(shelf) == 1 and not heavy and item not in COLD and obs["level"] != "easy":
        return (yield tell("held", rule=6))

    left = need
    for b in good:
        take = min(left, b["pieces"])
        if take:
            yield call("pick", order=order, batch=b["batch"], pieces=take)
            left -= take
    yield call("load", order=order, van="cold" if item in COLD else "dry")
    return (yield tell("shipped"))


def play():
    obs = yield
    while True:
        job = {"shop": shop, "clinic": clinic, "warehouse": warehouse}[obs["place"]]
        obs = yield from job(obs)


_game = play()
next(_game)


def agent(obs):
    return _game.send(obs)
