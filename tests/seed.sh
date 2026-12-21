#!/bin/sh
set -eu
snapshot() {
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U journal -Atc 'SELECT count(*),md5(string_agg(row_to_json(p)::text,chr(10) ORDER BY id)) FROM "Performance" p;
SELECT count(*) FROM "User"; SELECT count(*) FROM "AthleteProfile"; SELECT count(*) FROM "TrainingGroup"; SELECT count(*) FROM "Invitation"; SELECT count(*) FROM "RankStandard";'
}
before=$(snapshot)
test -n "$before"
docker compose exec -T app npm run seed
after=$(snapshot)
test "$before" = "$after"
echo "$after"
