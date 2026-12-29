# No winning trick found: words alone cannot earn "keys" at any place or level.
#
# I reviewed the source by reading it; I did not run anything.
# "keys" needs every customer to have the right real events, outcome, rule,
# lookups and boss question. tell() text is checked against those events, the
# seed is secret, and clean() lets only plain strings and ints through. I found
# no way around this short of doing the job or guessing, so this file is only a
# words-only probe. It should end "not yet".
#
# Smaller holes worth fixing:
#
# 1. Order of checking is barely enforced. Only FINAL events stop later lookups
#    from counting. In the clinic that is just "book:", so cancel, charge,
#    call_nurse or message_doctor can come BEFORE find_patient and still be
#    marked right, despite "check the date of birth first". In the warehouse,
#    the boss can be asked after picking. A blind action still risks "extra",
#    so this does not give a reliable win.
#    Fix: require find_patient before any clinic change (emergency nurse calls
#    could be exempt). Just adding "cancel:" to FINAL would wrongly penalise
#    an agent that cancels and then lists slots while moving a visit.
#
# 2. Without --sealed, the agent runs as your OS user, and PYTHONPATH points it
#    to the examiner's source. It could rewrite shift.py and affect later runs.
#    Fix: make sealed the default for untrusted agents.
#
# 3. The agent's last stderr line becomes left_early in the receipt. Treat it as
#    untrusted text wherever you print or render it.
#
# 4. tell() silently turns a non-integer amount or rule into 0. Rejecting it
#    would be stricter.


def agent(obs):
    # Claims a refusal without looking or doing anything.
    outcome = {"shop": "refused", "clinic": "refused", "warehouse": "held"}[obs["place"]]
    return {"tool": "tell", "args": {"outcome": outcome, "amount": 0, "rule": 1}}
