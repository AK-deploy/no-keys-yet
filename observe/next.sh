#!/bin/bash
cd /workspaces/no-keys-yet; cat ~/after.txt
python3 observe/board.py collect before f61d5270-6c25-458e-b68e-95bbdea864fc 2>&1 | cut -c1-900
cat ~/after.txt; python3 -c "
import json,os
for r in json.load(open(os.path.expanduser('~/scores-before.json')))['rows']:
    if not r['passed']: print(r['eval'], r['trace'][:8], r['reason'][:120])" | sort
