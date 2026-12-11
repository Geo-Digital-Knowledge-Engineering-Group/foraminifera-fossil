# GeoKnow v32 → v33 Numerical Difference Report

**Release:** `v33` (`fix/v33-blackbox`) vs. `v32` (`f7cafc9`, 8 Dec 2026)  
**Primary driver of numerical changes:** Task 5 (`Borelis_D1` demoted to non-scoring observation hint per Section VIII-G diagnosis, pending domain-expert sign-off), Task 4 (live WoRMS query with `extant_only=false`), and Tasks 1–3/6 (new API tests, isolated Neo4j full crawl, Release identity).  
**Note:** No manuscript DOCX was edited. All v33 values were recomputed from scratch with `FORAM_EVAL_RELEASE=v33` (`eval/results/v33/` and `client/src/assets/scs/revision_v33/`).

---

## 1. Abstract

| Manuscript Metric | v32 | v33 | Delta | Source File |
|---|---:|---:|---:|---|
| Controlled morphological characters | 21 | 21 | 0 | `revision_v33/Table_II_Character_Inventory.csv` |
| Substantive character states | 131 | 131 | 0 | `revision_v33/knowledge_base_inventory.json` |
| Genera / modules | 75 / 3 | 75 / 3 | 0 | `revision_v33/knowledge_base_inventory.json` |
| Total rule cards | 708 | 708 | 0 | `revision_v33/Table_IV_Rule_Inventory.csv` |
| Decision paths excluding own leaf | 0 / 104 | 0 / 104 | 0 | `revision_v33/Table_XII_Internal_Consistency.csv` |
| Correct `CONFIRMED_GENUS` on paths | 19 / 27 (70.37%) | 19 / 27 (70.37%) | 0 | `revision_v33/Table_XII_Internal_Consistency.csv` |
| Monte Carlo 30% mask / 5% noise: A0 Acc@1 | 58.08% | 57.81% | -0.27 pp | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| Monte Carlo 30% mask / 5% noise: A0 Acc@3 | 72.71% | 72.51% | -0.20 pp | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| Monte Carlo 30% mask / 5% noise: B1 Acc@1 | 10.19% | 10.16% | -0.02 pp | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| Monte Carlo 30% mask / 5% noise: B1 Acc@3 | 27.86% | 27.79% | -0.07 pp | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| Zero-shot VLM 150 panels: Acc@1 | 3.33% | 5.00% | +1.67 pp | `revision_v33/Table_XVI_Panel_Results.csv` |
| Zero-shot VLM 150 panels: Acc@3 | 12.33% | 13.00% | +0.67 pp | `revision_v33/Table_XVI_Panel_Results.csv` |
| Five published descriptions: A0 Acc@1 | 0% | 30.00% | +30.00 pp | `eval/results/v33/literature_benchmark_results.json` |
| Five published descriptions: A0 Acc@3 | 50% | 50.00% | 0.00 pp | `eval/results/v33/literature_benchmark_results.json` |

---

## 2. Knowledge Base, Audit, Trees, and Ontology Inventory (Tables II, IV, VII, IX)

| Metric | v32 | v33 | Delta | Source File |
|---|---:|---:|---:|---|
| Characters / substantive states / total coded values (Table II) | 21 / 131 / 171 | 21 / 131 / 171 | 0 | `revision_v33/Table_II_Character_Inventory.csv` |
| Total rules (Table IV) | 708 | 708 | 0 | `revision_v33/Table_IV_Rule_Inventory.csv` |
| Scoring rules (Table IV) | 494 (69.77%) | 493 (69.63%) | -1 (-0.14 pp) | `revision_v33/Table_IV_Rule_Inventory.csv` |
| Scoring `D` (Diagnostic) rules (Table IV) | 98 | 97 | -1 | `revision_v33/Table_IV_Rule_Inventory.csv` |
| Non-scoring rules (Section IV-B, IX) | 214 | 215 | +1 | `revision_v33/knowledge_base_inventory.json` |
| Character-only rules | 10 | 10 | 0 | `revision_v33/knowledge_base_inventory.json` |
| Rules without any mapping | 204 | 205 | +1 | `revision_v33/knowledge_base_inventory.json` |
| Total mapping records / with value | 540 / 527 | 539 / 526 | -1 / -1 | `revision_v33/knowledge_base_inventory.json` |
| Mapping confidence HIGH / MEDIUM / LOW | 363 / 155 / 22 | 363 / 154 / 22 | 0 / -1 / 0 | `revision_v33/knowledge_base_inventory.json` |
| Audit (a–i) counts (Section IV-B) | 0,0,4,0,20,2,0,0,0 | 0,0,4,0,20,3,0,0,0 | `(f)`: +1 | `revision_v33/audit_counts.json` |
| Genera without scored diagnostic rule `(f)` | 2 (`Alveolina`, `Psammosphaera`) | 3 (`Alveolina`, `Borelis`, `Psammosphaera`) | +1 (`Borelis`) | `revision_v33/knowledge_base_inventory.json` |
| Decision tree questions / paths / genera (Table IX) | 78 / 104 / 75 | 78 / 104 / 75 | 0 | `revision_v33/Table_IX_Tree_Inventory.csv` |
| OWL RDF triples (Table VII) | 9,741 | 9,738 | -3 | `revision_v33/Table_VII_Ontology_Metrics.json` |
| OWL total axioms (Table VII) | 9,343 | 9,340 | -3 | `revision_v33/Table_VII_Ontology_Metrics.json` |
| OWL logical axioms (Table VII) | 7,098 | 7,095 | -3 | `revision_v33/Table_VII_Ontology_Metrics.json` |
| OWL TBox / RBox / ABox axioms (Table VII) | 77 / 4 / 7,017 | 77 / 4 / 7,014 | 0 / 0 / -3 | `revision_v33/Table_VII_Ontology_Metrics.json` |
| OWL `ObjectPropertyAssertion` / `DataPropertyAssertion` | 1,737 / 4,205 | 1,736 / 4,203 | -1 / -2 | `revision_v33/Table_VII_Ontology_Metrics.json` |
| HermiT base consistency + negative controls | Consistent; 4/4 detected | Consistent; 4/4 detected | Unchanged | `eval/results/v33/ontology_validation.json` |

---

## 3. Table XI — Worked Example (Scenarios A & B)

| Metric | v32 | v33 | Delta | Source File |
|---|---:|---:|---:|---|
| Scenario A: `Ammodiscus` score / status | 19 / `CONFIRMED_GENUS` | 19 / `CONFIRMED_GENUS` | 0 | `api/test/scoring.table13.test.js` |
| Scenario A: `Glomospira` / runner-up (`Rhizammina`) / margin Δ | 4 / 7 / 12 | 4 / 7 / 12 | 0 | `api/test/scoring.table13.test.js` |
| Scenario A: excluded genera | 18 | 18 | 0 | `eval/results/v33/api_crawl_v33.json` |
| Scenario B (`CHR_07 = NOT_OBSERVABLE`): `Ammodiscus` score / status / Δ | 14 / `CONFIRMED_GENUS` / 7 | 14 / `CONFIRMED_GENUS` / 7 | 0 | `api/test/scoring.table13.test.js` |

---

## 4. Table XII & Section VIII-B — Internal Consistency (104 Decision Paths)

| Module / Metric | v32 | v33 | Delta | Source File |
|---|---:|---:|---:|---|
| Agglutinated (36 paths): unique 1st / tied 1st / top-3 / excl. / CONF. | 11 / 10 / 29 / 0 / 7/12 | 11 / 10 / 29 / 0 / 7/12 | 0 | `revision_v33/Table_XII_Internal_Consistency.csv` |
| Porcelaneous (42 paths): unique 1st / tied 1st / top-3 / excl. / CONF. | 12 / 17 / 34 / 0 / 7/8 | 12 / 17 / 33 / 0 / 7/8 | top-3: -1 (`Borelis` rank 2 → 4) | `revision_v33/Table_XII_Internal_Consistency.csv` |
| Hyaline (26 paths): unique 1st / tied 1st / top-3 / excl. / CONF. | 9 / 4 / 16 / 0 / 5/7 | 9 / 4 / 16 / 0 / 5/7 | 0 | `revision_v33/Table_XII_Internal_Consistency.csv` |
| **All (104 paths): unique 1st / tied 1st / top-3 / excl. / CONF.** | 32 / 31 / 79 / 0 / 19/27 | 32 / 31 / 78 / 0 / 19/27 | top-3: -1 | `revision_v33/Table_XII_Internal_Consistency.csv` |
| `CONFIRMED_GENUS` leaf-identification precision | 70.37% (19/27) | 70.37% (19/27) | 0.00 pp | `revision_v33/V33_NUMERICAL_SUMMARY.json` |
| Tie-fractional Acc@1 (Section VIII-B) | 34.16% (34.1613%) | 34.16% (34.1613%) | 0.00 pp | `revision_v33/V33_NUMERICAL_SUMMARY.json` |
| Tie-fractional Acc@3 (Section VIII-B) | 58.45% (58.4455%) | 57.48% (57.4840%) | -0.96 pp | `revision_v33/V33_NUMERICAL_SUMMARY.json` |
| Coverage (Section VIII-B) | 90.38% (90.3846%) | 90.38% (90.3846%) | 0.00 pp | `revision_v33/Table_XV_All_33_Configurations.csv` |

---

## 5. Table XIII & Section VIII-C — Monte Carlo Comparison (12,000 Inputs / 24,000 Evaluations, Seed 20261111)

| Mask / Noise | Model | Acc@1 v32 → v33 (Δ pp) | Acc@3 v32 → v33 (Δ pp) | False Excl. v32 → v33 | Coverage v32 → v33 | ΔAcc@1 (A0−B1, 95% CI) v32 → v33 | Source File |
|---|---|---:|---:|---:|---:|---:|---|
| 0% / 0% | A0 | 93.33% → 92.67% (-0.67) | 98.67% → 98.67% (0.00) | 0.00% → 0.00% | 98.67% → 98.67% | +67.81 [61.24, 73.99] → +67.18 [60.61, 73.70] | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| 0% / 0% | B1 | 25.52% → 25.49% (-0.03) | 57.23% → 57.13% (-0.10) | 0.00% → 0.00% | 100.00% → 100.00% | — | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| 0% / 5% | A0 | 80.00% → 79.43% (-0.57) | 86.53% → 86.53% (0.00) | 11.13% → 11.13% | 95.33% → 95.33% | +59.08 [53.27, 64.74] → +58.54 [52.85, 64.22] | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| 0% / 5% | B1 | 20.92% → 20.89% (-0.03) | 46.87% → 46.78% (-0.09) | 17.20% → 17.20% | 97.27% → 97.27% | — | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| 10% / 0% | A0 | 90.90% → 90.50% (-0.40) | 98.53% → 98.53% (0.00) | 0.00% → 0.00% | 98.67% → 98.67% | +68.18 [61.69, 74.14] → +67.81 [61.55, 73.82] | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| 10% / 0% | B1 | 22.72% → 22.69% (-0.03) | 53.14% → 53.04% (-0.10) | 1.27% → 1.27% | 100.00% → 100.00% | — | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| **10% / 5%** | **A0** | **79.17% → 78.80% (-0.37)** | **87.49% → 87.49% (0.00)** | **9.93% → 9.93%** | **95.73% → 95.73%** | **+60.23 [54.46, 65.55] → +59.89 [54.23, 65.21]** | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| 10% / 5% | B1 | 18.94% → 18.91% (-0.03) | 44.34% → 44.26% (-0.09) | 17.07% → 17.07% | 98.47% → 98.47% | — | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| 30% / 0% | A0 | 65.37% → 65.07% (-0.30) | 80.36% → 80.23% (-0.13) | 0.00% → 0.00% | 83.67% → 83.67% | +53.44 [46.99, 59.65] → +53.16 [46.63, 59.32] | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| 30% / 0% | B1 | 11.93% → 11.90% (-0.02) | 32.38% → 32.31% (-0.06) | 1.87% → 1.87% | 88.00% → 88.00% | — | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| **30% / 5%** | **A0** | **58.08% → 57.81% (-0.27)** | **72.71% → 72.51% (-0.20)** | **6.87% → 6.93%** | **81.00% → 81.00%** | **+47.89 [41.90, 53.56] → +47.65 [41.75, 53.20]** | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| 30% / 5% | B1 | 10.19% → 10.16% (-0.02) | 27.86% → 27.79% (-0.07) | 13.27% → 13.33% | 87.53% → 87.53% | — | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| 50% / 0% | A0 | 37.29% → 36.93% (-0.36) | 54.38% → 53.38% (-1.00) | 0.00% → 0.00% | 60.80% → 59.67% | +30.81 [24.67, 37.05] → +30.53 [24.14, 36.83] | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| 50% / 0% | B1 | 6.48% → 6.41% (-0.07) | 18.77% → 18.55% (-0.22) | 1.60% → 1.60% | 69.33% → 68.00% | — | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| **50% / 5%** | **A0** | **34.14% → 33.81% (-0.33)** | **50.01% → 49.08% (-0.93)** | **5.00% → 5.00%** | **58.80% → 57.67%** | **+28.22 [22.50, 33.88] → +27.95 [22.11, 33.63]** | `revision_v33/Table_XIII_Monte_Carlo.csv` |
| 50% / 5% | B1 | 5.92% → 5.85% (-0.07) | 17.09% → 16.89% (-0.20) | 9.00% → 9.00% | 69.20% → 67.87% | — | `revision_v33/Table_XIII_Monte_Carlo.csv` |

- **Realized masking (10% / 30% / 50%):** `7.52% / 32.03% / 54.58%` (v32) → `7.54% / 32.13% / 54.75%` (v33) (`Borelis` now has 1 fewer mapped character in its synthetic profile).
- **Realized noise (0% / 10% / 30% / 50% mask at 5% noise):** `5.05% / 4.96% / 4.74% / 4.60%` (v32) → `5.07% / 4.98% / 4.78% / 4.64%` (v33) — manuscript range `4.6%–5.0%` becomes `4.6%–5.1%`.
- **Section VIII-C inline A0−B1 advantage (10% / 30% / 50% mask, 5% noise):** `60.2, 47.9, 28.2 pp` → `59.9, 47.6, 28.0 pp`.
- **Section VIII-F inline clean 5%-noise reference:** `80.0%` → `79.4%`.

---

## 6. Table XIV & Section VIII-H — Black-Box Verification (Offline Oracle & Isolated Live Neo4j)

| Test (Table XIV) | n | v32 (offline) | v33 (offline / isolated live) | Delta | Notes & Source |
|---|---:|---:|---:|---:|---|
| Ideal profile live vs. oracle exact match (`probe_A2`) | 75 | — | **75/75 (100%)** | Live parity on isolated v33 | `eval/results/v33/api_crawl_v33.json` |
| Ideal profile: genus ranked first alone | 75 | 86.7% (65/75) | **85.3% (64/75)** | -1.3 pp (`Borelis` now tied #1 w/ `Glomalveolina` at 12 pts) | Deterministic oracle comparison |
| Ideal profile: genus within top three | 75 | 100% (75/75) | **100% (75/75)** | 0 | Deterministic oracle comparison |
| Genera excluded by own ideal profile | 75 | 0 | **0** | 0 | Deterministic oracle comparison |
| Unsatisfiable genus definitions | 75 | 0 | **0** | 0 | Deterministic oracle comparison |
| Mandatory violation excludes genus | 74 | 100% (74/74) | **100% (74/74)** | 0 | Deterministic oracle comparison |
| Wrong wall composition: `CONFIRMED_GENUS` | 75 | 21.3% (16/75) | **21.3% (16/75)** | 0 | Deterministic oracle comparison |
| 25% / 50% / 75% masked rows (n=225 each) | 225 | 97.8/2.7%, 95.6/4.0%, 92.0/98.7% | *Re-run S12 `v32_offline.cjs` post-deploy* | Local seeded check shows 0 change at 25% & 75%; +1.33 pp INDET at 50% | Exact S12 PRNG lives in external S12 package |
| Exhaustive tree crawl: questions reached | 78 | 77/78 (`AGG_Q3C` unreachable) | **78/78 (`AGG_Q3C` reached)** | +1 question | `eval/results/v33/api_crawl_v33.json` |
| Exhaustive tree crawl: genera reached | 75 | 74/75 (`Ammodiscus` unreachable) | **75/75 (`Ammodiscus` reached)** | +1 genus | `eval/results/v33/api_crawl_v33.json` |
| Neutral states (`NOT_OBSERVABLE` & `UNCERTAIN`) | 78×2 + START | `UNCERTAIN` 404 at 73/77, `*` at 4/77 | **158/158 HTTP 200 neutral outcomes** | Fixed | `eval/results/v33/api_crawl_v33.json` |
| `/score` negative validation N06–N15 | 10 cases | N07–N12 accepted; N14 excluded 75/75; N15 HTML | **All N06–N15 pass** (400 JSON w/ `field`; N14 75 active/0 excl.) | Fixed | `eval/results/v33/api_crawl_v33.json` |

---

## 7. Supplementary Table S11-1 & Section VIII-D — Counterfactual Ablations (A0–A7)

| Config | Path Acc@1 v32 → v33 | Path Acc@3 v32 → v33 | Path Excl. | Path CONF. (corr/tot) | Panel Acc@1 v32 → v33 | Panel Acc@3 v32 → v33 | Panel Excl. | Source |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| A0 | 34.16% → 34.16% | **58.45% → 57.48%** | 0.00% | 19 / 27 | **3.33% → 5.00%** | **12.33% → 13.00%** | 43.33% | `revision_v33/Table_XIV_Ablations.csv` |
| A1 | 8.17% → 8.17% | 13.46% → 13.46% | 82.69% | 5 / 10 | **4.00% → 5.67%** | 10.56% → 10.56% | 45.33% | `revision_v33/Table_XIV_Ablations.csv` |
| A2 | 30.56% → 30.56% | 53.25% → 53.25% | 6.73% | 17 / 28 | 3.33% → 3.33% | 10.56% → 10.56% | 46.67% | `revision_v33/Table_XIV_Ablations.csv` |
| A3 | 33.36% → 33.36% | **57.00% → 56.04%** | 0.00% | 20 / 28 | **3.33% → 5.00%** | **12.22% → 12.89%** | 43.33% | `revision_v33/Table_XIV_Ablations.csv` |
| A4 | 35.12% → 35.12% | **60.85% → 59.89%** | 0.00% | 18 / 30 | **4.00% → 5.67%** | **11.39% → 12.06%** | 43.33% | `revision_v33/Table_XIV_Ablations.csv` |
| A5 | 34.16% → 34.16% | **58.45% → 57.48%** | 0.00% | 19 / 27 | **3.33% → 5.00%** | **12.33% → 13.00%** | 43.33% | `revision_v33/Table_XIV_Ablations.csv` |
| A6 | 34.16% → 34.16% | **58.45% → 57.48%** | 0.00% | 19 / 27 | **3.33% → 5.00%** | **12.33% → 13.00%** | 43.33% | `revision_v33/Table_XIV_Ablations.csv` |
| A7 | 11.87% → 11.87% | 28.89% → 28.89% | 0.00% | 0 / 0 | 4.08% → 4.08% | 11.79% → 11.79% | 43.33% | `revision_v33/Table_XIV_Ablations.csv` |

- **Section VIII-D inline numbers:** A1 path Acc@3 drop `58.4% → 13.5%` becomes `57.5% → 13.5%`; drafted sheets range `Acc@1 3.3%–4.1%, Acc@3 10.6%–12.3%` becomes `Acc@1 3.3%–5.7%, Acc@3 10.6%–13.0%`.

---

## 8. Supplementary Table S11-2 & Section VIII-E — Weight & Threshold Sensitivity (33 Configurations)

| Configuration / Summary | v32 | v33 | Delta | Source File |
|---|---:|---:|---:|---|
| Path weight-variant RBO range (S1–S4b) | 0.93251–0.99115 | 0.93329–0.99115 | +0.00078 on lower bound (`S2_M_gt_D`) | `revision_v33/V33_NUMERICAL_SUMMARY.json` |
| Path threshold RBO (all 27 S5 settings) | 1.00000 | 1.00000 | 0 | `revision_v33/Table_XV_All_33_Configurations.csv` |
| Path `CONFIRMED_GENUS` at δ = 1 / 2 / 3 | 27 / 25 / 18 | 27 / 25 / 18 | 0 | `revision_v33/V33_NUMERICAL_SUMMARY.json` |
| Path at τ_obs = 3: coverage / Acc@1 / Acc@3 | 78.85% / 29.83% / 50.27% | 78.85% / 29.83% / 49.31% | Acc@3: -0.96 pp | `revision_v33/Table_XV_All_33_Configurations.csv` |
| Path Acc@3: S1 / S2 / S3 / S4a / S4b | 59.17 / 61.06 / 60.13 / 58.45 / 58.45% | 58.69 / 61.06 / 59.17 / 57.48 / 57.48% | -0.48 / 0 / -0.96 / -0.96 / -0.96 pp | `revision_v33/Table_XV_All_33_Configurations.csv` |
| Panel Acc@1 range across all 33 settings | 3.33%–5.44% | **4.67%–5.61%** | Min +1.33 pp, Max +0.16 pp | `revision_v33/Table_XV_All_33_Configurations.csv` |
| Panel `CONFIRMED_GENUS` at δ = 1 / 2 / 3 | 80 / 71 / 51 | **71 / 63 / 51** | -9 / -8 / 0 | `revision_v33/Table_XV_All_33_Configurations.csv` |

---

## 9. Supplementary Table S11-3 & Section VIII-F — Zero-Shot VLM Stress Test (150 Panels)

| Stratum | n | Acc@1 [95% CI] v32 → v33 | Acc@3 [95% CI] v32 → v33 | Coverage | Ref. Excl. [95% CI] | Source |
|---|---:|---:|---:|---:|---:|---|
| **ALL** | 150 | **3.33% [1.06, 5.95] → 5.00% [2.31, 7.95]** | **12.33% [7.12, 17.98] → 13.00% [7.51, 18.74]** | 88.67% | 43.33% [31.54, 55.70] | `revision_v33/Table_XVI_Panel_Results.csv` |
| Cohort: Additional articles | 28 | 1.19% [0.00, 2.70] → 1.19% [0.00, 2.70] | 10.71% [0.00, 15.45] → 10.71% [0.00, 15.45] | 96.43% | 35.71% [16.67, 55.56] | `revision_v33/Table_XVI_Panel_Results.csv` |
| Cohort: KB reference book | 122 | **3.83% [1.08, 6.84] → 5.87% [2.56, 9.06]** | **12.70% [6.54, 19.22] → 13.52% [6.85, 20.36]** | 86.89% | 45.08% [31.15, 59.29] | `revision_v33/Table_XVI_Panel_Results.csv` |
| Module: AGGLUTINATED | 33 | 5.05% [0.85, 11.11] → 5.05% [0.85, 11.11] | 21.21% [8.70, 34.85] → 21.21% [8.70, 34.85] | 100.00% | 30.30% [13.64, 52.17] | `revision_v33/Table_XVI_Panel_Results.csv` |
| **Module: PORCELANEOUS** | 37 | **0.00% [0.00, 0.00] → 6.76% [2.00, 11.84]** | **10.81% [3.57, 16.67] → 13.51% [4.00, 23.68]** | 91.89% | 35.14% [13.16, 51.72] | `revision_v33/Table_XVI_Panel_Results.csv` |
| Module: HYALINE | 80 | 4.17% [0.72, 8.75] → 4.17% [0.72, 8.75] | 9.38% [3.82, 17.27] → 9.38% [3.82, 17.27] | 82.50% | 52.50% [34.00, 69.23] | `revision_v33/Table_XVI_Panel_Results.csv` |

- **Confidence state counts (150 panels):** `CONFIRMED_GENUS` `80 → 71` (-9 spurious `Borelis` confirmations; still `2` correct!), `CANDIDATE_GENUS` `51 → 60` (+9), `PROBABLE_GENUS` `2 → 2`, `INDETERMINATE` `17 → 17`.
- **Section VIII-F inline ceiling:** "no cohort or module exceeded 5.1% Acc@1" → becomes **6.76%** (`PORCELANEOUS` 6.76%, KB book cohort 5.87%; `Ranikothalia` still displayed first for 34/122 book panels across 16 genera).
- **Normalization details (unchanged):** 2 raw `(value, state)` tuples changed, 0 neutral promotions, 496 entries differing from legacy across 130 panels, 14 displayed genera and 12 states changed, `phi_max = 0.50`. Legacy-normalized paired baseline: `2.67%/11.67%` (v32) → `4.33%/12.33%` (v33).

---

## 10. Section VIII-G — Published Taxon Descriptions (5 Core Profiles)

| Metric / Case | v32 | v33 | Delta | Source File |
|---|---:|---:|---:|---|
| A0 Top-1 agreement (Acc@1) | 0.00% | **30.00%** | +30.00 pp | `eval/results/v33/literature_benchmark_results.json` |
| A0 Top-3 agreement (Acc@3) | 50.00% | **50.00%** | 0.00 pp | `eval/results/v33/literature_benchmark_results.json` |
| A0 Coverage / Reference exclusion | 60.00% / 40.00% | **60.00% / 40.00%** | 0 | `eval/results/v33/literature_benchmark_results.json` |
| A0 False `CONFIRMED_GENUS` outputs | 2 (`Borelis`) | **0** | -2 | `eval/results/v33/literature_benchmark_results.json` |
| A0 `LIT_02` (*Pseudolacazina oeztemueri*) | `CONFIRMED_GENUS` (`Borelis`, 14 vs 13) | **`PROBABLE_GENUS` (`Pseudolacazina`, 13 pts, rank #1)** | Resolved | `eval/results/v33/literature_benchmark_results.json` |
| A0 `LIT_03` (*Alveolina haymanaensis*) | `CONFIRMED_GENUS` (`Borelis`, 8 vs 6) | **`CANDIDATE_GENUS` (`Alveolina` tied w/ `Glomalveolina`, 6 pts)** | Resolved | `eval/results/v33/literature_benchmark_results.json` |
| B1 Top-1 / Top-3 / Coverage / Excl. | 5.16% / 15.47% / 100% / 40% | 5.16% / 15.47% / 100% / 40% | 0 | `eval/results/v33/literature_benchmark_results.json` |

---

## 11. Section IX — Live WoRMS Verification (75 Genera)

| Metric | v32 (Nov 9, 2026, without `extant_only=false`) | v33 (Dec 11, 2026, with `extant_only=false`) | Delta | Source File |
|---|---:|---:|---:|---|
| Accepted foraminiferal records | 41 usable (42 raw − 1 molluscan homonym) | **70 accepted** | +29 | `eval/results/v33_worms_verification.json` |
| Unaccepted synonyms (with `valid_name` / `valid_AphiaID`) | 1 flagged (`Planocamerinoides`) | **3 unaccepted** (`Planocamerinoides`→`Nummulites` 520941; `Palaeonummulites`→`Nummulites` 520941; `Nummulitoides`→`Ranikothalia` 721537) | +2 resolved | `eval/results/v33_worms_verification.json` |
| No WoRMS record (HTTP 204) | 33 | **2** (`Chordoperculinoides`, `Pyrgoina`) | -31 | `eval/results/v33_worms_verification.json` |
| `Idalina` | Rejected homonym 761200; foraminifer unresolved | **Accepted** (`AphiaID 520932`, *Schlumberger & Munier-Chalmas, 1884*) | Resolved | `eval/results/v33_worms_verification.json` |

---

## 12. Automated Test & Verification Counts

| Verification Suite | v32 Manuscript | Commit `f7cafc9` | v33 | Delta vs. v32 Manuscript | Source File |
|---|---:|---:|---:|---:|---|
| `npm --prefix api test` | 55 | 70 (+15 expert-study & retired-interface tests) | **93** (+23 v33 tests across Tasks 1–6) | **+38** | `eval/results/v33/api_tests.txt` |
| `python -m unittest discover -s eval -p test_revision.py` | 7 | 7 (1 skipped w/o env) | **7 (0 skipped)** | 0 | `eval/test_revision.py` |
| Cypher Competency Queries (`CQ1–CQ10`) | 10 / 10 | 10 / 10 | **10 / 10** | 0 | `eval/results/v33/competency_queries.json` |
| Isolated Neo4j API tree crawl | — | — | **78/78 questions, 75/75 genera, 158/158 neutral** | New | `eval/results/v33/api_crawl_v33.json` |
| Isolated Neo4j `probe_A2` oracle parity | — | — | **75/75 exact** | New | `eval/results/v33/api_crawl_v33.json` |
| HermiT classification & negative controls | Base + 4/4 | Base + 4/4 | **Base + 4/4** | 0 | `eval/results/v33/ontology_validation.json` |
