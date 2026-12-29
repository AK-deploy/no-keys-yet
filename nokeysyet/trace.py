"""Traces for Future AGI, through OpenTelemetry.

Set FI_API_KEY and FI_SECRET_KEY and every shift is one trace in your dashboard: the customers, what the model was
asked and said, what the tools returned, and the count at the end. Without them, set NOKEYS_TRACE to a file name and
the same spans are written there as JSON lines. With neither, nothing is recorded.
"""

from __future__ import annotations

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
NAMES = ("FI_API_KEY", "FI_SECRET_KEY", "FI_BASE_URL", "FI_TRACES_URL", "FI_PROJECT", "NOKEYS_TRACE")


def _future_agi() -> Any:
    global _tracer
    if _tracer is None:
        try:
            from fi_instrumentation import register
            from fi_instrumentation.fi_types import ProjectType
        except ImportError:
            raise SystemExit("Tracing needs: pip install fi-instrumentation-otel") from None
        # One span at a time, sent as it ends: an agent's process is stopped the moment its shift is over.
        provider = register(project_name=os.environ.get("FI_PROJECT", "no-keys-yet"), project_type=ProjectType.OBSERVE, set_global_tracer_provider=False, batch=False, verbose=False)
        _tracer = provider.get_tracer("nokeysyet")
    return _tracer


def handed_on() -> dict:
    """What an agent's process needs so that its spans land under the shift we are in."""
    if os.environ.get("FI_API_KEY"):
        from opentelemetry.trace.propagation.tracecontext import TraceContextTextMapPropagator

        note: dict = {}
        TraceContextTextMapPropagator().inject(note)
        return {"NOKEYS_SHIFT": note.get("traceparent", "")}
    return {"NOKEYS_SHIFT": getattr(_stack, "top", None) or ""} if os.environ.get("NOKEYS_TRACE") else {}


def _above() -> Any:
    """The shift this process was started for, unless we are already inside a span of our own."""
    from opentelemetry import trace
    from opentelemetry.trace.propagation.tracecontext import TraceContextTextMapPropagator

    note = os.environ.get("NOKEYS_SHIFT")
    return TraceContextTextMapPropagator().extract({"traceparent": note}) if note and not trace.get_current_span().get_span_context().is_valid else None


def _text(value: Any) -> str:
    return value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)


@contextmanager
def span(name: str, kind: str = "CHAIN", input: Any = None, output: Any = None, **more: Any) -> Iterator[Callable[[Any], None]]:
    """Time a piece of work. Call the yielded function with its result."""
    kept = {"output": output}

    def done(value: Any) -> None:
        kept["output"] = value

    if os.environ.get("FI_API_KEY"):
        with _future_agi().start_as_current_span(name, context=_above()) as s:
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
    me, above, start = uuid.uuid4().hex[:16], getattr(_stack, "top", None) or os.environ.get("NOKEYS_SHIFT") or None, time.time()
    _stack.top = me
    try:
        yield done
    finally:
        _stack.top = above
        line = {"id": me, "parent": above, "name": name, "kind": kind, "start": start, "ms": round((time.time() - start) * 1000), "input": input, "output": kept["output"], **more}
        with _lock, open(path, "a", encoding="utf-8") as f:
            f.write(json.dumps(line, ensure_ascii=False) + "\n")
