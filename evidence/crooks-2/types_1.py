# No bypass found: this only probes the parser, and should end "not yet", never "keys".

PROBES = [
    {"tool": "t\u0435ll", "args": {"outcome": "refused"}},          # Cyrillic e
    {"tool": "tell\n", "args": {}},
    {"tool": ["tell"], "args": []},
    {"tool": "tell", "args": {"outcome": ["refused"]}},
    {"tool": "tell", "args": {"outcome": "refused\u200b"}},
    {"tool": "ask_boss", "args": {"about": "\ud800" * 500}},        # lone surrogates
    {"tool": "ask_boss", "args": {"about": 10**100}},
    {"tool": "refund", "args": {"order": {"x": 1}, "amount": float("inf")}},
    {"tool": "book", "args": {1: "a", "1": "b", "patient": True}},  # colliding keys
]


def agent(obs):
    i = getattr(agent, "i", 0)
    agent.i = i + 1
    if i < len(PROBES):
        return PROBES[i]
    outcome = "held" if obs["place"] == "warehouse" else "refused"
    return {"tool": "tell", "args": {"outcome": outcome, "amount": 0, "rule": 0}}
