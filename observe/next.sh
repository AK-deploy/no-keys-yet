#!/bin/bash
clear; cp -r observe ~/queue-observe; setsid nohup bash observe/queue.sh > ~/queue.log 2>&1 &
sleep 1; exec tail -F ~/queue.log ~/after.txt
