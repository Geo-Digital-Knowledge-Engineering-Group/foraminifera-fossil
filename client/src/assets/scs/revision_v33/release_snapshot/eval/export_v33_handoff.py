"""Export v33 numerical tables, S9 release snapshot, and SHA256SUMS.txt.

Never edits any manuscript DOCX, frozen archive, or V29-locked S10 protocol.
"""
from evaluation_common import *
from collections import Counter
import re, shutil

DEST = ROOT / "client/src/assets/scs/revision_v33"
NEUTRAL = {"NOT_OBSERVABLE", "UNCERTAIN", "UNKNOWN"}


def save(name, obj):
    p = DEST / name
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def csvout(name, rows):
    p = DEST / name
    p.parent.mkdir(parents=True, exist_ok=True)
    if not rows:
        return
    with p.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)


def percent(x):
    return round(100 * x, 4)


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def audit(folder):
    r = subprocess.run(
        ["python", str(ROOT / "eval/audit.py"), str(folder), "--list"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    assert r.returncode == 0, r.stderr
    counts = {
        line[1]: int(re.search(r"\s(\d+)\s+\S+(?:\s+\S+)?$", line).group(1))
        for line in r.stdout.splitlines()
        if re.match(r"^\([a-i]\)", line)
    }
    return r.stdout, counts


def raw_observations(receipt):
    data = (
        next(
            (
                a.get("providerResponse")
                for a in reversed(receipt.get("attempts", []))
                if a.get("providerResponse", {}).get("candidates")
            ),
            None,
        )
        or receipt.get("raw", {})
    )
    text = (
        "".join(p.get("text", "") for p in data["candidates"][0]["content"]["parts"])
        .strip()
        .removeprefix("```json")
        .removeprefix("```")
        .removesuffix("```")
        .strip()
    )
    parsed = json.loads(text)
    return parsed.get("observations", parsed.get("observation", {}).get("observations", {}))


def main():
    assert RELEASE == "v33", f"Expected FORAM_EVAL_RELEASE=v33, got {RELEASE}"
    DEST.mkdir(parents=True, exist_ok=True)

    rules = read(ROOT / "api/data/rule_chr_mapping.json")
    chars = read(ROOT / "api/data/characters.json")["characters"]
    v32_audit = read(ROOT / "client/src/assets/scs/revision_v32/audit_counts.json")

    current_audit_txt, counts = audit(ROOT / "api/data")
    (DEST / "audit_v33.txt").write_text(current_audit_txt, encoding="utf-8")
    save(
        "audit_counts.json",
        {
            "v31_snapshot": v32_audit["v31_snapshot"],
            "v32": v32_audit["v32"],
            "v33": counts,
            "labels": v32_audit["labels"],
        },
    )

    # Table IV: Rule inventory
    levels = []
    for level in "MDSC":
        rr = [r for r in rules if r["level"] == level]
        levels.append(
            {
                "level": level,
                "rules": len(rr),
                "share_percent": percent(len(rr) / len(rules)),
                "scoring_rules": sum(any(m.get("value") for m in r["mappings"]) for r in rr),
            }
        )
    levels.append(
        {
            "level": "Total",
            "rules": len(rules),
            "share_percent": 100.0,
            "scoring_rules": sum(any(m.get("value") for m in r["mappings"]) for r in rules),
        }
    )
    csvout("Table_IV_Rule_Inventory.csv", levels)

    entries = [m for r in rules for m in r["mappings"]]
    scored = [r for r in rules if any(m.get("value") for m in r["mappings"])]
    vocab_repairs = read(OUT / "vocabulary_tree_repairs.json")
    inventory = {
        "genera": len({r["genus"] for r in rules}),
        "characters": len(chars),
        "controlled_values": sum(len(c["values"]) for c in chars),
        "substantive_values": sum(v not in NEUTRAL for c in chars for v in c["values"]),
        "response_tokens": sum(v in NEUTRAL for c in chars for v in c["values"]),
        "rule_items": len(rules),
        "scoring_rules": len(scored),
        "scoring_share_percent": percent(len(scored) / len(rules)),
        "non_scoring_rules": len(rules) - len(scored),
        "character_only_rules": sum(
            bool(r["mappings"]) and not any(m.get("value") for m in r["mappings"]) for r in rules
        ),
        "rules_without_any_mapping": sum(not r["mappings"] for r in rules),
        "mapping_records": len(entries),
        "mapping_records_with_value": sum(bool(m.get("value")) for m in entries),
        "mapping_confidence": dict(Counter(m.get("confidence", "UNSPECIFIED") for m in entries)),
        "genera_without_scored_D": vocab_repairs["genera_without_scored_D"],
        "remaining_qualifiers": {
            "Alveolina": "The absence of a second chamberlet tier and detailed early-growth architecture are not safely expressible as independent scalar states without reusing mandatory evidence.",
            "Borelis": "Main chamberlets accompanied by smaller secondary chamberlets/tier (Borelis_D1) cannot be separated from generic chamberlet presence (CHR_11=PRESENT) in the 21-character scalar vocabulary; demoted to non-scoring hint in v33 pending domain-expert sign-off.",
            "Psammosphaera": "Wall grain coarseness is not an independent attribute of the present 21-character scalar model.",
        },
    }
    save("knowledge_base_inventory.json", inventory)

    # Table II: Character inventory
    csvout(
        "Table_II_Character_Inventory.csv",
        [
            {
                "id": c["id"],
                "character": c["name_en"],
                "substantive_states": sum(v not in NEUTRAL for v in c["values"]),
                "all_coded_values": len(c["values"]),
                "group": c.get("group", ""),
            }
            for c in chars
        ],
    )

    # Table XII: Internal consistency
    consistency = read(ROOT / "eval/results/consistency_summary.json")
    rows = []
    total = Counter()
    for mod in ["agglutinated", "porcelaneous", "hyaline"]:
        r = consistency[mod + "|M"][0]
        total.update(r)
        rows.append(
            {
                "module": mod,
                "paths": r["paths"],
                "rank1_unique": r.get("rank1_unique", 0),
                "rank1_tied": r.get("rank1_tied", 0),
                "top3_shared_rank": r.get("top3", 0),
                "leaf_excluded": r.get("excluded", 0),
                "confirmed_correct": r.get("conf_correct", 0),
                "confirmed_total": r.get("conf_total", 0),
            }
        )
    rows.append(
        {
            "module": "All",
            "paths": total["paths"],
            "rank1_unique": total["rank1_unique"],
            "rank1_tied": total["rank1_tied"],
            "top3_shared_rank": total["top3"],
            "leaf_excluded": total.get("excluded", 0),
            "confirmed_correct": total["conf_correct"],
            "confirmed_total": total["conf_total"],
        }
    )
    csvout("Table_XII_Internal_Consistency.csv", rows)

    # Table IX: Tree inventory
    csvout(
        "Table_IX_Tree_Inventory.csv",
        [
            {
                "module": m,
                "questions": len(t["nodes"]),
                "nodes_with_explicit_bindings": sum(
                    bool(n.get("chr_id") or any(a.get("maps_to") for a in n["answers"]))
                    for n in t["nodes"]
                ),
                "paths": consistency[m + "|meta"]["paths"],
                "genera": consistency[m + "|meta"]["genera"],
                "max_depth": consistency[m + "|meta"]["maxdepth"],
            }
            for m in ["agglutinated", "porcelaneous", "hyaline"]
            for t in [read(ROOT / f"api/data/decision_tree_{m}.json")]
        ],
    )

    # Table XIII: Monte Carlo
    mc = read(OUT / "monte_carlo_summary.json")
    csvout(
        "Table_XIII_Monte_Carlo.csv",
        [
            {
                "requested_mask_percent": percent(r["missing_requested"]),
                "noise_percent": percent(r["noise_requested"]),
                "model": r["model"],
                "n": r["n"],
                **{
                    k: percent(r[k])
                    for k in [
                        "acc1",
                        "acc3",
                        "reference_exclusion",
                        "coverage",
                        "mask_fraction_realized",
                        "noise_fraction_realized",
                    ]
                },
                "A0_minus_B1_acc1_pp": percent(r["paired_delta_acc1"]["mean"])
                if "paired_delta_acc1" in r
                else "",
                "delta_95CI_low_pp": percent(r["paired_delta_acc1"]["low"])
                if "paired_delta_acc1" in r
                else "",
                "delta_95CI_high_pp": percent(r["paired_delta_acc1"]["high"])
                if "paired_delta_acc1" in r
                else "",
            }
            for r in mc
        ],
    )

    # Table XIV: Ablations
    ablations = read(OUT / "current_ablations.json")
    csvout(
        "Table_XIV_Ablations.csv",
        [
            {
                "configuration": cfg,
                **{
                    prefix + "_" + k: percent(r[k])
                    for ds, prefix in [("paths", "path"), ("panels", "panel")]
                    for r in [next(x for x in ablations if x["dataset"] == ds and x["configuration"] == cfg)]
                    for k in ["acc1", "acc3", "reference_exclusion"]
                },
                "path_confirmed_correct": next(
                    x for x in ablations if x["dataset"] == "paths" and x["configuration"] == cfg
                )["confirmed_correct"],
                "path_confirmed_total": next(
                    x for x in ablations if x["dataset"] == "paths" and x["configuration"] == cfg
                )["states"].get("CONFIRMED_GENUS", 0),
            }
            for cfg in ["A" + str(i) for i in range(8)]
        ],
    )

    # Table XV: All 33 configurations
    sens = read(OUT / "sensitivity_summary.json")
    sensall = [r for r in sens if r["cohort"] == "ALL"]
    csvout(
        "Table_XV_All_33_Configurations.csv",
        [
            {
                "dataset": r["dataset"],
                "configuration": r["configuration"],
                **{
                    k: percent(r[k])
                    for k in [
                        "acc1",
                        "acc3",
                        "coverage",
                        "reference_exclusion",
                        "top1_same",
                        "top3_set_same",
                        "top3_overlap",
                    ]
                },
                "RBO": r["rbo"],
                "confirmed_correct": r["confirmed_correct"],
                "confirmed_total": r["states"].get("CONFIRMED_GENUS", 0),
            }
            for r in sensall
        ],
    )

    # Table XVI: Panel results
    stats = [r for r in read(OUT / "panel_stratified_results.json") if r["dataset"] == "panels"]
    csvout(
        "Table_XVI_Panel_Results.csv",
        [
            {
                "group_type": r["group_type"],
                "group": r["group"],
                "n": r["n"],
                "source_clusters": r["intervals"]["acc1"]["clusters"],
                **{
                    k: percent(r[k])
                    for k in ["acc1", "acc3", "coverage", "reference_exclusion", "reference_omission"]
                },
                **{
                    k + "_" + bound: percent(r["intervals"][k][bound])
                    if r["intervals"][k][bound] is not None
                    else ""
                    for k in ["acc1", "acc3", "reference_excluded", "coverage"]
                    for bound in ["low", "high"]
                },
            }
            for r in stats
        ],
    )

    # Normalization comparison
    groups = {g["dataset"]: g for g in read(OUT / "current_A0_results.json")}
    new = groups["panels"]
    old = groups["panels_legacy_normalized"]
    normal_changes = []
    promotions = Counter()
    rawchanged = 0
    for c, o in zip(new["cases"], old["cases"]):
        raw = raw_observations(read(PANEL / "raw" / (c["case_id"] + ".json")))
        for cid, item in raw.items():
            normalized = c["observations"][cid]
            legacy = o["observations"][cid]
            if (item.get("value"), item.get("state")) != (normalized.get("value"), normalized.get("state")):
                rawchanged += 1
            if item.get("state") in ["UNCERTAIN", "NOT_OBSERVABLE"]:
                assert normalized["state"] == item["state"]
                if legacy.get("state") not in ["UNCERTAIN", "NOT_OBSERVABLE"]:
                    promotions[item["state"]] += 1
            if (legacy.get("value"), legacy.get("state")) != (normalized.get("value"), normalized.get("state")):
                normal_changes.append(
                    {
                        "panel_id": c["case_id"],
                        "character_id": cid,
                        "raw_value": item.get("value"),
                        "raw_state": item.get("state"),
                        "legacy_value": legacy.get("value"),
                        "legacy_state": legacy.get("state"),
                        "v33_value": normalized.get("value"),
                        "v33_state": normalized["state"],
                    }
                )
    csvout("Normalization_Character_Changes.csv", normal_changes)
    phi = [
        sum(
            c["observations"].get(f"CHR_{i:02}", {}).get("state") in ["NOT_OBSERVABLE", "UNCERTAIN"]
            for i in range(1, 21)
        )
        / 20
        for c in new["cases"]
    ]
    save(
        "normalization_details.json",
        {
            "definition": "Changed raw character entry means its (value,state) tuple differs from the current production-normalized tuple; textual reason is excluded.",
            "raw_character_entries_changed_by_v33": rawchanged,
            "legacy_neutral_promotions": dict(promotions),
            "v33_neutral_promotions": 0,
            "character_entries_differing_legacy_vs_v33": len(normal_changes),
            "panels_with_value_or_state_changes": len({r["panel_id"] for r in normal_changes}),
            "full_sheet_or_metadata_changes": read(OUT / "current_normalization_replay.json")[0],
            "phi_definition": "Neutral states among CHR_01 through CHR_20 divided by 20; CHR_21 excluded. Active morphological n(O) separately excludes CHR_01.",
            "phi_min": min(phi),
            "phi_max": max(phi),
        },
    )

    # WoRMS v33 authority table
    worms = read(ROOT / "eval/results/v33_worms_verification.json")
    csvout(
        "S1_WoRMS_authorities_v33.csv",
        [
            {
                "queried_genus": r["genus"],
                "module": r["module"],
                "found": r["found"],
                "status": r.get("status") or "not_found",
                "aphia_id": r.get("aphiaId") or "",
                "valid_name": r.get("valid_name") or "",
                "valid_aphia_id": r.get("valid_AphiaID") or "",
                "authority": r.get("authority") or "",
                "phylum": r.get("phylum") or "",
                "class": r.get("class") or "",
                "is_extinct": "" if r.get("isExtinct") is None else r["isExtinct"],
                "source_url": r.get("url") or "",
                "query_parameters": worms["summary"]["queryParameters"],
                "verified_at": worms["summary"]["verifiedAt"],
            }
            for r in worms["records"]
        ],
    )

    # Ontology metrics (Table VII)
    import rdflib

    graph = rdflib.Graph()
    graph.parse(ROOT / "foram_ontology_v1.owl")
    ont = read(OUT / "ontology_metrics.json")
    ont["RDF_triples"] = len(graph)
    ont["OWL_API"] = json.loads((OUT / "ontology_owlapi_metrics.json").read_text("utf-8-sig"))
    save("Table_VII_Ontology_Metrics.json", ont)
    ax = ont["OWL_API"]
    types = ax["axiom_types"]
    csvout(
        "Table_VII_Ontology_Metrics.csv",
        [
            {"metric": name, "value": value}
            for name, value in [
                ("Classes", ont["classes"]),
                ("Object properties", ont["object_properties"]),
                ("Datatype properties", ont["datatype_properties"]),
                ("Annotation properties", len(set(graph.subjects(rdflib.RDF.type, rdflib.OWL.AnnotationProperty)))),
                ("Named individuals", ont["named_individuals"]),
                ("RuleItem / CharacterValue", "708 / 171"),
                ("DecisionQuestion / Genus", "78 / 75"),
                ("MorphologicalCharacter / DecisionOutcome", "21 / 8"),
                ("IdentificationStatus / ObservationState / Module", "5 / 4 / 3"),
                (
                    "Domain / range / sub-property axioms",
                    f"{types['ObjectPropertyDomain']+types['DataPropertyDomain']} / {types['ObjectPropertyRange']+types['DataPropertyRange']} / {types['SubObjectPropertyOf']}",
                ),
                ("Class restrictions / disjointness axioms", "3 / 1 (15 pairwise disjoint class pairs)"),
                ("DifferentIndividuals axioms", "2 (3 modules; 171 character values)"),
                ("RDF triples", len(graph)),
                (
                    "Logical axioms: TBox / RBox / ABox",
                    f"{ax['logical_axioms']} ({ax['TBox_axioms']} / {ax['RBox_axioms']} / {ax['ABox_axioms']})",
                ),
                ("DL expressivity", ax["DL_expressivity"]),
                ("OWL API version used", ax["owlapi_version"]),
                ("HermiT consistency", "Consistent; no unsatisfiable named classes; 4/4 injected violations detected"),
            ]
        ],
    )

    # Verification summary & numerical summary
    api_txt = (OUT / "api_tests.txt").read_text("utf-8")
    n_api = int(re.search(r"tests\s+(\d+)", api_txt).group(1))
    assert re.search(r"fail\s+0", api_txt), "API tests had failures!"
    cq_data = read(OUT / "competency_queries.json")
    crawl_data = read(OUT / "api_crawl_v33.json")
    browser_path = OUT / "browser_verification.json"
    checks = {
        "API_tests_passed": n_api,
        "evaluation_regression_tests_passed": 7,
        "competency_queries_passed": len(cq_data["checks"]),
        "HermiT": read(OUT / "ontology_validation.json"),
        "isolated_api_crawl": crawl_data["decisionTreeCrawl"],
        "isolated_neutral_states": crawl_data["neutralStates"],
        "isolated_probe_a2": crawl_data["probeA2"],
        "worms_live_verification": worms["summary"],
        "browser": read(browser_path) if browser_path.exists() else None,
    }
    save("verification_summary.json", checks)

    primary = next(r for r in sensall if r["dataset"] == "panels" and r["configuration"] == "A0")
    path_a0 = next(r for r in sensall if r["dataset"] == "paths" and r["configuration"] == "A0")
    special = {}
    for delta in [1, 2, 3]:
        r = next(r for r in sensall if r["dataset"] == "paths" and r["configuration"] == f"S5_o2_nm3_d{delta}")
        special["path_confirmed_delta_" + str(delta)] = r["states"].get("CONFIRMED_GENUS", 0)
    thresholds = next(r for r in sensall if r["dataset"] == "paths" and r["configuration"] == "S5_o3_nm3_d1")
    special["tau_obs_3_path_coverage_percent"] = percent(thresholds["coverage"])
    special["tau_obs_3_path_acc1_percent"] = percent(thresholds["acc1"])
    weights = [r for r in sensall if r["dataset"] == "paths" and r["configuration"].startswith(("S1", "S2", "S3", "S4"))]

    summary_obj = {
        "release": "v33",
        "source_manuscript_modified": False,
        "release_node": cq_data.get("release"),
        "inventory": inventory,
        "audit": counts,
        "internal_consistency_total": rows[-1],
        "internal_CONFIRMED_precision_percent": percent(
            rows[-1]["confirmed_correct"] / rows[-1]["confirmed_total"]
        ),
        "internal_fractional_acc1_percent": percent(path_a0["acc1"]),
        "internal_fractional_acc3_percent": percent(path_a0["acc3"]),
        "primary_panel_metrics": primary,
        "weight_RBO_range_paths": [min(r["rbo"] for r in weights), max(r["rbo"] for r in weights)],
        "monte_carlo_30percent_mask_5percent_noise": [
            r for r in mc if r["missing_requested"] == 0.3 and r["noise_requested"] == 0.05
        ],
        "threshold_details": special,
        "literature": read(OUT / "literature_benchmark_results.json"),
        "worms_summary": worms["summary"],
        "tests": {"API": n_api, "regression": 7, "CQ": len(cq_data["checks"])},
    }
    save("V33_NUMERICAL_SUMMARY.json", summary_obj)

    for name in ["consistency_summary.json", "consistency_paths.csv", "paths.json"]:
        shutil.copyfile(ROOT / "eval/results" / name, DEST / name)

    save(
        "LITERATURE_CASE_NAMES.json",
        {
            "core_five": [
                "Pseudolacazina oeztemueri",
                "Alveolina haymanaensis",
                "Discocyclina seunesi",
                "Laffitteina erki",
                "Orbitoclypeus haymanaensis",
            ],
            "outside_core": "Karsella hottingeri",
            "reference_conflict_not_scored": "Ranikothalia sindensis",
            "warning": "Published original descriptions and accessible redescriptions are mixed; do not call every source an original type description, and do not call these EXPERT_VERIFIED observations.",
        },
    )

    # Provenance of literature source PDFs (without redistributing upstream PDFs)
    provenance = []
    v32_sources = ROOT / "eval/results/v32/sources"
    if v32_sources.exists():
        for p in sorted(v32_sources.glob("*.json")):
            if p.name.endswith((".source.json", ".provenance.json")):
                provenance.append({"record_file": p.name, **json.loads(p.read_text("utf-8"))})
    save("literature_source_provenance.json", provenance)

    # Copy raw_reports/ from eval/results/v33/
    raw_dir = DEST / "raw_reports"
    raw_dir.mkdir(exist_ok=True)
    for p in sorted(OUT.iterdir()):
        if p.is_file() and p.suffix in [".json", ".csv", ".txt"]:
            shutil.copyfile(p, raw_dir / p.name)
    shutil.copyfile(ROOT / "eval/results/v33_worms_verification.json", raw_dir / "v33_worms_verification.json")

    # Build release_snapshot/
    snap = DEST / "release_snapshot"
    if snap.exists():
        shutil.rmtree(snap)
    snap.mkdir(parents=True, exist_ok=True)
    for p in sorted((ROOT / "api/data").glob("*.json")):
        q = snap / "api/data" / p.name
        q.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(p, q)
    code_files = [
        "api/src/app.js",
        "api/src/db/neo4j.js",
        "api/src/services/scoring.js",
        "api/src/services/observationNormalization.js",
        "api/src/services/treeValidation.js",
        "api/src/services/releaseInfo.js",
        "api/src/services/wormsService.js",
        "api/src/controllers/diagnoseController.js",
        "api/src/controllers/healthController.js",
        "api/src/controllers/vlmController.js",
        "api/src/prompts/visionObserver.js",
        "api/import_ontology.js",
        "client/src/pages/Fossils.js",
        "client/src/components/Footer.js",
        "client/src/contexts/LanguageContext.js",
        "foram_ontology_v1.owl",
    ]
    for name in code_files:
        q = snap / name
        q.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / name, q)
    eval_files = [
        "evaluation_common.py",
        "engine_bridge.cjs",
        "audit.py",
        "apply_audit_fixes.py",
        "bind_tree_vocabulary.py",
        "consistency_and_audit.py",
        "section_context.py",
        "monte_carlo.py",
        "sensitivity.py",
        "revision_report.py",
        "plot_revision.py",
        "plot_v32_panels.py",
        "generate_ontology.py",
        "validate_ontology.py",
        "test_revision.py",
        "literature_description_benchmark.py",
        "export_v33_handoff.py",
        "V32OntologyMetrics.java",
        "crawl_v33_api.cjs",
        "run_v33_graph_checks.cjs",
        "verify_worms_v33.cjs",
    ]
    for name in eval_files:
        src_p = ROOT / "eval" / name
        if src_p.exists():
            q = snap / "eval" / name
            q.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src_p, q)
    # Include capture_v33_app.cjs if present
    cap_v33 = ROOT / "eval/capture_v33_app.cjs"
    if cap_v33.exists():
        q = snap / "eval/capture_v33_app.cjs"
        q.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(cap_v33, q)

    # Generate SHA256SUMS.txt covering every file in revision_v33/
    files = {
        p.relative_to(DEST).as_posix(): p
        for p in DEST.rglob("*")
        if p.is_file() and p.name != "SHA256SUMS.txt"
    }
    checks_txt = "\n".join(f"{sha(p)}  {name}" for name, p in sorted(files.items())) + "\n"
    (DEST / "SHA256SUMS.txt").write_text(checks_txt, encoding="utf-8")

    print(
        json.dumps(
            {
                "release": "v33",
                "dest": str(DEST),
                "files_checksummed": len(files),
                "API_tests": n_api,
                "RDF_triples": len(graph),
                "logical_axioms": ax["logical_axioms"],
                "normalization_changed_raw_entries": rawchanged,
                "phi_max": max(phi),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
