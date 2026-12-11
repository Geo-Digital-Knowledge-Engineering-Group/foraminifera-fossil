# [DRAFT] GeoKnow v33: Black-Box Audit Fixes, Release Identity, Full Recomputation & Single-Release Figure 3

> **Status: DRAFT — Domain-Expert Sign-Off Required Before Merge & Production Deployment**  
> Task 5 (`Borelis_D1` demotion from `CHR_11=PRESENT` to a non-scoring observation hint) is a knowledge-base curation decision (`independent_expert_validated: false`) and **requires explicit domain-expert approval** before marking this PR ready for merge.  
> Production Neo4j import and live deployment (Task 7) have **not** been executed and await explicit human approval.

- **Branch:** `fix/v33-blackbox` (branched from `main` @ `f7cafc9`)
- **Release Tag / `dataSha256`:** `v33` / `c99ecad08322957ee128acb24eba74097289c6519b6729bb3b173317c409ea13`
- **API Backward Compatibility:** Preserved. `/api/diagnose/score` retains `ranking`, `excluded`, `status`, `identification`, and `sectionWarning`. Additive fields: `answerKey` on question answers/branches, `neutralState` on neutral tree outcomes, `valid_name`/`valid_AphiaID` on WoRMS taxonomy responses, and `release`/`api`/`graph` metadata on `/api/health`.
- **Untouched Guards Verified:** `eval/archive/`, S10 V29-locked protocol, `eval/results/v32/`, `client/src/assets/scs/revision_v32/`, and `eval/update_manuscript.py` were not modified or run. No manuscript DOCX was edited.

---

## Per-Task Summary, Proving Tests & Acceptance Criteria

### Task 1 — Disambiguate `AGG_Q2A` Duplicate `TUBULAR` Answer (`cefd558`, `6c6ca48`)
- **What changed:**
  - Updated source pipeline (`eval/bind_tree_vocabulary.py`) to assign a deterministic unique `answer_key` to every answer across all three decision trees (including `AGG_Q2A.TUBULAR_UNCOILED` → `AGG_Q3B` and `AGG_Q2A.TUBULAR_COILED` → `AGG_Q3C`), keeping `value: "TUBULAR"` and `constraint: {"CHR_06": ...}` untouched so the 104 path-to-observation vectors remain identical.
  - Added `api/src/services/treeValidation.js` and invoked it in `api/import_ontology.js` before clearing the graph to reject any duplicate `(question, value)` without distinct `answer_key` across all three trees; loaded `key: $answerKey` onto `ANSWER` edges.
  - Updated `api/src/controllers/diagnoseController.js` to return `answerKey` on all answers/branches, match by `answerKey`, preserve legacy `answerValue` support, and return **HTTP 409** with `matchingAnswerKeys` when `answerValue` is ambiguous.
  - Updated `client/src/pages/Fossils.js` to send `answerKey` and record the clicked button's own label in breadcrumbs/sidebar.
  - Made `api/src/db/neo4j.js` lazily initialized so unit tests without `api/.env` stay clean.
- **Proving tests:** `api/test/decisionTree.v33.test.js` (3 tests, Red → Green), `api/test/consistency.test.js`, and isolated Neo4j end-to-end crawl (`eval/run_v33_graph_checks.cjs` + `eval/crawl_v33_api.cjs`).
- **Acceptance criteria result:** **PASS.** On isolated Neo4j 5.26.2 with v33 loaded:
  - **78/78** questions reached (77 previously reachable + `AGG_Q3C`; see Open Items note on 78 total questions in Table IX vs. 77 reachable before the fix).
  - **75/75** genera reached (including `Ammodiscus` and `Glomospira`).
  - `"Tubular and coiled"` (`AGG_Q2A.TUBULAR_COILED`) routes to `AGG_Q3C`; `"Elongated tubular and uncoiled"` (`AGG_Q2A.TUBULAR_UNCOILED`) routes to `AGG_Q3B`; legacy `{nodeId: "AGG_Q2A", answerValue: "TUBULAR"}` returns HTTP **409**.
  - `consistency.test.js` observations and 104 decision paths remain unchanged.

### Task 2 — Neutral States (`NOT_OBSERVABLE` and `UNCERTAIN`) in Tree Walk (`03ea78e`)
- **What changed:**
  - Updated `api/src/controllers/diagnoseController.js` so `NOT_OBSERVABLE` and `UNCERTAIN` are handled identically as neutral states, echoing `neutralState` in the response. A `'*'` edge is followed **only** when `'*'` is a question's sole outgoing edge; otherwise both states return HTTP 200 with `reachableGenera` (including module via `BELONGS_TO`) and `availableBranches` (also handles `START` → all 75 genera).
  - Split UI controls in `client/src/pages/Fossils.js` and `client/src/contexts/LanguageContext.js` into two distinct buttons in TR/EN: **Gözlenemiyor / Not Observable** and **Emin değilim / Uncertain** (both Wizard and Scoring modes), with distinct result headers.
- **Proving tests:** `api/test/neutralStates.v33.test.js` (3 tests, Red → Green, including synthetic sole-`*` edge test) and isolated Neo4j API crawl (`eval/results/v33/api_crawl_v33.json`).
- **Acceptance criteria result:** **PASS.** Both `NOT_OBSERVABLE` and `UNCERTAIN` return HTTP **200** neutral outcomes with matching `neutralState`, `reachableGenera`, and `availableBranches` across all **78/78** questions (+ `START` = **158/158** requests), including wildcard questions `AGG_Q4H`, `AGG_Q4I`, `AGG_Q5E`, and `AGG_Q6B`.

### Task 3 — `/api/diagnose/score` Input Normalization & Validation (`f923326`)
- **What changed:**
  - Added strict `validateAndNormalizeScoreInput()` in `api/src/services/observationNormalization.js` using `api/data/characters.json` as the single source of truth, while keeping the VLM soft normalizer `normalizeObservations()` intact.
  - Converts value-encoded `UNCERTAIN` → `{value: null, state: "UNCERTAIN"}` (never collapsed to `NOT_OBSERVABLE`) and `NOT_OBSERVABLE`/`UNKNOWN` → `{value: null, state: "NOT_OBSERVABLE"}`.
  - Rejects invalid inputs with **HTTP 400 JSON** naming the offending `field`: unknown character ID (N07), out-of-vocabulary or cross-character value (N08), invalid `state` (N09), non-object `observations` (N10), unknown `module` (N11), and contradictory state/value pairs such as `state: "ABSENT"` with `value: "PRESENT"` or non-absence values (N12; per Section VI-A, `state: "ABSENT"` is valid only with `value: "ABSENT"` or `"NONE"`).
  - Added JSON syntax error middleware in `api/src/app.js` so malformed JSON returns **HTTP 400 JSON** rather than HTML (N15).
- **Proving tests:** `api/test/scoreValidation.v33.test.js` (6 tests covering N06–N15 + VLM compatibility, Red → Green) and live isolated Neo4j API checks (`eval/results/v33/api_crawl_v33.json`).
- **Acceptance criteria result:** **PASS.** `CHR_01` `UNCERTAIN` in both `{value: "UNCERTAIN", state: "PRESENT"}` and `{value: "UNCERTAIN"}` yields **75 active, 0 excluded, `module: null`** (N14); N06 & N13 retain HTTP 200 behavior; N07–N12 & N15 return HTTP 400 JSON with `field`; VLM `normalizeObservations()` remains 100% compatible.

### Task 4 — WoRMS Query (`extant_only=false`, 204, Synonyms & Cache Version) (`c94d0ea`)
- **What changed:**
  - Added `&extant_only=false` to `AphiaRecordsByName` in `api/src/services/wormsService.js`.
  - Handled HTTP `204` (No Content) cleanly as `not_found` across name, classification, and attribute lookups.
  - Exposed `status`, `valid_name`, and `valid_AphiaID` alongside `acceptedName`/`acceptedAphiaId` on `taxonomy` without altering ontology genus names.
  - Added `CACHE_VERSION = "v33_extant_false"` to automatically invalidate pre-v33 `WormsCache` entries.
  - Added live verification script `eval/verify_worms_v33.cjs` and saved output to `eval/results/v33_worms_verification.json`.
- **Proving tests:** `api/test/wormsService.test.js` (+4 mock tests, Red → Green) and live 75-genus verification (`eval/results/v33_worms_verification.json`).
- **Acceptance criteria result:** **PASS (exact distribution match):**
  - **70** accepted foraminiferal genera, including **`Idalina`** (`AphiaID 520932`, *Schlumberger & Munier-Chalmas, 1884*; molluscan homonym `761200` rejected).
  - **3** unaccepted synonyms: `Planocamerinoides` (848836) → `Nummulites` (520941), `Palaeonummulites` (848829) → `Nummulites` (520941), `Nummulitoides` (932109) → `Ranikothalia` (721537).
  - **2** not found (HTTP 204): `Chordoperculinoides`, `Pyrgoina`.

### Task 5 — `Borelis_D1` Rule Mapping Curation (`8a73838`) **[REQUIRES DOMAIN-EXPERT APPROVAL]**
- **What changed:**
  - Demoted `Borelis_D1` ("Main chamberlets accompanied by smaller secondary chamberlets/tier") to `mappings: []` in `eval/apply_audit_fixes.py`, `eval/bind_tree_vocabulary.py`, and regenerated `api/data/rule_chr_mapping.json` + `api/data/genera_porcelaneous.json`.
  - Added `curation` metadata matching `Alveolina_D3`: `date: "2026-12-11"`, `basis: "Section VIII-G diagnosis, v33"`, `reason`, and `independent_expert_validated: false`.
  - Updated `api/test/consistency.test.js` shared-rank top-3 count `79 → 78`.
- **Proving tests:** `api/test/borelisD1.v33.test.js` (3 tests, Red → Green) and full v33 offline pipeline (`eval/results/v33/literature_benchmark_results.json`, `eval/results/consistency_summary.json`).
- **Acceptance criteria result:** **PASS (exact counterfactual match, zero deviation):**
  - Published descriptions (5 core profiles): **0** false `CONFIRMED_GENUS` (was 2), **30.00%** top-1 (was 0%), **50.00%** top-3, **60.00%** coverage (`Pseudolacazina` #1 at 13 pts `PROBABLE_GENUS`; `Alveolina`/`Glomalveolina` tied #1 at 6 pts `CANDIDATE_GENUS`).
  - 104 decision paths: `CONFIRMED_GENUS` **19/27** (70.37%, unchanged), Acc@1 **34.16%** (unchanged), Acc@3 **58.45% → 57.48%** (`Borelis` rank 2 → 4), shared-rank top-3 **79 → 78**.
  - Unintended side benefit on 150 VLM panels: Acc@1 rose **3.33% → 5.00%** (Porcelaneous **0.00% → 6.76%**) and spurious `CONFIRMED_GENUS` fell **80 → 71**.

### Task 6 — Release Identity, Isolated Neo4j Verification & Full v33 Recomputation (`8900db0`, `6c6ca48`, `7558394`)
- **What changed:**
  - Added `api/src/services/releaseInfo.js` (deterministic sorted SHA-256 over `api/data/*.json`, `RELEASE_TAG=v33`, `gitCommit`).
  - Updated `api/import_ontology.js` to write `(:Release {tag, gitCommit, dataSha256, importedAt})` and assign deterministic `g.orderIndex` across all 75 genera (matching `rule_chr_mapping.json` order); added deterministic `ORDER BY` to `/score` Cypher queries in `api/src/controllers/diagnoseController.js` so live Neo4j tie-breaking matches the offline oracle 75/75.
  - Updated `api/src/controllers/healthController.js` to compare graph `(:Release)` vs. running API release and return `status: "version_mismatch"` on any mismatch.
  - Exposed `REACT_APP_RELEASE_TAG` in `client/webpack.config.js` and rendered `.site-footer-version` (`GeoKnow v33 · <short-sha>`) in `client/src/components/Footer.js`.
  - Updated `eval/*.py` scripts to default `FORAM_EVAL_RELEASE` to `v33`, recomputed the entire pipeline (excluding `update_manuscript.py`), regenerated `foram_ontology_v1.owl`, verified with HermiT + OWL API 3.4.3, produced S9 snapshot & `SHA256SUMS.txt` in `client/src/assets/scs/revision_v33/`, and wrote `eval/results/v33_number_diff.md`.
- **Proving tests:** `api/test/releaseHealth.v33.test.js` (4 tests, Red → Green), `eval/run_v33_graph_checks.cjs` (isolated Neo4j 5.26.2: **10/10 CQ**, **78/78 crawl**, **75/75 `probe_A2` exact oracle parity**, `version_mismatch` check), `eval/validate_ontology.py` (HermiT base + 4/4 negative controls), and `python -m unittest discover -s eval -p test_revision.py` (**7/7, 0 skipped**).
- **Acceptance criteria result:** **PASS.**

### Task 7 — Deployment Checklist, Script & Post-Deploy Smoke Plan
- **What changed:** Added `scripts/deploy_v33.md` and `scripts/deploy_v33.sh` with the 6-step production sequence (Neo4j backup → `npm --prefix api run import` → Render redeploy → `geoknow.asrlab.cloud` rebuild → `/api/health` + `dataSha256` verification → rollback) plus post-deploy smoke test (`eval/crawl_v33_api.cjs --with-probe-a2`) and live Figure 3 recapture commands.
- **Production status:** **NOT EXECUTED** — halted awaiting explicit human approval and operator-supplied environment variables.

### Task 8 — Single-Release Figure 3 Recapture (`466909d`)
- **What changed:** Created `eval/capture_v33_app.cjs` and captured all four Figure 3 panels from a single local isolated v33 installation (Neo4j 5.26.2 + local Express API + production-built v33 React bundle + live WoRMS for `Rhabdammina` AphiaID `112315`), each with its own JSON receipt (`input`, `response`, `releaseTag`, `dataSha256`) and unobstructed readable `GeoKnow v33 · c99ecad0` footer badge:
  - `client/src/assets/scs/revision_v33/figure3/Figure_3a_Rhabdammina_Wizard.png` + `Figure_3a_receipt.json`
  - `client/src/assets/scs/revision_v33/figure3/Figure_3b_Rhabdammina_WoRMS.png` + `Figure_3b_receipt.json`
  - `client/src/assets/scs/revision_v33/figure3/Figure_3c_ScenarioA_Ranking.png` + `Figure_3c_receipt.json`
  - `client/src/assets/scs/revision_v33/figure3/Figure_3d_ScenarioA_Exclusions.png` + `Figure_3d_receipt.json`
- **Acceptance criteria result:** **PASS (local isolated v33).** Ready to repeat against live `geoknow.asrlab.cloud` immediately after Task 7 approval and deployment.

---

## Final Verification Summary

| Check | Result |
|---|---|
| `npm --prefix api test` | **93/93 pass, 0 fail** |
| `python -m unittest discover -s eval -p test_revision.py` | **7/7 pass, 0 skipped** |
| `node client/scripts/check-syntax.cjs` | **Pass** |
| Isolated Neo4j 5.26.2 (`eval/run_v33_graph_checks.cjs`) | **10/10 CQ, 78/78 Q, 75/75 genera, 158/158 neutral, 75/75 `probe_A2` exact** |
| HermiT OWL validation (`eval/validate_ontology.py`) | **Base consistent + 4/4 negative controls detected** |
| Live WoRMS 75-genus verification (`eval/verify_worms_v33.cjs`) | **70 accepted (incl. Idalina 520932), 3 unaccepted synonyms, 2 not found** |
| Playwright Figure 3 local v33 capture (`eval/capture_v33_app.cjs`) | **4/4 panels + 4/4 receipts, 0 page errors, `GeoKnow v33 · c99ecad0` visible** |
| `eval/archive/`, S10 V29 lock, `eval/update_manuscript.py` | **Untouched** |
