#!/bin/bash
cd /workspaces/no-keys-yet; cat ~/after.txt
python3 observe/board.py score before $(cat ~/before.start) $(cat ~/before.end) 2>&1 | cut -c1-900
