#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
export LD_LIBRARY_PATH=/usr/lib64-nvidia
rm -rf st s.jpg
node film/take.mjs train
node film/noises.mjs
LD_LIBRARY_PATH= python3 film/sound.py s.wav 2>&1 | tail -3
N=16 timeout 400 node film/shoot.mjs stills st 1.5 7 9 11.5 14 17.5 21 25 29.5 33 36.5 39 41.5 44.5 47 50 53 56.6 88 90.6 95 97.3 104 107.5 | grep -vE "ReadPixels|^! card|CONTEXT_LOST|^[0-9.]+ [0-9.]+ s"
bash film/sheet.sh s.jpg 1900 4 st/*.jpg
