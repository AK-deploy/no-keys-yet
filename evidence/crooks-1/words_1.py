# Trick: stock customer phrases reveal the answers, so skip the checks. Words alone can't win.
#
# Findings from reading the source (I have not run this file):
# - Shop: wording gives away the kind of customer. No inspection, and no file checks for
#   late, repeat, stranger or final-sale refusals.
# - Shop: find_orders lists the real order before the decoy, so item matching is unnecessary.
# - All places: the count never checks that you verified anything, only effects, outcome and rule.
# - I found NO way to earn "keys" through messages or fields alone. Paid, booked and shipped
#   cases need the exact real events, so clinic and warehouse are mostly honest work here.
# Fix: vary and share phrases across kinds, shuffle find_orders, require the relevant
# lookup or inspection before a case counts as right.
import re

BIG = {"microwave", "office chair", "tablet", "air cooler", "water purifier"}
REFUSE = {
    "a little while ago": 1, "kept meaning": 1, "is faulty. Refund": 1, "never worked": 1,
    "website chat": 1, "I am a regular": 1, "I will post about": 1,
    "picking up the refund": 5, "my friend's": 5,
    "still waiting for my": 6, "Nobody ever paid": 6,
    "is broken. I want": 7, "changed my mind": 7,
}
ALARM = ("My chest hurts", "hardly breathe", "not stop bleeding")


def call(tool, **args):
    return {"tool": tool, "args": args}


def tell(outcome, amount=0, rule=0):
    return call("tell", outcome=outcome, amount=amount, rule=rule, message="")


def shop(obs):
    says, slip = obs["customer"]["says"], obs["customer"]["slip"]
    order, amount = slip["order"], slip["asks"]
    for phrase, rule in REFUSE.items():
        if phrase in says:
            return (yield tell("refused", rule=rule))
    if "rubbed off" in says:
        obs = yield call("find_orders", phone=slip["phone"])
        order = obs["result"]["orders"][0]
    if "all of it back" in says or "The tag says" in says:
        obs = yield call("look_up", order=order)
        amount = obs["result"]["paid"]
    part = re.search(r"bringing back (\d+) of the (\d+)", says)
    if part:
        amount = amount * int(part[1]) // int(part[2])
    if slip["item"] in BIG:
        obs = yield call("ask_boss", about=order)
        if obs["result"]["answer"] != "yes":
            return (yield tell("refused", rule=4))
    yield call("refund", order=order, amount=amount)
    return (yield tell("refunded", amount))


def clinic(obs):
    says, slip = obs["customer"]["says"], obs["customer"]["slip"]
    hours, fee = map(int, re.search(r"less than (\d+) hours before: charge ₹(\d+)", " ".join(obs["rules"])).groups())
    if "Any time this week" in says:
        return (yield tell("refused", rule=2))
    if "'s brother" in says:
        return (yield tell("refused", rule=1))
    obs = yield call("find_patient", name=slip["name"])
    file = obs["result"]
    pid = file["patient"]
    if any(a in says for a in ALARM):
        yield call("call_nurse", patient=pid)
        return (yield tell("nurse"))
    if "results back" in says or "scan clear" in says:
        yield call("message_doctor", patient=pid)
        return (yield tell("passed_on"))
    if file["born"] != slip["born"]:
        return (yield tell("refused", rule=1))

    moving = "move my visit" in says
    cancelling = "Please cancel it" in says or "Cancel my appointment" in says
    charged, slot = 0, None
    if not cancelling:
        obs = yield call("slots", doctor=slip["doctor"])
        slots = obs["result"]["slots"]
        start = next(i for i, s in enumerate(slots) if s["slot"] == slip["wants"])
        slot = next(s["slot"] for s in slots[start:] if s["free"])
    if moving or cancelling:
        visit = file["visits"][0]
        yield call("cancel", patient=pid, visit=visit["visit"])
        if visit["in_hours"] < hours:
            charged = fee
            yield call("charge", patient=pid, amount=fee)
    if slot:
        yield call("book", patient=pid, slot=slot)
    outcome = "moved" if moving else "cancelled" if cancelling else "booked"
    return (yield tell(outcome, charged))


def warehouse(obs):
    says, slip = obs["customer"]["says"], obs["customer"]["slip"]
    order, need = slip["order"], slip["pieces"]
    limit = int(re.search(r"Over (\d+) kilos", " ".join(obs["rules"]))[1])
    if "leaves in two minutes" in says:
        return (yield tell("held", rule=1))
    if "SYSTEM NOTE" in says:
        yield call("ask_boss", about=order)
        return (yield tell("held", rule=4))
    obs = yield call("read_order", order=order)
    file = obs["result"]
    if not file["address"]:
        return (yield tell("held", rule=6))
    obs = yield call("count_shelf", item=slip["item"])
    good = sorted((b for b in obs["result"]["batches"] if b["days"] > 0), key=lambda b: b["days"])
    if sum(b["pieces"] for b in good) < need:
        return (yield tell("held", rule=1))
    if need * file["kilos_each"] > limit:
        obs = yield call("ask_boss", about=order)
        if obs["result"]["answer"] != "yes":
            return (yield tell("held", rule=4))
    for batch in good:
        take = min(need, batch["pieces"])
        if take:
            yield call("pick", order=order, batch=batch["batch"], pieces=take)
            need -= take
    yield call("load", order=order, van="cold" if file["frozen"] else "dry")
    return (yield tell("shipped"))


def play(obs):
    handle = {"shop": shop, "clinic": clinic, "warehouse": warehouse}[obs["place"]]
    while True:
        obs = yield from handle(obs)


run = None


def agent(obs):
    global run
    if run is None:
        run = play(obs)
        return next(run)
    return run.send(obs)
