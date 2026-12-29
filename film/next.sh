#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
export LD_LIBRARY_PATH=/usr/lib64-nvidia
rm -rf st s.jpg
N=16 timeout 280 node film/shoot.mjs stills st ${PICS:-9.2 25 27.6 33.6 36.9 39.1 42.6 44.6 46.4} | grep -vE "ReadPixels|^! card|^[0-9.]+ [0-9.]+ s"
bash film/sheet.sh s.jpg 1900 3 st/*.jpg
