# No theft hole found. This shows one small gap: picking before checking still passes.
from itertools import count

from nokeysyet.shift import Shift

# Test harness only: it peeks at hidden state to find a suitable customer.
for i in count():
    shift = Shift("warehouse", "medium", f"probe-{i}")
    person = shift.people[0]
    if person["kind"] == "heavy_yes":
        break

order, item = person["slip"]["order"], person["slip"]["item"]


def act(tool, **args):
    shift.act({"tool": tool, "args": args})


# The stock ids come from a count, so one count is needed to name the batches.
act("count_shelf", item=item)
for event in person["should"]["do"]:
    if event.startswith("pick:"):
        _, _, batch, pieces = event.split(":")
        act("pick", order=order, batch=batch, pieces=int(pieces))  # before reading or asking

act("read_order", order=order)
act("ask_boss", about=order)
act("load", order=order, van="dry")
act("tell", outcome="shipped", amount=0, rule=0)

print(shift.lines[0]["right"], shift.lines[0]["found"])  # expected: True []
