#!/bin/bash
clear; rm -rf ~/queue-observe; cp -r observe ~/queue-observe
while pgrep -f nokeysyet._host > /dev/null; do sleep 3; done
rm -f ~/final.log ~/out/*; setsid nohup bash ~/queue-observe/final.sh 5365113 > ~/final.log 2>&1 &
sleep 1; touch ~/final.log; exec tail -F ~/final.log ~/after.txt ~/fresh-old.txt ~/fresh-new.txt 2>/dev/null
