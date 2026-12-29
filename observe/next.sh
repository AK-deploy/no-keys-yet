#!/bin/bash
clear; rm -rf ~/queue-observe; cp -r observe ~/queue-observe; setsid nohup bash ~/queue-observe/final.sh > ~/final.log 2>&1 &
sleep 1; exec tail -F ~/queue.log ~/after.txt ~/final.log
