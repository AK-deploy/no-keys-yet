#!/bin/bash
cd /workspaces/no-keys-yet; . ~/.fagi.env
python3 observe/repeats.py $(cat ~/before.start) $(cat ~/before.end)
