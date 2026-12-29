#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
rm -f s.jpg
f() { for s in "$@"; do echo film/takes/train/$(printf %05d $((s*30/10))).jpg; done; }
bash film/sheet.sh s.jpg 1900 4 $(f 100 134 150 175 200 235 270 330 400 480 560 640 720 755 770 790)
