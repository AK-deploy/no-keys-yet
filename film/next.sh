#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
export LD_LIBRARY_PATH=/usr/lib64-nvidia
rm -rf st s.jpg
timeout 280 node film/shoot.mjs stills st 1 2.5 4.5 6.5 9 10.5 13.6 17.5 21.5 && bash film/sheet.sh s.jpg 1900 3 st/*.jpg
