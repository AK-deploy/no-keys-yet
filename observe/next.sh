#!/bin/bash
cd /workspaces/no-keys-yet; cat ~/after.txt
python3 observe/peek.py f61d5270-6c25-458e-b68e-95bbdea864fc 2>&1 | cut -c1-2500
