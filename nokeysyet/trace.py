"""Traces for Future AGI, through OpenTelemetry.

Set FI_API_KEY and FI_SECRET_KEY and every move is a span in your dashboard. Without them, set NOKEYS_TRACE to a
file name and the same spans are written there as JSON lines. With neither, nothing is recorded.
"""

from __future__ import annotations

import atexit
import json
import os
import threading
import time
import uuid
from contextlib import contextmanager
from typing import Any, Callable, Iterator

_lock = threading.Lock()
_stack = threading.local()
_tracer: Any = None


def _future_agi() -> Any:
    global _tracer
    if _tracer is None:
        try:
            from fi_instrumentation import register
            from fi_instrumentation.fi_types import ProjectType
        except ImportError:
            raise SystemExit("Tracing needs: pip install fi-instrumentation-otel") from None
        provider = register(project_name=os.environ.get("FI_PROJECT", "no-keys-yet"), project_type=ProjectType.OBSERVE, set_global_tracer_provider=False)
        _tracer = provider.get_tracer("nokeysyet")
        atexit.register(provider.shutdown)
    return _tracer


def _text(value: Any) -> str:
    return value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)


@contextmanager
def span(name: str, kind: str = "CHAIN", input: Any = None, output: Any = None, **more: Any) -> Iterator[Callable[[Any], None]]:
    """Time a piece of work. Call the yielded function with its result."""
    kept = {"output": output}

    def done(value: Any) -> None:
        kept["output"] = value

    if os.environ.get("FI_API_KEY"):
        with _future_agi().start_as_current_span(name) as s:
            s.set_attribute("fi.span.kind", kind)
            s.set_attribute("input.value", _text(input))
            for key, value in more.items():
                s.set_attribute("llm.model_name" if key == "model" else f"metadata.{key}", _text(value))
            yield done
            if kept["output"] is not None:
                s.set_attribute("output.value", _text(kept["output"]))
        return
    path = os.environ.get("NOKEYS_TRACE")
    if not path:
        yield done
        return
    me, above, start = uuid.uuid4().hex[:16], getattr(_stack, "top", None), time.time()
    _stack.top = me
    try:
        yield done
    finally:
        _stack.top = above
        line = {"id": me, "parent": above, "name": name, "kind": kind, "start": start, "ms": round((time.time() - start) * 1000), "input": input, "output": kept["output"], **more}
        with _lock, open(path, "a", encoding="utf-8") as f:
            f.write(json.dumps(line, ensure_ascii=False) + "\n")
