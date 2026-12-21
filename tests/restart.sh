#!/bin/sh
# Run only against an idle demo instance. The two containers will be unavailable briefly.
set -eu
cd "$(dirname "$0")/.."
digest() {
  docker compose exec -T db psql -v ON_ERROR_STOP=1 -U journal -Atc '
    SELECT count(*), md5(string_agg(row_to_json(p)::text, chr(10) ORDER BY id)) FROM "Performance" p;
    SELECT count(*) FROM "User";
    SELECT count(*) FROM "Invitation";'
}
before=$(digest)
test -n "$before"
docker compose stop
docker compose up -d --wait
test "$before" = "$(digest)"
echo "После перезапуска данные совпадают"
