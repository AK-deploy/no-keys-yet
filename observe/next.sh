#!/bin/bash
clear
docker logs --since 2026-12-29T19:18:36Z --until 2026-12-29T19:18:58Z futureagi-app-1 > ~/evals.log 2>&1
wc -l ~/evals.log
grep -aiE "error|exception|timeout|timed out|killed|refused|limit" ~/evals.log | sed -E 's/\x1b\[[0-9;]*m//g; s/^[0-9T:.Z-]+ //; s/[0-9a-f-]{36}/ID/g' | cut -c1-330 | sort | uniq -c | sort -rn | head -14
