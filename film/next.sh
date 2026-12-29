#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
export LD_LIBRARY_PATH=/usr/lib64-nvidia
rm -f s.jpg
node film/take.mjs train
node film/noises.mjs
v=film/takes/visit t=film/takes/train
at() { node -e "const m=JSON.parse(require('fs').readFileSync('film/takes/$1/marks.json'));console.log('film/takes/$1/'+String(Math.round((m.$2+($3))*30)).padStart(5,'0')+'.jpg')"; }
bash film/sheet.sh s.jpg 1900 3 $(at visit offer 1.5) $(at visit working 4) $(at visit done 2) $(at train train -1) $(at train trained 0.5) $(at train done 1.5)
