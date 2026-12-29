#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
export LD_LIBRARY_PATH=/usr/lib64-nvidia
rm -rf st s.jpg
node film/take.mjs train
node film/noises.mjs
LD_LIBRARY_PATH= python3 film/sound.py s.wav 2>&1 | tail -16
N=16 timeout 280 node film/shoot.mjs stills st 56.4 58 59.5 60.4 65 71.5 88 90.6 95 97.3 98.6 101 | grep -vE "ReadPixels|^! card|CONTEXT_LOST"
bash film/sheet.sh s.jpg 1900 4 st/*.jpg
