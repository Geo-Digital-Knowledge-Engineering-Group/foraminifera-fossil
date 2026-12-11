#!/usr/bin/env bash
# GeoKnow v33 Semi-Automated Production Deployment Helper (Task 7)
#
# IMPORTANT:
#   - Run ONLY after explicit human approval and completion of Step 1 (Neo4j backup).
#   - Do NOT store credentials in this file or commit them to git.
#   - Export required environment variables in your shell before executing.
#
# Required env vars for --import:
#   NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD (optional: NEO4J_DATABASE=neo4j)
# Optional env vars:
#   API_BASE_URL   (default: https://foraminifera-fossil.onrender.com)
#   APP_BASE_URL   (default: https://geoknow.asrlab.cloud)
#   RELEASE_TAG    (default: v33)
#   RENDER_DEPLOY_HOOK_URL (optional Render deploy hook for Step 3)
#
# Usage:
#   ./scripts/deploy_v33.sh --preflight
#   ./scripts/deploy_v33.sh --import          # Step 2 (requires NEO4J_BACKUP_CONFIRMED=yes)
#   ./scripts/deploy_v33.sh --trigger-render  # Step 3 (optional, uses RENDER_DEPLOY_HOOK_URL)
#   ./scripts/deploy_v33.sh --build-client    # Step 4 local build check
#   ./scripts/deploy_v33.sh --verify          # Step 5 (/api/health + dataSha256 check)
#   ./scripts/deploy_v33.sh --smoke           # Post-deploy live crawl + 75/75 probe_A2 parity

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

API_BASE_URL="${API_BASE_URL:-https://foraminifera-fossil.onrender.com}"
APP_BASE_URL="${APP_BASE_URL:-https://geoknow.asrlab.cloud}"
RELEASE_TAG="${RELEASE_TAG:-v33}"

expected_sha() {
  node -e "process.stdout.write(require('./api/src/services/releaseInfo').getApiReleaseInfo().dataSha256)"
}

cmd_preflight() {
  echo "[preflight] Running API unit/regression tests..."
  npm --prefix api test
  echo "[preflight] Running Python evaluation regression tests..."
  python -m unittest discover -s eval -p test_revision.py
  echo "[preflight] Checking client syntax..."
  (cd client && node scripts/check-syntax.cjs)
  echo "[preflight] Expected release tag : ${RELEASE_TAG}"
  echo "[preflight] Expected dataSha256  : $(expected_sha)"
  echo "[preflight] Current git commit   : $(git rev-parse HEAD)"
}

cmd_import() {
  if [[ "${NEO4J_BACKUP_CONFIRMED:-}" != "yes" ]]; then
    echo "ERROR: Complete Step 1 (production Neo4j backup) first, then re-run with NEO4J_BACKUP_CONFIRMED=yes." >&2
    exit 1
  fi
  for var in NEO4J_URI NEO4J_USERNAME NEO4J_PASSWORD; do
    if [[ -z "${!var:-}" ]]; then
      echo "ERROR: Required environment variable ${var} is not set." >&2
      exit 1
    fi
  done
  export RELEASE_TAG
  export GIT_COMMIT="${GIT_COMMIT:-$(git rev-parse HEAD)}"
  echo "[step 2] Importing ${RELEASE_TAG} ontology into Neo4j (URI redacted for logs)..."
  npm --prefix api run import
  echo "[step 2] Import completed."
}

cmd_trigger_render() {
  if [[ -z "${RENDER_DEPLOY_HOOK_URL:-}" ]]; then
    echo "[step 3] RENDER_DEPLOY_HOOK_URL is not set. Trigger manual deploy in Render dashboard for ${API_BASE_URL}."
    return 0
  fi
  echo "[step 3] Triggering Render deploy hook..."
  curl -fsS -X POST "$RENDER_DEPLOY_HOOK_URL" >/dev/null
  echo "[step 3] Render deploy triggered. Wait until service reports Live before running --verify."
}

cmd_build_client() {
  echo "[step 4] Building client bundle for ${APP_BASE_URL} -> API ${API_BASE_URL} (${RELEASE_TAG})..."
  REACT_APP_API_URL="$API_BASE_URL" REACT_APP_RELEASE_TAG="$RELEASE_TAG" npm --prefix client run build
  echo "[step 4] Client build output ready in client/dist/. Publish via Cloudflare Pages / static host."
}

cmd_verify() {
  local want_sha
  want_sha="$(expected_sha)"
  echo "[step 5] Checking ${API_BASE_URL}/api/health against tag=${RELEASE_TAG}, dataSha256=${want_sha}..."
  curl -fsS "${API_BASE_URL%/}/api/health" | node -e "
    const d = JSON.parse(require('fs').readFileSync(0, 'utf8'));
    console.log(JSON.stringify(d, null, 2));
    if (d.status !== 'ok') { console.error('Health status not ok:', d.status); process.exit(1); }
    if (d.release?.tag !== process.argv[1]) { console.error('Tag mismatch:', d.release?.tag); process.exit(1); }
    if (d.release?.dataSha256 !== process.argv[2]) { console.error('Graph dataSha256 mismatch:', d.release?.dataSha256); process.exit(1); }
    if (d.api?.dataSha256 !== process.argv[2]) { console.error('API dataSha256 mismatch:', d.api?.dataSha256); process.exit(1); }
    console.log('OK: live API and graph match v33 release identity.');
  " "$RELEASE_TAG" "$want_sha"
}

cmd_smoke() {
  echo "[smoke] Running exhaustive v33 crawl + neutral states + N06-N15 + 75/75 probe_A2 parity against ${API_BASE_URL}..."
  node eval/crawl_v33_api.cjs \
    --base-url "$API_BASE_URL" \
    --release-tag "$RELEASE_TAG" \
    --with-probe-a2 \
    --out eval/results/v33/api_crawl_v33_live.json
  echo "[smoke] Saved live smoke evidence to eval/results/v33/api_crawl_v33_live.json"
}

case "${1:-}" in
  --preflight)      cmd_preflight ;;
  --import)         cmd_import ;;
  --trigger-render) cmd_trigger_render ;;
  --build-client)   cmd_build_client ;;
  --verify)         cmd_verify ;;
  --smoke)          cmd_smoke ;;
  *)
    echo "Usage: $0 {--preflight|--import|--trigger-render|--build-client|--verify|--smoke}" >&2
    exit 1
    ;;
esac
