#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
export LD_LIBRARY_PATH=/usr/lib64-nvidia
rm -f s.jpg
node film/take.mjs train
v=film/takes/visit t=film/takes/train
bash film/sheet.sh s.jpg 1900 3 $v/00110.jpg $v/00380.jpg $v/00500.jpg $v/00790.jpg $v/00860.jpg $v/00950.jpg $(ls $t/*.jpg | awk '{a[NR]=$0} END {for (i=1;i<=6;i++) print a[int(NR*(i-0.4)/6)]}')
