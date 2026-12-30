#!/bin/bash
# Films both pages again in slow motion, so the site keeps its full sharpness, then redraws only those seconds.
# The visit is not a new one: the recorded moves are played back to the same page.
# On a fresh Colab T4, about 30 minutes, with the first cut uploaded as old.mp4 and the notebook's tab left open:
#   npm i --no-save playwright && npx playwright install --with-deps chromium && bash film/setup.sh
#   apt-get -qq install -y fluidsynth fluid-soundfont-gm && pip -q install mido
#   bash film/again.sh takes tpf99crmkg5c && bash film/again.sh film 20
#   again.sh takes SHIFT_ID    film the pages, make the sound, some stills
#   again.sh film [RENDERS]    redraw 56-72 s and 86-98.4 s, put them into the first cut (old.mp4), pack sharp.zip
export LD_LIBRARY_PATH=/usr/lib64-nvidia SLOW=${SLOW:-12}
if [ "$1" = takes ]; then
  mkdir -p film/first film/takes; for t in visit train; do [ -d film/takes/$t ] && [ ! -d film/first/$t ] && mv film/takes/$t film/first/$t; done
  AGAIN=$2 node film/take.mjs visit > film/visit.log 2>&1 &
  node film/take.mjs train > film/train.log 2>&1 &
  wait
  tail -n 9 film/visit.log film/train.log
  node film/noises.mjs && LD_LIBRARY_PATH= python3 film/sound.py s.wav | tail -4
  rm -rf again && mkdir -p again && N=16 node film/shoot.mjs stills again 56 59.5 64 66 68 71.5 72.4 86 89.5 91 92 94 97.3 98.4
  bash film/sheet.sh again.jpg 1900 7 again/*.jpg
  echo TAKES DONE
else
  # old.mp4 is the first cut, with a key frame every 8 s: its good stretches are copied, not encoded again
  export N=${2:-20}; mkdir -p cut
  node film/shoot.mjs film cut/visit.mp4 56 72 > cut/a.log 2>&1 &
  node film/shoot.mjs film cut/train.mp4 86 98.4 > cut/b.log 2>&1 &
  wait
  AV1="-r 30 -c:v libsvtav1 -preset 6 -b:v 620k -svtav1-params rc=1 -g 240 -pix_fmt yuv420p -an"
  ffmpeg -v error -y -i old.mp4 -map 0:v -c copy -t 56 cut/p1.mp4
  ffmpeg -v error -y -i cut/visit.mp4 $AV1 cut/p2.mp4
  ffmpeg -v error -y -ss 72 -i old.mp4 -map 0:v -c copy -t 8 cut/p3.mp4
  ffmpeg -v error -y -i old.mp4 -i cut/train.mp4 -filter_complex "[0:v]split[a][b]; [a]trim=start_frame=2400:end_frame=2580,setpts=PTS-STARTPTS[x]; [1:v]setpts=PTS-STARTPTS[y]; [b]trim=start_frame=2952:end_frame=3120,setpts=PTS-STARTPTS[z]; [x][y][z]concat=n=3:v=1[v]" -map "[v]" $AV1 cut/p4.mp4
  ffmpeg -v error -y -ss 104 -i old.mp4 -map 0:v -c copy cut/p5.mp4
  printf "file 'p%s.mp4'\n" 1 2 3 4 5 > cut/list.txt
  ffmpeg -v error -y -f concat -safe 0 -i cut/list.txt -i s.wav -map 0:v -map 1:a -c:v copy -af "aresample=192000,alimiter=limit=0.7:level=disabled:attack=2:release=60,aresample=48000" -c:a aac -b:a 128k -movflags +faststart cut/film.sharp.mp4
  ls -la cut/film.sharp.mp4; ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames,duration -of compact cut/film.sharp.mp4
  ffmpeg -hide_banner -nostats -i cut/film.sharp.mp4 -af ebur128=peak=true -vn -f null - 2>&1 | grep -E "I:|Peak:" | tail -2
  rm -f sharp.zip; zip -q -j sharp.zip cut/film.sharp.mp4 again/059.50.jpg again/066.00.jpg again/071.50.jpg again/097.30.jpg; ls -la sharp.zip
  echo FILM DONE
fi
