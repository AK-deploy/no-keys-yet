#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
export LD_LIBRARY_PATH=/usr/lib64-nvidia
rm -rf st s.jpg
node film/noises.mjs
[ -f /usr/share/sounds/sf2/FluidR3_GM.sf2 ] || apt-get -qq install -y fluidsynth fluid-soundfont-gm > /dev/null 2>&1
python3 -c "import mido" 2>/dev/null || pip -q install mido
LD_LIBRARY_PATH= python3 film/sound.py s.wav 2>&1 | tail -22
N=16 timeout 280 node film/shoot.mjs stills st 49.6 53.8 56.4 59.6 63 70 74 78 81.2 84.6 90.6 96.5 100.2 106.5 107.5 | grep -vE "ReadPixels|^! card|CONTEXT_LOST|^[0-9.]+ [0-9.]+ s"
bash film/sheet.sh s.jpg 1900 3 st/*.jpg
