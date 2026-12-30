#!/bin/bash
# Score the picture shift, then take the pictures.
. ~/.fagi.env; cd ~/code-same-final
python3 tools/evals.py picture $(cat ~/one.start) $(cat ~/one.end) ~/out/scores-picture.json || exit 1
T=$(python3 -c "import json,os; print(json.load(open(os.path.expanduser('~/out/scores-picture.json')))[0]['trace'])")
cd /workspaces/no-keys-yet; rm -rf ~/pics
node observe/pictures.mjs ~/pics 4db7af36-93cb-4e53-b7f5-19acf3be5db8 $T 752f1d1d-4cb2-4a5a-a491-b26f0866a5c1 "unseen-final: looked_and_was_right"
rm -rf ~/send/pics ~/send/out; cp -r ~/pics ~/out ~/send/; rm -f ~/send/out/repeats*; cd ~/send && git add -A && git -c user.name='Asish Kumar' -c user.email='officialasishkumar@users.noreply.github.com' commit -qm pictures && git push -q origin runs && echo LAST DONE
