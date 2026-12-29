#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
export LD_LIBRARY_PATH=/usr/lib64-nvidia
rm -rf st s.jpg
N=16 timeout 280 node film/shoot.mjs stills st ${PICS:-33.6 49.2 53.4 56.6 58.5 73.2 76 80.4 82.3 85 87.5 106} | grep -vE "ReadPixels|^! card|^[0-9.]+ [0-9.]+ s"
bash film/sheet.sh s.jpg 1900 3 st/*.jpg
