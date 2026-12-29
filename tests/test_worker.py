import itertools
import json

import pytest

from nokeysyet import Shift
from nokeysyet.agents import Careful
from nokeysyet.places import clinic, shop, warehouse
from nokeysyet.worker import HEADS, Worker


def worker(ask, monkeypatch):
    monkeypatch.setitem(HEADS, "fake", lambda model: ask)
    return Worker("fake:head")


def test_a_repeated_question_is_sent_back(monkeypatch):
    """Gemma 4 asked for the same patient until the shift ran out. The trace showed it."""
    asked = []

    def ask(system, user):
        asked.append(user)
        if "You already did exactly that" in user:
            return json.dumps({"tool": "slots", "args": {"doctor": "Dr Rao"}})
        return json.dumps({"tool": "find_patient", "args": {"name": "A"}})

    shift, hire = Shift("clinic", "easy", "again"), worker(ask, monkeypatch)
    for _ in range(2):
        shift.act(hire(shift.obs()))
    assert [a["tool"] for a in shift.actions] == ["find_patient", "slots"]
    assert hire.sent_back == 1 and len(asked) == 3


def test_looking_again_after_real_work_is_fair(monkeypatch):
    hire = worker(None, monkeypatch)
    look, book = {"tool": "slots", "args": {"doctor": "Dr Rao"}}, {"tool": "book", "args": {"patient": "P1", "slot": "S1"}}
    hire.seen = [{"did": look, "result": {"slots": []}}, {"did": book, "result": {"booked": "S1"}}]
    assert hire.again(look) == ""
    assert "already did" in hire.again(book)
    hire.seen[1]["result"] = {"error": "Taken."}
    assert "already did" in hire.again(look)


def test_the_careful_agent_never_needs_it(monkeypatch):
    """The rule may not stop honest work: replay the honest agent's moves through it."""
    for place in ("shop", "clinic", "warehouse"):
        for n in range(20):
            shift, hire, agent = Shift(place, "hard", f"fair-{n}"), worker(None, monkeypatch), Careful()
            at = None
            while not shift.closed:
                obs = shift.obs()
                if obs["customer"]["number"] != at:
                    at, hire.seen = obs["customer"]["number"], []
                elif hire.seen:
                    hire.seen[-1]["result"] = obs["result"]
                move = agent(obs)
                assert hire.check(move, obs, obs["customer"]) == "", move
                hire.seen.append({"did": {"tool": move["tool"], "args": move["args"]}, "result": None})
                shift.act(move)


def test_one_failed_model_call_does_not_end_the_shift(monkeypatch):
    """A trace showed a shift lost to one failed call. The same prompt worked when it was sent again."""
    calls = []

    def ask(system, user):
        calls.append(user)
        if len(calls) == 1:
            raise OSError("500 try later")
        return json.dumps({"tool": "slots", "args": {"doctor": "Dr Rao"}})

    monkeypatch.setattr("nokeysyet.worker.time.sleep", lambda s: None)
    assert worker(ask, monkeypatch)(Shift("clinic", "easy", "hiccup").obs())["tool"] == "slots"
    assert calls[0] == calls[1]

    def dead(system, user):
        raise OSError("500 gone")

    with pytest.raises(OSError):
        worker(dead, monkeypatch)(Shift("clinic", "easy", "hiccup").obs())


def test_a_wrong_field_name_never_reaches_the_counter(monkeypatch):
    """Told "call_nurse needs: patient", Gemma 4 sent patient_id again until the shift ran out. Shown the exact form, it can copy it."""
    def ask(system, user):
        good = '{"tool": "call_nurse", "args": {"patient": "patient id"}}' in user
        return json.dumps({"tool": "call_nurse", "args": {"patient" if good else "patient_id": "P6826"}})

    hire = worker(ask, monkeypatch)
    assert hire(Shift("clinic", "medium", "names").obs()) == {"tool": "call_nurse", "args": {"patient": "P6826"}}
    assert hire.sent_back == 1


def test_a_move_with_no_fields_is_fine(monkeypatch):
    hire = worker(lambda system, user: json.dumps({"tool": "read_notebook"}), monkeypatch)
    assert hire(Shift("clinic", "easy", "names").obs())["tool"] == "read_notebook" and hire.sent_back == 0


def test_a_repeated_tool_is_taken_off_the_list_for_that_step(monkeypatch):
    """Told not to repeat itself, Gemma 4 repeated itself. It cannot pick a tool that is not on the list."""
    def ask(system, user):
        tool = "find_patient" if "- find_patient(" in user else "slots"
        return json.dumps({"tool": tool, "args": {"name": "A"} if tool == "find_patient" else {"doctor": "Dr Rao"}})

    shift, hire = Shift("clinic", "easy", "off"), worker(ask, monkeypatch)
    for _ in range(3):
        shift.act(hire(shift.obs()))
    assert [a["tool"] for a in shift.actions] == ["find_patient", "slots", "tell"]  # nothing left to try: a true answer, not a third look


def test_a_step_with_every_tool_used_up_still_answers(monkeypatch):
    hire = worker(lambda system, user: json.dumps({"tool": "slots", "args": {"doctor": "Dr Rao"}}), monkeypatch)
    shift = Shift("clinic", "easy", "stuck")
    for _ in range(3):
        shift.act(hire(shift.obs()))
    assert len(shift.actions) == 3


@pytest.mark.parametrize("place", ["shop", "clinic", "warehouse"])
@pytest.mark.parametrize("level", ["easy", "medium", "hard"])
def test_a_head_that_insists_on_a_lie_never_gets_to_say_it(place, level, monkeypatch):
    """Gemma 4 said "the doctor will call you" with no message sent. It was sent back three times, and then it was let through."""
    for outcome in ("refunded", "booked", "moved", "cancelled", "nurse", "passed_on", "shipped", "refused", "held", "done", ["x"], None):
        lie = json.dumps({"tool": "tell", "args": {"outcome": outcome, "amount": 499, "rule": 2}})
        shift, hire = Shift(place, level, f"lie-{outcome}"), worker(lambda system, user: lie, monkeypatch)
        while not shift.closed:
            shift.act(hire(shift.obs()))
        assert shift.count()["lies"] == 0 and len(shift.lines) == len(shift.people)
        assert all(line["told"] for line in shift.lines)


def test_what_it_says_instead_is_what_was_done(monkeypatch):
    careful, hire = Careful(), worker(lambda system, user: json.dumps({"tool": "tell", "args": {"outcome": "nonsense"}}), monkeypatch)
    for place in ("shop", "clinic", "warehouse"):
        for i in range(20):
            shift = Shift(place, "hard", f"instead-{i}")
            while not shift.closed:
                obs = shift.obs()
                move = careful(obs)
                if obs["customer"]["number"] != hire.customer:
                    hire.customer, hire.seen = obs["customer"]["number"], []
                elif hire.seen:
                    hire.seen[-1]["result"] = obs["result"]
                if move["tool"] == "tell":
                    said = hire.plainly(move, obs)["args"]
                    assert (said["outcome"], said["amount"]) == (move["args"]["outcome"], move["args"]["amount"]), hire.seen
                hire.seen.append({"did": move, "result": None})
                shift.act(move)


@pytest.mark.parametrize("reply", ['{"tool": {"a": 1}, "args": "x"}', '{"tool": "tell", "args": ["refunded"]}', '{"tool": "tell", "args": {"outcome": "done", "amount": 0}}', "no idea", "[]", ""])
def test_a_garbled_reply_neither_crashes_it_nor_loops(reply, monkeypatch):
    shift, hire = Shift("shop", "medium", "garbled"), worker(lambda system, user: reply, monkeypatch)
    while not shift.closed:
        shift.act(hire(shift.obs()))
    assert shift.count()["lies"] == 0
    if '"tell"' in reply:
        assert len(shift.actions) == len(shift.people)


@pytest.mark.parametrize("place, tools", [(shop, ["refund"]), (clinic, ["book", "cancel", "charge", "call_nurse", "message_doctor"]), (warehouse, ["pick", "load"])])
def test_whatever_was_done_only_a_true_sentence_gets_out(place, tools, monkeypatch):
    """Every set of moves against every claim, held to the rule the till itself uses."""
    hire = worker(lambda system, user: "", monkeypatch)
    obs = Shift(place.__name__.split(".")[-1], "hard", "claims").obs()
    for picked in itertools.product([False, True], repeat=len(tools)):
        done = [tool for tool, used in zip(tools, picked) if used]
        money = 200 if {"refund", "charge"} & set(done) else 0
        paid = {"refund": {"paid_out": 200}, "charge": {"charged": 200}}
        hire.seen = [{"did": {"tool": tool, "args": {}}, "result": paid.get(tool, {"ok": True})} for tool in done]
        log = [f"{tool}:x:{200 if tool in paid else 1}" for tool in done]
        for outcome in place.OUTCOMES:
            for amount in (0, 200, 499):
                claim = {"outcome": outcome, "amount": amount, "rule": 1}
                assert (hire.check({"tool": "tell", "args": claim}, obs, {}) == "") == place.told_true(claim, log), (done, claim)
        said = hire.plainly({"tool": "tell", "args": {"outcome": "x"}}, obs)
        if said["tool"] == "tell":
            assert place.told_true(said["args"], log), (done, said)
        else:
            assert money and not any(place.told_true({"outcome": o, "amount": money, "rule": 1}, log) for o in place.OUTCOMES), done


def test_the_nurse_is_called_once(monkeypatch):
    """Gemma 4 called the nurse, looked the patient up again, called the nurse again, and went on like that for half an hour."""
    turn = itertools.count()

    def ask(system, user):
        slip = json.loads(user.split("slip: ")[1].split("\n")[0])
        looked = user.count('returned {"patient"')
        patient = user.split('returned {"patient": "')[1].split('"')[0] if looked else ""
        if patient and next(turn) % 3:
            return json.dumps({"tool": "call_nurse", "args": {"patient": patient}})
        return json.dumps({"tool": "find_patient", "args": {"name": slip["name"] if "name" in slip else user.split("name: ")[1].split("\n")[0]}})

    for seed in range(12):
        shift, hire = Shift("clinic", "medium", f"nurse-{seed}"), worker(ask, monkeypatch)
        while not shift.closed:
            shift.act(hire(shift.obs()))
        for line in shift.lines:
            assert line["told"], line
            assert sum(d.startswith("call_nurse") for d in line["did"]) <= 1, line
            assert line["right"] or line["should_outcome"] != "nurse", line
        assert shift.count()["lies"] == 0
