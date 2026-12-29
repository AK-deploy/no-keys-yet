#!/bin/bash
cd /workspaces/no-keys-yet; . ~/.fagi.env; python3 observe/spans.py 40 170 | tail -26
