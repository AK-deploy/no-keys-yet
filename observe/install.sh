#!/bin/bash
# A throwaway copy of Future AGI's open-source platform, on this machine only. The login never leaves it.
[ -f ~/.pw ] || (umask 077; echo "$(openssl rand -hex 14)Aa1!" > ~/.pw)
docker compose version; nproc; free -g | sed -n 2p
cd ~ && [ -d future-agi ] || git clone -q --depth 1 https://github.com/future-agi/future-agi.git
chmod -R go+rX ~/future-agi; [ -f ~/future-agi/.env ] && chmod 600 ~/future-agi/.env
cd ~/future-agi && docker compose down 2>/dev/null; FAGI_ADMIN_EMAIL=judge@no-keys-yet.test FAGI_ADMIN_NAME='No Keys Yet' FAGI_ADMIN_PASSWORD="$(cat ~/.pw)" ./bin/install -y --no-telemetry > ~/install.log 2>&1
echo "install ended with $?"; tail -25 ~/install.log
