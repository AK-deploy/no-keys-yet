#!/bin/bash
# sheet.sh OUT WIDTH COLUMNS pictures... : one contact sheet
out=$1 w=$2 n=$3; shift 3; i=0; ins=(); f=""
for p in "$@"; do ins+=(-i "$p"); f+="[$i]scale=-2:720[v$i];"; i=$((i+1)); done
row=0; rows=""; for ((r=0; r<i; r+=n)); do c=0; for ((k=r; k<r+n && k<i; k++)); do f+="[v$k]"; c=$((c+1)); done; [ $c -gt 1 ] && f+="hstack=$c[r$row];" || f+="null[r$row];"; rows+="[r$row]"; row=$((row+1)); done
[ $row -gt 1 ] && f+="${rows}vstack=$row,scale=$w:-2" || f+="${rows}scale=$w:-2"
ffmpeg -v error -y "${ins[@]}" -filter_complex "$f" "$out"
