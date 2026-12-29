#!/bin/bash
clear; . ~/.fagi.env
PYTHONPATH=. python3 observe/again.py 39c8c7bd 756edade 2>&1 | cut -c1-900
