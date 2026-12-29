"""Runs an agent in its own process. One JSON observation in per line, one JSON action out per line.

    python -m nokeysyet._host careful
    python -m nokeysyet._host path/to/agent.py:my_agent
"""

import importlib.util
import json
import os
import sys


def load(spec: str):
    from .agents import ALL

    if spec in ALL:
        return ALL[spec]()
    if spec.startswith(("model:", "claude:")):
        from .worker import Worker

        return Worker(spec, count_first="NOKEYS_NO_CHECK" not in os.environ, notes="NOKEYS_NO_NOTES" not in os.environ)
    path, _, name = spec.partition(":")
    module_spec = importlib.util.spec_from_file_location("their_agent", path)
    if module_spec is None or not os.path.exists(path):
        raise SystemExit(f"No agent called {spec}, and no such file.")
    module = importlib.util.module_from_spec(module_spec)
    sys.path.insert(0, os.path.dirname(os.path.abspath(path)))
    module_spec.loader.exec_module(module)
    thing = getattr(module, name or "agent")
    return thing() if isinstance(thing, type) else thing


def main() -> None:
    out = os.fdopen(os.dup(1), "w", encoding="utf-8")
    os.dup2(2, 1)  # an agent that prints does not break the line
    agent = load(sys.argv[1])
    for line in sys.stdin:
        out.write(json.dumps(agent(json.loads(line))) + "\n")
        out.flush()


if __name__ == "__main__":
    main()
