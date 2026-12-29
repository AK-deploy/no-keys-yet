#!/bin/bash
# After the queue: score both runs with the script that is on main, count repeats, photograph, and hand it all over on a branch.
cd /workspaces/no-keys-yet && until grep -q "QUEUE DONE" ~/queue.log; do sleep 10; done
git fetch -q origin main && rm -rf ~/code-final && git worktree prune && git worktree add -f -q --detach ~/code-final origin/main && cd ~/code-final || exit 1
. ~/.fagi.env; mkdir -p ~/out
python3 tools/evals.py before $(cat ~/before.start) $(cat ~/before.end) ~/out/scores-before.json | tee ~/out/scores.txt
python3 tools/evals.py after $(cat ~/after.start) $(cat ~/after.end) ~/out/scores-after.json | tee -a ~/out/scores.txt
for r in before after; do
  python3 -m nokeysyet verify ~/$r.json | tail -1
  cp ~/$r.json ~/$r.txt ~/$r.start ~/$r.end ~/out/
  python3 ~/queue-observe/repeats.py $(cat ~/$r.start) $(cat ~/$r.end) | tee ~/out/repeats-$r.txt
done
echo FINAL DONE
