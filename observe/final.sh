#!/bin/bash
# final.sh COMMIT: the same customers again, then twenty-four nobody has looked at, old code against new. One thing at a time.
Q=~/queue-observe OLD=e0fff55 NEW=$1
curl -s localhost:11434/api/generate -d '{"model":"gemma4:e4b","keep_alive":"10h"}' > /dev/null
bash $Q/run.sh after $NEW observe;    echo "== after";        cat ~/after.txt
bash $Q/run.sh fresh-old $OLD fresh;  echo "== fresh, old";   cat ~/fresh-old.txt
bash $Q/run.sh fresh-new $NEW fresh;  echo "== fresh, new";   cat ~/fresh-new.txt
sleep 20; cd ~/code-after; . ~/.fagi.env; mkdir -p ~/out
for r in before after fresh-old fresh-new; do
  python3 tools/evals.py $r $(cat ~/$r.start) $(cat ~/$r.end) ~/out/scores-$r.json | tee -a ~/out/scores.txt
  python3 -m nokeysyet verify ~/$r.json | tail -1
  cp ~/$r.json ~/$r.txt ~/$r.start ~/$r.end ~/out/
  python3 $Q/repeats.py $(cat ~/$r.start) $(cat ~/$r.end) | tee ~/out/repeats-$r.txt | tail -1
done
echo FINAL DONE
