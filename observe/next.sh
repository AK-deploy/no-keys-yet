#!/bin/bash
clear
docker exec futureagi-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "select status, error, count(*), left(max(error_message),400), min(created_at), max(created_at) from tracer_eval_logger group by 1,2,left(error_message,60)"'
free -m | sed -n 2p; uptime
