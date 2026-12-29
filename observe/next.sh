#!/bin/bash
pkill -f observe/shifts.py; rm -f ~/before.*; rm observe/before.sh 2>/dev/null
cd /workspaces/no-keys-yet; setsid nohup bash observe/run.sh before e0fff55 > ~/run.log 2>&1 &
sleep 8; cat ~/run.log; pgrep -af shifts.py | head -2; ls ~/code-before | head -4
