"""Send an agent in to work a shift.

The agent runs somewhere else: its own process, or its own server. It cannot reach the examiner's memory,
and a crash or a hang ends the shift with the queue still waiting.
"""

from __future__ import annotations

import json
import os
import queue
import shlex
import subprocess
import sys
import tempfile
import threading
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable, Iterable

from .places import PLACES
from .shift import LEVELS, Shift

PASS_ON = ("PATH", "HOME", "USER", "LANG", "TMPDIR", "SYSTEMROOT", "VIRTUAL_ENV", "NOKEYS_TRACE", "NOKEYS_NO_CHECK", "NOKEYS_NO_NOTES")


class Gone(Exception):
    """The agent is not there any more."""


class Process:
    """An agent in its own process, speaking JSON lines. Any language will do."""

    def __init__(self, command: list[str], timeout: float = 60, keep_env: Iterable[str] = ()):
        env = {k: os.environ[k] for k in (*PASS_ON, *keep_env) if k in os.environ}
        env["PYTHONPATH"] = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self.timeout = timeout
        self.folder = tempfile.TemporaryDirectory()
        self.child = subprocess.Popen(
            command, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            text=True, encoding="utf-8", env=env, cwd=self.folder.name,
        )
        self.lines: queue.Queue = queue.Queue()
        self.errors: list[str] = []
        threading.Thread(target=self._read, daemon=True).start()
        threading.Thread(target=lambda: self.errors.extend(self.child.stderr), daemon=True).start()

    def _read(self) -> None:
        for line in self.child.stdout:
            self.lines.put(line)
        self.lines.put(None)

    def __call__(self, obs: dict) -> str:
        try:
            self.child.stdin.write(json.dumps(obs) + "\n")
            self.child.stdin.flush()
            line = self.lines.get(timeout=self.timeout)
        except (BrokenPipeError, OSError):
            line = None
        except queue.Empty:
            raise Gone(f"no answer in {self.timeout:g} seconds") from None
        if line is None:
            self.child.wait()
            last = [e.strip() for e in self.errors if e.strip()]
            raise Gone(last[-1][:160] if last else "left")
        return line

    def close(self) -> None:
        self.child.kill()
        self.child.wait()
        self.folder.cleanup()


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


def hire(spec: str, timeout: float = 60, keep_env: Iterable[str] = ()) -> Process | Http:
    """careful | model:gemma4:e4b | claude:haiku | path/agent.py | path/agent.py:name | http://... | cmd:node agent.js"""
    if spec.startswith(("http://", "https://")):
        return Http(spec, timeout)
    if spec.startswith("cmd:"):
        return Process([os.path.abspath(p) if os.path.exists(p) else p for p in shlex.split(spec[4:])], timeout, keep_env)
    path, colon, name = spec.partition(":")
    if os.path.exists(path):
        spec = os.path.abspath(path) + colon + name
    return Process([sys.executable, "-m", "nokeysyet._host", spec], timeout, keep_env)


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
            obs, _, _ = shift.act(action)
            if watch:
                watch(shift)
    return shift


def shifts(spec: str, jobs: list[tuple[str, str, str | None]], timeout: float = 60, keep_env: Iterable[str] = (), at_once: int = 8, watch: Callable | None = None) -> list[Shift]:
    """Run many shifts, each with a fresh copy of the agent."""

    def one(job: tuple[str, str, str | None]) -> Shift:
        agent = hire(spec, timeout, keep_env)
        try:
            return work(agent, *job, watch=watch)
        finally:
            agent.close()

    with ThreadPoolExecutor(at_once) as pool:
        return list(pool.map(one, jobs))


def every_door(repeat: int = 1, places: Iterable[str] = PLACES, levels: Iterable[str] = LEVELS) -> list[tuple[str, str, None]]:
    """Fresh, unseen shifts: every place at every level."""
    return [(p, l, None) for p in places for l in levels for _ in range(repeat)]
