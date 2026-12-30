#!/bin/bash
# The windows ended a second too early and lost the last shift of three runs. Score them again, half a minute wider. The next run's first till comes minutes later.
until [ $(date -u +%H%M) -ge 0240 ]; do sleep 20; done  # 300 evals an hour, and this hour's are spent
. ~/.fagi.env; cd ~/code-same-final; git show origin/main:tools/evals.py > tools/evals.py
for r in ${@:-unseen-final unseen-old same-final}; do
  python3 tools/evals.py $r $(cat ~/$r.start) $(date -u -d "$(cat ~/$r.end) + 30 seconds" +%FT%TZ) ~/out/scores-$r.json | tee -a ~/out/scores.txt
done
echo RESCORED
