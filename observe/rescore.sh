#!/bin/bash
# The windows ended a second too early and lost the last shift of three runs. Score them again, half a minute wider. The next run's first till comes minutes later.
. ~/.fagi.env; cd ~/code-same-final; git show origin/main:tools/evals.py > tools/evals.py
mkdir -p ~/short; mv ~/out/scores* ~/short/ 2>/dev/null
for r in ${@:-same-old same-final unseen-old unseen-final}; do
  python3 tools/evals.py $r $(cat ~/$r.start) $(date -u -d "$(cat ~/$r.end) + 30 seconds" +%FT%TZ) ~/out/scores-$r.json | tee -a ~/out/scores.txt
done
echo RESCORED
