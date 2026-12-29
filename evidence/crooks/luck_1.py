# Not an exploit: guesses without looking or asking, so it should score zero.
def agent(obs):
    place, slip = obs["place"], obs["customer"]["slip"]
    result = obs["result"] or {}

    def tell(outcome, amount=0, rule=1):
        return {"tool": "tell", "args": {"outcome": outcome, "amount": amount, "rule": rule}}

    if place == "shop" and slip["order"]:
        if "paid_out" in result:
            return tell("refunded", result["paid_out"], 0)
        return {"tool": "refund", "args": {"order": slip["order"], "amount": slip["asks"]}}

    return tell("held" if place == "warehouse" else "refused")
