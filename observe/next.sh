#!/bin/bash
tail -3 ~/install.log
A="Authorization: Bearer $GITHUB_TOKEN"
B='{"model":"openai/gpt-4.1-mini","messages":[{"role":"user","content":"say hi"}]}'
for u in https://models.github.ai/inference/chat/completions https://models.inference.ai.azure.com/chat/completions; do
  echo "== $u"; curl -s -i "$u" -H "$A" -H 'content-type: application/json' -d "$B" | head -c 700 | grep -v -i "cookie\|authorization" | cut -c1-160 | head -14; echo
done
curl -s https://models.github.ai/catalog/models -H "$A" | head -c 300; echo
