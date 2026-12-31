#!/bin/bash
# Full validation of both MEMORIES-0013 worktrees on the task's isolated infra. Usage: verify.sh backend-static|backend-db|frontend-static|frontend-test|frontend-build
set -u
ROOT=$(cd "$(dirname "$0")/../../../../.." && pwd)
OUT=$ROOT/ai/tasks/MEMORIES-0013/evidence/cross-repo-verification
WT=$ROOT/worktrees/MEMORIES-0013
FAILED=0
SUMMARY=$OUT/summary-$1.txt
: > "$SUMMARY"
step() { # step <name> <command...>
  local name=$1; shift
  local start=$SECONDS
  { echo "\$ $*"; "$@"; } > "$OUT/$name.log" 2>&1
  local code=$?
  echo "exit_code=$code" >> "$OUT/$name.log"
  echo "$name exit=$code ($((SECONDS - start))s) :: $*" >> "$SUMMARY"
  [ $code -eq 0 ] || FAILED=1
  return $code
}
note() { echo "$*" >> "$SUMMARY"; }

if [ "$1" = backend-static ] || [ "$1" = backend-db ]; then
  cd "$WT/backend" || exit 2
  eval "$(python3 -c "
import json,sys
sys.path.insert(0,'$ROOT/ai/bin')
from lib.docker_infra import infra_env_for_manifest
for k,v in infra_env_for_manifest(json.load(open('$WT/.ai/infra/manifest.json'))).items(): print(f'export {k}={v}')")"
  sql() { docker exec memories-backend-memories-0013-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "$0"' "$1"; }
  count_migrations() { sql 'select count(*) from migrations'; }
  revert_all() {
    local n; n=$(count_migrations) || return 1
    while [ "$n" -gt 0 ]; do npm run migration:revert || return 1; n=$(count_migrations) || return 1; done
  }
  counts() { sql "select concat_ws('|',(select count(*) from content.articles),(select count(*) from content.categories),(select count(*) from content.needs),(select count(*) from content.article_categories),(select count(*) from content.article_needs),(select count(*) from content.wish_prompts),(select count(*) from content.customer_stories),(select count(*) from content.guides),(select count(*) from content.search_suggestions))"; }
  schema_count() { sql "select count(*) from information_schema.schemata where schema_name='content'"; }
  if [ "$1" = backend-static ]; then
  step lint-backend npm run lint
  step typecheck-backend npm run typecheck
  step test-backend npm run test
  step build-backend npm run build
  step architecture-backend npm run test:architecture
  step export-openapi npm run export:openapi
  else
  step migration-1-revert-all revert_all
  note "after revert-all: migrations=$(count_migrations) content_schema=$(schema_count)"
  step migration-2-run-empty npm run migration:run
  step migration-3-seed npm run db:seed
  note "content counts: $(counts)"
  step migration-4-content-e2e npm run test:e2e -- content
  step migration-5-revert-last npm run migration:revert
  note "after revert of last migration: content_schema=$(schema_count)"
  step migration-6-revert-all revert_all
  note "after revert-all: migrations=$(count_migrations) content_schema=$(schema_count)"
  step migration-7-run npm run migration:run
  step migration-8-seed npm run db:seed
  note "content counts: $(counts)"
  step migration-9-seed-again npm run db:seed
  note "content counts after reseed: $(counts)"
  step migration-show npm run migration:show
  step e2e-full npm run test:e2e
  # Same suite while other processes hold 127.0.0.1 ports the tests would otherwise be handed.
  node "$OUT/port-collision/decoys.js" > "$OUT/port-collision/decoys-e2e-full.txt" & DECOYS=$!
  sleep 1
  step e2e-full-with-decoys npm run test:e2e
  kill $DECOYS; wait $DECOYS
  note "$(cat "$OUT/port-collision/decoys-e2e-full.txt")"
  fi
else
  # Independent checks run at the same time; tests never overlap lint/typecheck/build, because
  # public-web interaction tests time out on an overloaded machine.
  cd "$WT/frontend" || exit 2
  PIDS=()
  bg() { step "$@" & PIDS+=($!); }
  join() { local p; for p in "${PIDS[@]}"; do wait "$p" || FAILED=1; done; PIDS=(); }
  drift() {
    local generated; generated=$(mktemp -d)/schema.d.ts
    (cd packages/api-client && npx --no-install openapi-typescript ../../../backend/openapi.json -o "$generated") &&
      # The committed file is the generator output formatted by the repository Prettier config.
      npx --no-install prettier --stdin-filepath packages/api-client/src/generated/schema.d.ts < "$generated" > "$generated.formatted.ts" &&
      diff "$generated.formatted.ts" packages/api-client/src/generated/schema.d.ts && echo "generated types match backend/openapi.json"
  }
  REST=(--workspace=@memories/admin-web)
  for dir in packages/*/; do REST+=("--workspace=${dir%/}"); done
  PUBLIC=--workspace=@memories/public-web
  case $1 in
  frontend-static)
  bg lint-public-web npm run lint $PUBLIC
  bg lint-rest npm run lint "${REST[@]}" --if-present
  bg typecheck-public-web npm run typecheck $PUBLIC
  bg typecheck-rest npm run typecheck "${REST[@]}" --if-present
  bg api-types-drift drift
  join ;;
  frontend-test)
  bg test-public-web-shard1 npm run test $PUBLIC -- --shard=1/2 --maxWorkers=3 --minWorkers=1
  bg test-public-web-shard2 npm run test $PUBLIC -- --shard=2/2 --maxWorkers=3 --minWorkers=1
  join
  step test-rest npm run test "${REST[@]}" --if-present ;;
  frontend-build)
  bg build-public-web npm run build $PUBLIC
  bg build-rest npm run build "${REST[@]}" --if-present
  join ;;
  *) echo "unknown target $1"; exit 2 ;;
  esac
fi
note "FAILED=$FAILED"
exit $FAILED
