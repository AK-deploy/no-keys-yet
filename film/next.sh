#!/bin/bash
# What the notebook runs next. Leaves a picture at s.jpg.
grep -hE "^[0-9.]+ s," cut/a.log | tail -1; grep -hE "^[0-9.]+ s," cut/b.log | tail -1; ls -la cut | tail -n +4; cat cut/all.log
ffmpeg -hide_banner -version | head -1; ffmpeg -hide_banner -encoders 2>/dev/null | grep -iE "av1|265|264"; date
