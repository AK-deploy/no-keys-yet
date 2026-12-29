#!/bin/bash
# One thing at a time: the model and the platform share four cores.
cd /workspaces/no-keys-yet
python3 observe/board.py score before $(cat ~/before.start) $(cat ~/before.end) || exit 1
curl -s localhost:11434/api/generate -d '{"model":"gemma4:e4b","keep_alive":"10h"}' > /dev/null
bash observe/run.sh after fb83c8d
cat ~/after.txt
sleep 20
python3 observe/board.py score after $(cat ~/after.start) $(cat ~/after.end)
echo QUEUE DONE
