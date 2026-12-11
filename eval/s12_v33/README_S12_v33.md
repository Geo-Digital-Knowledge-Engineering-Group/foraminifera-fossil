# Supplementary Material S12: live black-box retest of GeoKnow v33

This package adds the v33 retest of December 11, 2026 to S12. The package of the pre-repair test (1,705 requests) is unchanged and is not repeated here.

## Service under test

- API: `https://foraminifera-fossil.onrender.com`; client: `https://geoknow.asrlab.cloud`
- `/api/health` at start and at end: `status: "ok"`, `release.tag: "v33"`, `api.dataSha256 = graph.dataSha256 = 2263a8a6b158c097cf34f5a27b492013619efd485d2b0da422c704991512c999`
- The Release node was written at 2026-12-11T16:50:32.818Z by `api/scripts/sync-release-node.js` (commit `00be0a7`). The API process reports commit `62a96b1`. The two commits differ only in `releaseInfo.js` (CRLF/LF normalization of the digest), one unit test and the sync script. The data digest is identical.
- Master files were loaded in the browser from `raw.githubusercontent.com/datkanber/foraminifera-fossil/00be0a7…/api/data/`. Their SHA-256 digest was recomputed in the browser (`2263a8a6…`) and matched `/api/health`.
- Client: the author's Chrome (page origin `https://geoknow.asrlab.cloud`), driven by Claude in Chrome. All requests were read-only (GET/POST queries). No database was modified.

## Contents

| File | Content |
|---|---|
| `api_crawl_v33_live.json` | Summary of harness 1: exhaustive tree crawl (78/78 questions, 75/75 genera, AGG_Q2A coiled → AGG_Q3C, uncoiled → AGG_Q3B, legacy `TUBULAR` → HTTP 409); neutral states (158/158 HTTP 200 neutral outcomes); N06–N15 validation (all pass); probe_A2 (75/75 equal to the oracle); 70 repeated scenario-A requests (1 distinct body, median 752 ms); WoRMS via `/api/taxa/profile` (70 accepted / 3 unaccepted / 2 no record; rows identical to `eval/results/v33_worms_verification.json`) |
| `s12_live_v33_summary.json` | Harness 2 (S12 rerun): 1,057 seeded sets, live equal to the oracle on all sets (22/22 hash blocks), Table XIV live values, raw-file digest |
| `oracle_ideal_profiles_v33_offline.json` | Offline v33 oracle signature hashes of the 75 ideal profiles |
| `oracle_s12_v33_offline.json` | Offline v33 oracle results for all 1,057 S12 sets (per-set signature hash, status, metrics, block hashes) |
| `harness/browser_crawl_harness.js` | Source of harness 1, as run in the browser |
| `harness/browser_s12_harness.js` | Source of harness 2, as run in the browser (the generator is inlined from `gen_s12_v33.js`) |
| `harness/gen_s12_v33.js` | Seeded generator (same source in Node and browser) |
| `harness/oracle_s12_v33.cjs`, `harness/oracle_ideal_profiles_v33.cjs` | Node oracle scripts (`node <script> <repo-root> <out.json>`) using `api/src/services/scoring.js` |
| `S12_v33_live_raw_responses.json` | All 1,625 raw live responses (request, status, timing, body). Downloaded from the browser; 30,057,810 bytes; SHA-256 `f777241870eb78ec05374ddd4393a688bdf79d88e9bf44e97dd179ef529fb1d1`. It is added to the package once the author has uploaded it. |

## S12-v33 generator: a new protocol

The seeded script of the pre-repair S12 package was not available. The generator was therefore reimplemented from the description in Section VIII-H:

- Ideal profile of each genus (75): CHR_01 = module, then for each character the first mapped state of the M, D, and S rules in that order.
- Masked sets: 25%, 50%, or 75% of the non-CHR_01 characters of the ideal profile are set to `NOT_OBSERVABLE`. This gives 3 seeds × 75 genera = 225 sets per fraction. Masked characters are chosen by mulberry32 seeded with FNV-1a(`20261211|genus|fraction|repeat`).
- Mandatory violation (74): the first non-`ANY` mandatory rule with a non-CHR_01 mapping; its first character is set to the first controlled state that neither belongs to nor implies the rule's states.
- Contradictory addition (54): the first contradictory rule with a non-CHR_01 mapping; its pairs are added to the ideal profile.
- Wrong wall composition (75): CHR_01 is set to the next module (AGG → PORC → HYA → AGG).
- Decision paths (104): taken from `client/src/assets/scs/revision_v33/paths.json`.

That makes 1,057 sets in total, with SHA-256 `84b4c9d8356c1cb0079515f0d5bc7428cc93f4a2bbeeb9ec0fbe6f5efc731c16`. The same digest was obtained in Node and in the browser.

The masked rows match the pre-repair rows in design but not set by set. The mandatory-violation (74 sets) and wrong-wall rows reproduce the pre-repair set sizes, and the wrong-wall CONF rate of 21.3% equals the deterministic v33 oracle value.

## Verification of the live results against the oracle

Each live `/api/diagnose/score` response is reduced to the compact signature of `eval/crawl_v33_api.cjs`: status, identification, section warning, ranking (genus, score, matched and contradiction counts) and excluded genera with canonicalized mandatory-rule lines. The signature is key-sorted and hashed with SHA-256, and the per-set hashes are compared with the Node oracle in blocks of 50 (22 blocks). All 22 blocks are equal.

`SHA256SUMS.txt` lists the digests of all files of this package.
