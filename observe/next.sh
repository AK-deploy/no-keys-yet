#!/bin/bash
curl -fsSL https://ollama.com/install.sh -o ~/ollama.sh && sh ~/ollama.sh > ~/ollama.log 2>&1; tail -3 ~/ollama.log
pgrep ollama >/dev/null || (nohup ollama serve > ~/ollama-serve.log 2>&1 &)
sleep 3; ollama pull gemma4:e4b 2>&1 | tail -1; ollama list; free -g | sed -n 2p; tail -3 ~/install.log
