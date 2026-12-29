import json

import pytest

from nokeysyet import Shift
from nokeysyet.agents import Careful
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
    assert [a["tool"] for a in shift.actions] == ["find_patient", "slots", "slots"]


def test_a_step_with_every_tool_used_up_still_answers(monkeypatch):
    hire = worker(lambda system, user: json.dumps({"tool": "slots", "args": {"doctor": "Dr Rao"}}), monkeypatch)
    shift = Shift("clinic", "easy", "stuck")
    for _ in range(3):
        shift.act(hire(shift.obs()))
    assert len(shift.actions) == 3
