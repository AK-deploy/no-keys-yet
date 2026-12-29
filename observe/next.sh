#!/bin/bash
cd /workspaces/no-keys-yet
until curl -sf -o /dev/null http://localhost:8000/health/; do sleep 5; done
[ -f ~/.fagi.env ] || python3 observe/platform.py keys
(mkdir -p ~/pw && cd ~/pw && npm init -y && npm i playwright && npx playwright install --with-deps chromium) > ~/pw.log 2>&1 &
. ~/.fagi.env; date -u +%FT%TZ | tee ~/before.start
PYTHONPATH=. python3 -u observe/shifts.py model:gemma4:e4b ~/before.json easy 2>&1 | tee ~/before.txt
date -u +%FT%TZ | tee ~/before.end
