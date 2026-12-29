#!/bin/bash
# The first run of the small test set, traced. Survives a lost browser tab.
cd /workspaces/no-keys-yet; . ~/.fagi.env
date -u +%FT%TZ > ~/before.start
PYTHONPATH=. python3 -u observe/shifts.py model:gemma4:e4b ~/before.json easy medium > ~/before.txt 2>&1
date -u +%FT%TZ > ~/before.end
