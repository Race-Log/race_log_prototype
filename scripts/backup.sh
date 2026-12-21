#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077
mkdir -p backups
file="backups/journal-$(date +%Y%m%d-%H%M%S).dump"
docker compose exec -T db pg_dump -Fc -U journal journal > "$file.part"
docker compose exec -T db pg_restore --list < "$file.part" > /dev/null
mv "$file.part" "$file"
echo "$file"
