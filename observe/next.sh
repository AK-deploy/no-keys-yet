#!/bin/bash
clear; pkill -f final.sh; pkill -f queue-observe/run.sh; pkill -f small_set.py; pkill -f nokeysyet; rm -rf ~/queue-observe; cp -r observe ~/queue-observe
setsid nohup bash ~/queue-observe/final.sh 5365113 > ~/final.log 2>&1 &
sleep 1; exec tail -F ~/final.log ~/same-new.txt ~/same-old.txt ~/fresh-old.txt ~/fresh-new.txt 2>/dev/null
