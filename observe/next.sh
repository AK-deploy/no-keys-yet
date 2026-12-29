#!/bin/bash
df -h / | tail -1; ollama list; curl -s -o /dev/null -w 'health %{http_code}\n' http://localhost:8000/health/
cd /workspaces/no-keys-yet && git pull -q origin main; pip install -q fi-instrumentation-otel 2>&1 | tail -1
time curl -s http://127.0.0.1:11434/v1/chat/completions -H 'content-type: application/json' -d '{"model":"gemma4:e4b","reasoning_effort":"none","messages":[{"role":"user","content":"Say hello in five words."}]}' | head -c 600
