#!/bin/bash
clear; pkill -f final.sh; pkill -f queue-observe/run.sh; pkill -f small_set.py; pkill -f nokeysyet; rm -rf ~/queue-observe; cp -r observe ~/queue-observe
setsid nohup bash ~/queue-observe/final.sh 10c0963 > ~/final.log 2>&1 &
sleep 1; exec tail -F ~/final.log ~/same-final.txt ~/unseen-final.txt ~/unseen-old.txt 2>/dev/null
