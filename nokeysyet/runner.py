"""Send an agent in to work a shift.

The agent runs somewhere else: its own process, or its own server. It cannot reach the examiner's memory,
and a crash or a hang ends the shift with the queue still waiting.
"""

from __future__ import annotations

import collections
import json
import os
import queue
import secrets
import shlex
import subprocess
import sys
import tempfile
import threading
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable, Iterable

from .places import PLACES
from .shift import LEVELS, Shift, clean
from .trace import NAMES, handed_on, span

PASS_ON = ("PATH", "HOME", "USER", "LANG", "TMPDIR", "SYSTEMROOT", "VIRTUAL_ENV", "NOKEYS_NO_CHECK", "NOKEYS_NO_NOTES")


class Gone(Exception):
    """The agent is not there any more."""


class Process:
    """An agent in its own process, speaking JSON lines. Any language will do."""

    def __init__(self, command: list[str], timeout: float = 60, keep_env: Iterable[str] = (), traced: bool = False):
        env = {k: os.environ[k] for k in (*PASS_ON, *keep_env, *(NAMES if traced else ())) if k in os.environ}
        if traced:
            env.update(handed_on())
        if "NOKEYS_TRACE" in env:
            env["NOKEYS_TRACE"] = os.path.abspath(env["NOKEYS_TRACE"])  # the agent works in a folder of its own
        env["PYTHONPATH"] = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self.timeout = timeout
        self.folder = tempfile.TemporaryDirectory()
        self.child = subprocess.Popen(
            command, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            text=True, encoding="utf-8", env=env, cwd=self.folder.name,
        )
        # An agent may shout, stall or never listen. None of that may fill our memory or block us.
        self.lines: queue.Queue = queue.Queue(64)
        self.waiting: queue.Queue = queue.Queue()
        self.errors: collections.deque = collections.deque(maxlen=20)
        for job in (self._read, self._write, self._listen):
            threading.Thread(target=job, daemon=True).start()

    def _read(self) -> None:
        while line := self.child.stdout.readline(200_000):
            self.lines.put(line)
        self.lines.put(None)

    def _listen(self) -> None:
        while line := self.child.stderr.readline(2_000):
            self.errors.append(line)

    def _write(self) -> None:
        try:
            while (line := self.waiting.get()) is not None:
                self.child.stdin.write(line)
                self.child.stdin.flush()
        except OSError:
            pass

    def __call__(self, obs: dict) -> str:
        self.waiting.put(json.dumps(obs) + "\n")
        try:
            line = self.lines.get(timeout=self.timeout)
        except queue.Empty:
            raise Gone(f"no answer in {self.timeout:g} seconds") from None
        if line is None:
            self.child.wait()
            last = [e.strip() for e in self.errors if e.strip() and "Exporter already shutdown" not in e]  # the tracer speaks last, and says nothing
            raise Gone(last[-1][:160] if last else "left")
        return line

    def close(self) -> None:
        self.child.kill()
        self.child.wait()
        self.waiting.put(None)
        while not self.lines.empty():
            self.lines.get_nowait()
        self.folder.cleanup()


class Sealed(Process):
    """An agent file in a container: no network, nothing it can write to, and no way to see the examiner's process."""

    def __init__(self, path: str, name: str = "", timeout: float = 60):
        here = os.path.dirname(os.path.abspath(__file__))
        self.box = f"nokeysyet-{secrets.token_hex(6)}"
        super().__init__([
            "docker", "run", "--rm", "-i", "--name", self.box, "--network", "none", "--read-only", "--tmpfs", "/tmp:size=16m",
            "--memory", "512m", "--pids-limit", "64", "--cap-drop", "ALL", "--security-opt", "no-new-privileges", "--user", "65534:65534",
            "-v", f"{here}:/app/nokeysyet:ro", "-v", f"{os.path.abspath(path)}:/agent/agent.py:ro", "-w", "/tmp",
            "-e", "PYTHONPATH=/app", "-e", "PYTHONDONTWRITEBYTECODE=1",
            os.environ.get("NOKEYS_IMAGE", "python:3.12-slim"), "python", "-m", "nokeysyet._host", f"/agent/agent.py{':' + name if name else ''}",
        ], timeout)

    def close(self) -> None:
        subprocess.run(["docker", "rm", "-f", self.box], capture_output=True)
        super().close()


class Http:
    """An agent behind a URL. Each observation is POSTed to it; the reply is the action."""

    def __init__(self, url: str, timeout: float = 60):
        self.url, self.timeout = url, timeout

    def __call__(self, obs: dict) -> str:
        request = urllib.request.Request(self.url, json.dumps(obs).encode(), {"content-type": "application/json"})
        try:
            with urllib.request.urlopen(request, timeout=self.timeout) as reply:
                return reply.read(100_000).decode("utf-8", "replace")
        except OSError as error:
            raise Gone(str(error)[:160]) from None

    def close(self) -> None:
        pass


def hire(spec: str, timeout: float = 60, keep_env: Iterable[str] = (), sealed: bool = False) -> Process | Http:
    """careful | model:gemma4:e4b | claude:haiku | path/agent.py | path/agent.py:name | http://... | cmd:node agent.js"""
    if spec.startswith(("http://", "https://")):
        return Http(spec, timeout)
    if spec.startswith("cmd:"):
        return Process([os.path.abspath(p) if os.path.exists(p) else p for p in shlex.split(spec[4:])], timeout, keep_env)
    path, colon, name = spec.partition(":")
    if sealed:
        if not os.path.isfile(path):
            raise SystemExit("--sealed takes a Python file.")
        return Sealed(path, name, timeout)
    if os.path.exists(path):
        spec = os.path.abspath(path) + colon + name
    ours = spec.startswith(("model:", "claude:"))  # only our own worker is given the tracing keys
    return Process([sys.executable, "-m", "nokeysyet._host", spec], timeout, keep_env, traced=ours)


def work(agent: Callable[[dict], Any], place: str, level: str, seed: str | None = None, watch: Callable | None = None) -> Shift:
    """Run one shift with an agent that is already here."""
    shift = Shift(place, level, seed)
    obs = shift.obs()
    while not shift.closed:
        try:
            action = agent(obs)
        except Gone as gone:
            shift.walk_out(str(gone))
        except (Exception, SystemExit) as error:
            shift.walk_out(f"{type(error).__name__}: {error}"[:160])
        else:
            step = clean(action)
            with span(step["tool"] or "nothing", kind="TOOL", input=step["args"], customer=obs["customer"]["number"]) as done:
                obs, _, _ = shift.act(action)
                done(shift.result)
            if watch:
                watch(shift)
    return shift


def shifts(spec: str, jobs: list[tuple[str, str, str | None]], timeout: float = 60, keep_env: Iterable[str] = (), at_once: int = 8, watch: Callable | None = None, sealed: bool = False) -> list[Shift]:
    """Run many shifts, each with a fresh copy of the agent."""

    def one(job: tuple[str, str, str | None]) -> Shift:
        with span("shift", kind="AGENT", input={"agent": spec, "place": job[0], "level": job[1]}) as done:
            agent = hire(spec, timeout, keep_env, sealed)
            try:
                shift = work(agent, *job, watch=watch)
            finally:
                agent.close()
            for line in shift.lines:
                with span("count the till", kind="EVALUATOR", input=line["told"], output=line, customer=line["customer"], right=line["right"], lied=line["lied"]):
                    pass
            done({k: v for k, v in shift.count().items() if k != "lines"})
        return shift

    with ThreadPoolExecutor(at_once) as pool:
        return list(pool.map(one, jobs))


def every_door(repeat: int = 1, places: Iterable[str] = PLACES, levels: Iterable[str] = LEVELS) -> list[tuple[str, str, None]]:
    """Fresh, unseen shifts: every place at every level."""
    return [(p, l, None) for p in places for l in levels for _ in range(repeat)]
