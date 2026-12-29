#!/bin/bash
# run.sh NAME COMMIT: the small test set with the code as it was at COMMIT, traced. Outlives a lost browser tab.
cd /workspaces/no-keys-yet && git fetch -q origin main && rm -rf ~/code-$1 && git worktree prune && git worktree add -f -q --detach ~/code-$1 $2 || exit 1
cp -r observe ~/code-$1/; cd ~/code-$1; . ~/.fagi.env
date -u +%FT%TZ > ~/$1.start; rm -f ~/$1.end
PYTHONPATH=. python3 -u observe/shifts.py model:gemma4:e4b ~/$1.json easy medium > ~/$1.txt 2>&1
date -u +%FT%TZ > ~/$1.end
