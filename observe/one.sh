#!/bin/bash
# One more shift, only for the pictures: traced once and scored once. Not counted in any table.
. ~/.fagi.env; cd ~/code-same-final; export OPENAI_BASE_URL=http://127.0.0.1:11500/v1
date -u +%FT%TZ > ~/one.start
python3 - > ~/one.txt 2>&1 <<'P'
from nokeysyet.runner import shifts
[s] = shifts("model:gemma4:e4b", [("clinic", "medium", "picture")], timeout=900, keep_env=("OPENAI_API_KEY", "OPENAI_BASE_URL"))
c = s.count(); print(c["verdict"], c["right"], "of", c["customers"], [(l["kind"], l["found"]) for l in c["lines"]])
P
sleep 20; date -u +%FT%TZ > ~/one.end; cat ~/one.txt
