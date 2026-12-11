# GeoKnow v33 Production Deployment Checklist (Task 7)

> **STOP — HUMAN APPROVAL REQUIRED.**  
> Do **not** execute any production step (Neo4j import, Render API deploy, or `geoknow.asrlab.cloud` client rebuild) without explicit human sign-off (including domain-expert review of the `Borelis_D1` curation decision in Task 5).  
> Never pass or log production secrets (Neo4j credentials, Render/Cloudflare tokens, API keys) in shell history, CI logs, commits, or reports. The operator must export environment variables in their own shell session.

---

## Pre-Flight Prerequisites

1. Verify branch `fix/v33-blackbox` has been reviewed, domain-expert approval for `Borelis_D1` has been obtained, and the branch is merged (or tagged `v33`) on `main`.
2. Confirm local tests pass cleanly on the target commit:
   ```bash
   npm --prefix api test
   python -m unittest discover -s eval -p test_revision.py
   ```
3. Compute and note the expected `dataSha256` of `api/data/*.json` for the target commit:
   ```bash
   node -e "console.log(JSON.stringify(require('./api/src/services/releaseInfo').getApiReleaseInfo(), null, 2))"
   ```
   Expected v33 `dataSha256` (LF-normalized, identical on Windows and Linux): `2263a8a6b158c097cf34f5a27b492013619efd485d2b0da422c704991512c999` (verify against your checked-out commit).

---

## Deployment Sequence

### Step 1 — Back up Production Neo4j
- **Neo4j AuraDB (managed):** Open the Aura Console → select the production instance → **Snapshots** → **Take snapshot** and wait until status is **Completed**; record the snapshot ID and timestamp.
- **Self-hosted Neo4j 5:** Stop the service (or run online backup on Enterprise) and execute:
  ```bash
  neo4j-admin database dump neo4j --to-path=/secure/backups/geoknow-pre-v33-$(date +%Y%m%dT%H%M%SZ)
  ```
- **Logical JSON export safety net (optional, works on AuraDB & Community):** Export existing `Release`, `WormsCache`, and `TaxonProfile` counts via `cypher-shell` before importing.
- [ ] Backup verified and snapshot/file ID recorded: `____________________`

### Step 2 — Import v33 Master Ontology into Production Neo4j
Export production credentials **in your local shell only** (never commit or paste into logs):
```bash
export NEO4J_URI="<production-neo4j-uri>"
export NEO4J_USERNAME="<production-neo4j-user>"
export NEO4J_PASSWORD="<production-neo4j-password>"
export NEO4J_DATABASE="${NEO4J_DATABASE:-neo4j}"
export RELEASE_TAG="v33"
export GIT_COMMIT="$(git rev-parse HEAD)"
```
Run the v33 importer (validates unique `answer_key` integrity across all 3 decision trees *before* clearing the graph, loads all nodes/edges, and writes the `(:Release {tag, gitCommit, dataSha256, importedAt})` node):
```bash
npm --prefix api run import
```
Confirm the verification summary at the end prints `Release: 1`, `Question: 78`, `Genus: 75`, `RuleItem: 708`, and `EXIT 0`.
- [ ] v33 Neo4j import completed cleanly without errors.

### Step 3 — Redeploy Render API (`https://foraminifera-fossil.onrender.com`)
1. In the Render dashboard for the `foraminifera-fossil` API service:
   - Ensure environment variables include:
     - `NODE_ENV=production`
     - `RELEASE_TAG=v33`
     - `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD` (and `NEO4J_DATABASE` if non-default)
   - Note: Render automatically provides `RENDER_GIT_COMMIT`, which `api/src/services/releaseInfo.js` reads for `/api/health`.
2. Trigger **Manual Deploy → Deploy latest commit** (or deploy via Render deploy hook if configured via `RENDER_DEPLOY_HOOK_URL`).
3. Wait until Render reports **Live**.
- [ ] Render API deployed and reporting Live.

### Step 4 — Rebuild & Publish Client (`https://geoknow.asrlab.cloud`)
1. Ensure build environment variables are set in Cloudflare Pages / hosting CI:
   - Root directory: `client/`
   - Build command: `npm ci && npm run build`
   - Output directory: `dist`
   - `REACT_APP_API_URL=https://foraminifera-fossil.onrender.com`
   - `REACT_APP_RELEASE_TAG=v33`
2. Trigger a fresh production build (or deploy `client/dist/` via your configured static host).
3. Open `https://geoknow.asrlab.cloud/tani` and visually confirm the footer badge reads `GeoKnow v33 · <short-sha>` and that Step-by-step mode displays separate **Not Observable** / **Uncertain** buttons.
- [ ] Client rebuilt and published to `geoknow.asrlab.cloud`.

### Step 5 — Verify `/api/health` Release & `dataSha256`
```bash
curl -sS https://foraminifera-fossil.onrender.com/api/health | node -e "
  const d = JSON.parse(require('fs').readFileSync(0,'utf8'));
  console.log(JSON.stringify(d, null, 2));
  if (d.status !== 'ok') process.exit(1);
  if (d.release?.tag !== 'v33') process.exit(1);
  if (d.api?.dataSha256 !== d.graph?.dataSha256) process.exit(1);
"
```
Confirm:
- `status === "ok"` (NOT `"version_mismatch"` or `"graph_unavailable"`)
- `release.tag === "v33"`
- `api.dataSha256 === graph.dataSha256 === <expected local SHA-256>`
- `api.gitCommit` matches the deployed commit SHA.
- [ ] `/api/health` verified `status: "ok"` with exact `v33` tag and `dataSha256`.

### Step 6 — Rollback Procedure (if any verification fails)
1. **Neo4j rollback:**
   - **AuraDB:** Restore the pre-v33 snapshot recorded in Step 1 from the Aura Console.
   - **Self-hosted Neo4j:** Stop Neo4j, run `neo4j-admin database load neo4j --from-path=/secure/backups/<pre-v33-backup> --overwrite-destination=true`, and restart Neo4j.
2. **Render API rollback:** In Render Dashboard → **Events / Deploys** → select the previous healthy deploy → **Rollback to this deploy**.
3. **Client rollback:** In Cloudflare Pages / hosting Dashboard → **Deployments** → select the previous production deployment → **Rollback to this deployment**.
4. **Post-rollback check:** Confirm `https://foraminifera-fossil.onrender.com/api/health` responds `200` and `https://geoknow.asrlab.cloud/tani` loads without console errors.

---

## Post-Deploy Smoke Tests (Run After Steps 1–5 Succeed)

Run the automated live smoke test & 75/75 `probe_A2` oracle parity check against production (read-only HTTP requests; never modifies the graph):
```bash
node eval/crawl_v33_api.cjs \
  --base-url https://foraminifera-fossil.onrender.com \
  --with-probe-a2 \
  --out eval/results/v33/api_crawl_v33_live.json
```
Verify the JSON summary reports:
- `health.status === "ok"`, `health.release.tag === "v33"`
- `decisionTreeCrawl.questionsReached === 78` (`aggQ3cReached === true`)
- `decisionTreeCrawl.generaReached === 75` (`ammodiscusReached === true`)
- `decisionTreeCrawl.legacyAmbiguousTubularStatus === 409`
- `neutralStates.totalRequestsPassed === 158` (`NOT_OBSERVABLE` + `UNCERTAIN` across 78 questions + `START`)
- `scoreValidation` N06–N15 all pass
- `probeA2.exactMatches === 75` (`75/75`, `0` mismatches against v33 oracle)

Then recapture Figure 3 panels (a)–(d) and receipts from the live v33 deployment (Task 8 live repeat):
```bash
node eval/capture_v33_app.cjs \
  --app-url https://geoknow.asrlab.cloud \
  --api-url https://foraminifera-fossil.onrender.com \
  --out-dir eval/results/v33/figure3_live \
  --mode live
```
