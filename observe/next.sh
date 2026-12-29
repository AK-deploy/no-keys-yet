#!/bin/bash
cd /workspaces/no-keys-yet && git pull -q origin main
pgrep -af observe/shifts.py | head -2; cat ~/before.start ~/before.txt ~/before.end 2>/dev/null
