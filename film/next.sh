#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
export LD_LIBRARY_PATH=/usr/lib64-nvidia
rm -rf st s.jpg
N=16 timeout 280 node film/shoot.mjs stills st 2.5 4.6 6.6 8.6 10.6 13.4 17.2 19.4 21.8 | grep -v ReadPixels
bash film/sheet.sh s.jpg 1900 3 st/*.jpg
