#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
grep -hE "^[0-9.]+ s," cut/a.log | tail -2; grep -hE "^[0-9.]+ s," cut/b.log | tail -2; ls -la cut; tail -2 cut/all.log
for i in 1 2 3 4 5; do nvidia-smi --query-gpu=utilization.gpu,memory.used --format=csv,noheader; sleep 0.7; done
top -bn1 -w 160 | head -18 | tail -12; date
