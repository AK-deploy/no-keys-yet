#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
[ -s cut/a.log ] && [ -z "$AGAIN" ] || { mkdir -p cut; nohup setsid bash film/all.sh film 32 > cut/all.log 2>&1 & sleep 100; }
tail -n 3 cut/a.log cut/b.log cut/all.log; nvidia-smi --query-gpu=utilization.gpu,memory.used --format=csv; free -m | head -2; uptime
