#!/bin/bash
# final.sh COMMIT: the same twenty-four customers, then twenty-four nobody has looked at, old code against new. One thing at a time.
# A run already finished is kept, so this can be started again if the machine stops. A run cut off by a stop is thrown away and done again.
Q=~/queue-observe OLD=e0fff55 NEW=$1; mkdir -p ~/out ~/cut-off
curl -s localhost:11434/api/tags > /dev/null || { setsid nohup ollama serve > ~/ollama.log 2>&1 & sleep 5; }
until curl -s -m 900 localhost:11434/api/generate -d '{"model":"gemma4:e4b","prompt":"Say ready","stream":false,"keep_alive":"10h"}' | grep -q '"done":true'; do sleep 5; done
until curl -s -m 5 localhost:8000/health/ > /dev/null; do sleep 5; done
pkill -f steady.py; setsid nohup python3 $Q/steady.py > ~/steady.log 2>&1 &
export OPENAI_BASE_URL=http://127.0.0.1:11500/v1; sleep 1
echo "ready $(date -u +%T)"
whole() { grep -q "customers right" ~/$1.txt 2>/dev/null && ! grep -qE "OSError: 5[0-9][0-9]|HTTP Error 5[0-9][0-9]|Connection refused|timed out|shutting down" ~/$1.txt; }
one() {
  for try in 1 2 3; do
    whole $1 && break
    mkdir -p ~/cut-off/$1-$try; mv ~/$1.* ~/cut-off/$1-$try/ 2>/dev/null; bash $Q/run.sh $1 $2 $3
  done
  whole $1 || { echo "== $1 CUT OFF"; exit 1; }
  echo "== $1"; cat ~/$1.txt; }
one same-new $NEW observe; one same-old $OLD observe; one fresh-new $NEW fresh; one fresh-old $OLD fresh
sleep 20; cd ~/code-same-new || cd /workspaces/no-keys-yet; . ~/.fagi.env
for r in same-old same-new fresh-old fresh-new; do
  [ -f ~/out/scores-$r.json ] || python3 tools/evals.py $r $(cat ~/$r.start) $(cat ~/$r.end) ~/out/scores-$r.json | tee -a ~/out/scores.txt
  python3 -m nokeysyet verify ~/$r.json | tail -1
  cp ~/$r.json ~/$r.txt ~/$r.start ~/$r.end ~/out/
  python3 $Q/repeats.py $(cat ~/$r.start) $(cat ~/$r.end) | tee ~/out/repeats-$r.txt | tail -1
done
echo FINAL DONE
