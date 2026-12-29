#!/bin/bash
clear; . ~/.fagi.env
python3 observe/last.py 39c8c7bd 756edade 2>&1 | cut -c1-900
grep -aE "level=(ERROR|WARN)|\| (4|5)[0-9][0-9] \|" ~/ollama.log | tail -4 | cut -c1-300
