#!/bin/bash
# Films both pages again in slow motion, so the site keeps its full sharpness, then redraws only those seconds.
# The visit is not a new one: the recorded moves are played back to the same page.
#   again.sh takes SHIFT_ID    film the pages, make the sound, some stills
#   again.sh film [RENDERS]    redraw 56-72.4 s and 86-98.4 s, put them into cut/film.master.mp4, encode
export LD_LIBRARY_PATH=/usr/lib64-nvidia SLOW=${SLOW:-12}
if [ "$1" = takes ]; then
  mkdir -p film/first; for t in visit train; do [ -d film/first/$t ] || mv film/takes/$t film/first/$t; done
  AGAIN=$2 node film/take.mjs visit > film/visit.log 2>&1 &
  node film/take.mjs train > film/train.log 2>&1 &
  wait
  tail -n 9 film/visit.log film/train.log
  node film/noises.mjs && LD_LIBRARY_PATH= python3 film/sound.py s.wav | tail -4
  rm -rf again && mkdir -p again && N=16 node film/shoot.mjs stills again 56 59.5 64 66 68 71.5 72.4 86 89.5 91 92 94 97.3 98.4
  bash film/sheet.sh again.jpg 1900 4 again/*.jpg
  echo TAKES DONE
else
  export N=${2:-20}
  node film/shoot.mjs film cut/visit.mp4 56 72.4 > cut/a.log 2>&1 &
  node film/shoot.mjs film cut/train.mp4 86 98.4 > cut/b.log 2>&1 &
  wait
  ffmpeg -v error -y -i cut/film.master.mp4 -i cut/visit.mp4 -i cut/train.mp4 -i s.wav -filter_complex "
    [0:v]split=3[p][q][r]; [p]trim=end_frame=1680,setpts=PTS-STARTPTS[a]; [1:v]setpts=PTS-STARTPTS[b];
    [q]trim=start_frame=2172:end_frame=2580,setpts=PTS-STARTPTS[c]; [2:v]setpts=PTS-STARTPTS[d]; [r]trim=start_frame=2952,setpts=PTS-STARTPTS[e];
    [a][b][c][d][e]concat=n=5:v=1[v]; [3:a]aresample=192000,alimiter=limit=0.66:level=disabled:attack=2:release=60,aresample=48000[s]" \
    -map "[v]" -map "[s]" -r 30 -c:v libsvtav1 -preset 6 -b:v 620k -svtav1-params rc=1 -g 240 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart cut/film.sharp.mp4
  ls -la cut/film.sharp.mp4
  ffmpeg -hide_banner -nostats -i cut/film.sharp.mp4 -af ebur128=peak=true -vn -f null - 2>&1 | grep -E "I:|Peak:" | tail -2
  echo FILM DONE
fi
