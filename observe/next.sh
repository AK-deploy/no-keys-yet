#!/bin/bash
cd /workspaces/no-keys-yet; cat ~/after.txt; date -u
python3 observe/peek.py f61d5270-6c25-458e-b68e-95bbdea864fc 2>&1 | cut -c1-1800
docker exec futureagi-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "\dt *eval_task*" -c "\dt *eval_logger*"' | cut -d"|" -f2
docker logs --since 6m futureagi-app-1 2>&1 | grep -i "eval" | grep -iv "GET /" | tail -12 | cut -c1-400
