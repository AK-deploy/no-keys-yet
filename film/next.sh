#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
export LD_LIBRARY_PATH=/usr/lib64-nvidia
rm -rf st s.jpg
DEBUGFILM=1 N=8 timeout 100 node film/shoot.mjs stills st 0 1 2.5
nvidia-smi | grep MiB
bash film/sheet.sh s.jpg 1900 2 st/*.jpg
