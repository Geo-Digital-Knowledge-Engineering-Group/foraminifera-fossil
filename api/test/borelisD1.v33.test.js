const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { scoreGenera } = require("../src/services/scoring");

const ROOT = path.resolve(__dirname, "../..");
const rulesData = () =>
  JSON.parse(fs.readFileSync(path.join(ROOT, "api/data/rule_chr_mapping.json"), "utf-8"));
const pathsData = () =>
  JSON.parse(fs.readFileSync(path.join(ROOT, "eval/results/paths.json"), "utf-8"));
const litProfiles = () =>
  JSON.parse(fs.readFileSync(path.join(ROOT, "eval/results/v32/literature_profiles.json"), "utf-8"));

const LEVEL_NAMES = { M: "MANDATORY", D: "DIAGNOSTIC", S: "SUPPORTING", C: "CONTRADICTORY" };
const ABSTAIN = new Set(["INDETERMINATE", "NO_MATCH_WITHIN_CORE_TAXA"]);

function buildGeneraMap(rules, moduleFilter = null) {
  const map = {};
  for (const r of rules) {
    if (moduleFilter && r.module !== moduleFilter) continue;
    if (!map[r.genus]) {
      map[r.genus] = { genus: r.genus, module: r.module, rules: [] };
    }
    map[r.genus].rules.push({
      rule_key: r.rule_key,
      level: LEVEL_NAMES[r.level] || r.level,
      text: r.text,
      matchMode: r.match_mode || "ALL",
      mappings: (r.mappings || [])
        .filter((m) => m.value)
        .map((m) => ({ chrId: m.chr_id, value: m.value })),
    });
  }
  return map;
}

function tieCredit(result, truth, k) {
  if (ABSTAIN.has(result.status)) return 0;
  const target = result.ranking.find((r) => r.genus === truth);
  if (!target) return 0;
  const above = result.ranking.filter((r) => r.score > target.score).length;
  const ties = result.ranking.filter((r) => r.score === target.score).length;
  return Math.max(0, Math.min(1, (k - above) / ties));
}

test("Görev 5: Borelis_D1 is demoted to a non-scoring observation hint with curation metadata matching Alveolina_D3", () => {
  const rules = rulesData();
  const borelisD1 = rules.find((r) => r.rule_key === "Borelis_D1");
  assert.ok(borelisD1);
  assert.deepEqual(borelisD1.mappings, []);
  assert.ok(borelisD1.curation, "Borelis_D1 must include curation metadata");
  assert.equal(typeof borelisD1.curation.date, "string");
  assert.ok(borelisD1.curation.date.length >= 10);
  assert.equal(borelisD1.curation.basis, "Section VIII-G diagnosis, v33");
  assert.equal(typeof borelisD1.curation.reason, "string");
  assert.ok(borelisD1.curation.reason.length > 10);
  assert.equal(borelisD1.curation.independent_expert_validated, false);
});

test("Görev 5: published literature profiles reproduce Section VIII-G counterfactual (0 false confirmations, 30% top-1, 50% top-3, 60% coverage)", () => {
  const rules = rulesData();
  const coreProfiles = litProfiles().filter(
    (p) => p.in_core && p.status !== "REFERENCE_CONFLICT_NOT_SCORED"
  );
  assert.equal(coreProfiles.length, 5);

  let acc1Sum = 0;
  let acc3Sum = 0;
  let covered = 0;
  let confirmed = 0;

  const byGenus = {};
  for (const p of coreProfiles) {
    const gMap = buildGeneraMap(rules, p.module);
    const res = scoreGenera(p.observations, gMap);
    byGenus[p.reference_genus] = res;
    acc1Sum += tieCredit(res, p.reference_genus, 1);
    acc3Sum += tieCredit(res, p.reference_genus, 3);
    if (!ABSTAIN.has(res.status)) covered++;
    if (res.status === "CONFIRMED_GENUS") confirmed++;
  }

  assert.equal(confirmed, 0, "Both false CONFIRMED_GENUS outputs must be eliminated");
  assert.equal(byGenus.Pseudolacazina.identification, "Pseudolacazina");
  assert.equal(byGenus.Pseudolacazina.status, "PROBABLE_GENUS");
  assert.equal(byGenus.Pseudolacazina.ranking[0].score, 13);

  assert.equal(byGenus.Alveolina.status, "CANDIDATE_GENUS");
  const alvTop2 = byGenus.Alveolina.ranking.slice(0, 2);
  assert.deepEqual(
    alvTop2.map((x) => [x.genus, x.score]).sort((a, b) => a[0].localeCompare(b[0])),
    [
      ["Alveolina", 6],
      ["Glomalveolina", 6],
    ]
  );

  assert.ok(Math.abs(acc1Sum / 5 - 0.3) < 1e-9, `Expected top-1 = 30%, got ${(acc1Sum / 5) * 100}%`);
  assert.ok(Math.abs(acc3Sum / 5 - 0.5) < 1e-9, `Expected top-3 = 50%, got ${(acc3Sum / 5) * 100}%`);
  assert.ok(Math.abs(covered / 5 - 0.6) < 1e-9, `Expected coverage = 60%, got ${(covered / 5) * 100}%`);
});

test("Görev 5: 104 decision-tree paths keep 19/27 CONFIRMED and 34.16% Acc@1 while Acc@3 shifts 58.45% -> 57.48% (Borelis rank 2 -> 4)", () => {
  const rules = rulesData();
  const paths = pathsData();
  assert.equal(paths.length, 104);

  let confTotal = 0;
  let confCorrect = 0;
  let acc1Sum = 0;
  let acc3Sum = 0;
  let borelisRank = null;

  for (const p of paths) {
    const obs = {};
    for (const part of p.observations.split("; ")) {
      if (!part) continue;
      const [k, v] = part.split("=");
      obs[k] = { value: v, state: "PRESENT" };
    }
    const gMap = buildGeneraMap(rules, p.module.toUpperCase());
    const res = scoreGenera(obs, gMap);
    if (res.status === "CONFIRMED_GENUS") {
      confTotal++;
      if (res.identification === p.leaf_genus) confCorrect++;
    }
    acc1Sum += tieCredit(res, p.leaf_genus, 1);
    acc3Sum += tieCredit(res, p.leaf_genus, 3);
    if (p.leaf_genus === "Borelis") {
      const target = res.ranking.find((r) => r.genus === "Borelis");
      borelisRank = 1 + res.ranking.filter((r) => r.score > target.score).length;
    }
  }

  assert.equal(confTotal, 27);
  assert.equal(confCorrect, 19);
  assert.equal(borelisRank, 4, "Borelis must fall from rank 2 to rank 4 on its own path");
  assert.equal(((acc1Sum / 104) * 100).toFixed(2), "34.16");
  assert.equal(((acc3Sum / 104) * 100).toFixed(2), "57.48");
});
