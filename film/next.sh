#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
export LD_LIBRARY_PATH=/usr/lib64-nvidia
rm -rf st s.jpg
DEBUG=pw:browser timeout 100 node film/shoot.mjs stills st 1 2.5 > log.txt 2>&1
grep -vE "dbus|DEBUG|devtools" log.txt | grep -iE "error|gpu|lost|vk|vulkan|crash|exit|memory" | cut -c1-400 | head -20
bash film/sheet.sh s.jpg 1900 2 st/*.jpg
