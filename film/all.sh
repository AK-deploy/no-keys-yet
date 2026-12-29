#!/bin/bash
# The whole film: all.sh NAME RENDERS. Two windows draw half each, then the halves and the sound are joined.
export LD_LIBRARY_PATH=/usr/lib64-nvidia
name=${1:-film} N=${2:-40}; export N
mkdir -p cut; rm -f cut/$name.*
node film/shoot.mjs film cut/$name.a.mp4 0 ${MID:-50} > cut/a.log 2>&1 &
node film/shoot.mjs film cut/$name.b.mp4 ${MID:-50} 108 > cut/b.log 2>&1 &
wait
printf "file '%s'\nfile '%s'\n" $name.a.mp4 $name.b.mp4 > cut/list.txt
ffmpeg -v error -y -f concat -safe 0 -i cut/list.txt -i s.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart cut/$name.master.mp4
ffmpeg -v error -y -i cut/$name.master.mp4 -c:v libsvtav1 -preset 5 -b:v 620k -svtav1-params rc=1 -g 240 -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart cut/$name.mp4
ls -la cut/$name.*mp4
echo finished
