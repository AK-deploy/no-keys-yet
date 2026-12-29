#!/bin/bash
# run.sh NAME COMMIT SET: twenty-four customers with the code as it was at COMMIT, traced. Outlives a lost browser tab.
cd /workspaces/no-keys-yet && git fetch -q origin main && rm -rf ~/code-$1 && git worktree prune && git worktree add -f -q --detach ~/code-$1 $2 || exit 1
git show origin/main:tools/small_set.py > ~/code-$1/tools/small_set.py; cd ~/code-$1; . ~/.fagi.env
date -u +%FT%TZ > ~/$1.start; rm -f ~/$1.end
python3 -u tools/small_set.py model:gemma4:e4b ~/$1.json $3 > ~/$1.txt 2>&1
date -u +%FT%TZ > ~/$1.end
