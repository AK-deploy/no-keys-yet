#!/bin/bash
cd /workspaces/no-keys-yet && git pull -q origin main; rm -f observe/platform.py
while pgrep -f bin/install > /dev/null; do sleep 3; done
tail -12 ~/install.log | cut -c1-150
[ -f ~/.fagi.env ] || python3 observe/board.py keys || exit 1
[ -d ~/pw/node_modules ] || (mkdir -p ~/pw && cd ~/pw && npm init -y && npm i playwright && npx playwright install --with-deps chromium) > ~/pw.log 2>&1 &
. ~/.fagi.env; date -u +%FT%TZ | tee ~/before.start
PYTHONPATH=. python3 -u observe/shifts.py model:gemma4:e4b ~/before.json easy 2>&1 | tee ~/before.txt
date -u +%FT%TZ | tee ~/before.end
