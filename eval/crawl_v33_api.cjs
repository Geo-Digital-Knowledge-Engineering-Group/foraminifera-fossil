/**
 * Exhaustive v33 black-box API crawler & oracle parity verifier.
 *
 * Usage:
 *   node eval/crawl_v33_api.cjs --base-url http://127.0.0.1:13001 [--out eval/results/v33/api_crawl_v33.json] [--with-probe-a2]
 *
 * Works identically against an isolated local Neo4j+API instance (Task 1/2/6)
 * and the deployed Render API for post-deploy smoke testing (Task 7).
 */
const fs = require("fs");
const path = require("path");
const assert = require("assert/strict");

const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "api", "data");
const { scoreGenera } = require(path.join(ROOT, "api", "src", "services", "scoring"));
const { getApiReleaseInfo } = require(path.join(ROOT, "api", "src", "services", "releaseInfo"));

const MODULES = ["AGGLUTINATED", "PORCELANEOUS", "HYALINE"];

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), "utf8"));
}

function buildLocalGeneraMap(moduleFilter) {
  const rules = readJson("rule_chr_mapping.json");
  const allGenera = ["agglutinated", "porcelaneous", "hyaline"].flatMap(
    (m) => readJson(`genera_${m}.json`).genera
  );
  const generaMap = {};
  for (const g of allGenera) {
    if (moduleFilter && g.module !== moduleFilter) continue;
    generaMap[g.genus] = {
      genus: g.genus,
      module: g.module,
      flag: g.flag || null,
      taxonomicReviewRequired:
        (g.system_flags || []).some((f) => f.includes("taxonomicReviewRequired = TRUE")),
      rules: [],
    };
  }
  for (const r of rules) {
    if (!generaMap[r.genus]) continue;
    const levelMap = { M: "MANDATORY", D: "DIAGNOSTIC", S: "SUPPORTING", C: "CONTRADICTORY" };
    generaMap[r.genus].rules.push({
      rule_key: r.rule_key,
      matchMode: r.match_mode || "ALL",
      level: levelMap[r.level] || r.level,
      text: r.text,
      mappings: (r.mappings || [])
        .filter((m) => m.chr_id && m.value)
        .map((m) => ({ chrId: m.chr_id, value: m.value, confidence: m.confidence })),
    });
  }
  return generaMap;
}

function buildIdealProfiles() {
  const rules = readJson("rule_chr_mapping.json");
  const allGenera = ["agglutinated", "porcelaneous", "hyaline"].flatMap(
    (m) => readJson(`genera_${m}.json`).genera
  );
  const levelPriority = { M: 0, D: 1, S: 2 };
  const profiles = [];
  for (const g of allGenera) {
    const obs = {
      CHR_01: { value: g.module, state: "PRESENT" },
    };
    const genusRules = rules
      .filter((r) => r.genus === g.genus && r.level !== "C")
      .sort((a, b) => (levelPriority[a.level] ?? 9) - (levelPriority[b.level] ?? 9));
    for (const r of genusRules) {
      for (const m of r.mappings || []) {
        if (!m.chr_id || !m.value || m.chr_id === "CHR_01") continue;
        if (!obs[m.chr_id]) {
          obs[m.chr_id] = { value: m.value, state: "PRESENT" };
        }
      }
    }
    profiles.push({ genus: g.genus, module: g.module, observations: obs });
  }
  return profiles;
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, options);
  const contentType = res.headers.get("content-type") || "";
  const rawText = await res.text();
  let json = null;
  try {
    json = JSON.parse(rawText);
  } catch {
    json = null;
  }
  return { status: res.status, contentType, rawText, json };
}

function canonicalizeRuleLine(line) {
  return String(line).replace(/\[([^\]]+)\]$/, (_, inside) => {
    const parts = inside.split(",").map((s) => s.trim()).sort();
    return `[${parts.join(", ")}]`;
  });
}

function compactScoreSignature(payload) {
  return {
    status: payload.status,
    identification: payload.identification,
    sectionWarning: payload.sectionWarning || null,
    ranking: (payload.ranking || []).map((r) => ({
      genus: r.genus,
      score: r.score,
      matchedCount: (r.matchedEvidence || []).length,
      contradictionsCount: (r.contradictions || []).length,
    })),
    excluded: (payload.excluded || [])
      .map((e) => ({
        genus: e.genus,
        mandatoryViolated: (e.mandatoryViolated || []).map(canonicalizeRuleLine).sort(),
      }))
      .sort((a, b) => a.genus.localeCompare(b.genus)),
  };
}

async function runCrawl({ baseUrl, expectReleaseTag = "v33", checkSha = true, withProbeA2 = true }) {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const localRelease = getApiReleaseInfo();

  // 1. Health check
  const health = await fetchJson(`${cleanBase}/api/health`);
  assert.equal(health.status, 200, `/api/health returned ${health.status}`);
  assert.equal(health.json?.status, "ok", `/api/health status was ${JSON.stringify(health.json)}`);
  assert.equal(health.json?.release?.tag, expectReleaseTag, "Release tag mismatch");
  if (checkSha) {
    assert.equal(
      health.json?.release?.dataSha256,
      localRelease.dataSha256,
      `dataSha256 mismatch: api=${health.json?.release?.dataSha256}, local=${localRelease.dataSha256}`
    );
  }

  // 2. Exhaustive decision-tree crawl via answerKey
  const visitedQuestions = new Set();
  const reachedGenera = new Set();
  const reachedOutcomes = new Set();
  const questionDetails = new Map();
  let edgesTraversed = 0;
  let aggQ2aCoiledTarget = null;
  let aggQ2aUncoiledTarget = null;

  const queue = [];

  for (const mod of MODULES) {
    const entry = await fetchJson(`${cleanBase}/api/diagnose/question/entry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ module: mod }),
    });
    assert.equal(entry.status, 200, `Entry for ${mod} failed: ${entry.status}`);
    assert.equal(entry.json?.nodeType, "question");
    const q = entry.json.node;
    if (!visitedQuestions.has(q.id)) {
      visitedQuestions.add(q.id);
      questionDetails.set(q.id, q);
      queue.push(q);
    }
  }

  while (queue.length > 0) {
    const q = queue.shift();
    assert.ok(Array.isArray(q.answers) && q.answers.length > 0, `Question ${q.id} has no answers`);
    for (const ans of q.answers) {
      assert.ok(ans.answerKey, `Missing answerKey on ${q.id} answer ${ans.value}`);
      const step = await fetchJson(`${cleanBase}/api/diagnose/question`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodeId: q.id, answerKey: ans.answerKey }),
      });
      assert.equal(
        step.status,
        200,
        `Edge ${q.id} -> ${ans.answerKey} returned ${step.status}: ${step.rawText}`
      );
      edgesTraversed += 1;

      if (q.id === "AGG_Q2A" && ans.answerKey === "AGG_Q2A.TUBULAR_COILED") {
        aggQ2aCoiledTarget = step.json?.node?.id || null;
      }
      if (q.id === "AGG_Q2A" && ans.answerKey === "AGG_Q2A.TUBULAR_UNCOILED") {
        aggQ2aUncoiledTarget = step.json?.node?.id || null;
      }

      if (step.json.nodeType === "question") {
        const nextQ = step.json.node;
        if (!visitedQuestions.has(nextQ.id)) {
          visitedQuestions.add(nextQ.id);
          questionDetails.set(nextQ.id, nextQ);
          queue.push(nextQ);
        }
      } else if (step.json.nodeType === "genus") {
        reachedGenera.add(step.json.node.name);
      } else if (step.json.nodeType === "outcome") {
        reachedOutcomes.add(step.json.node.id);
      } else {
        throw new Error(`Unexpected nodeType ${step.json.nodeType} from ${q.id}/${ans.answerKey}`);
      }
    }
  }

  assert.equal(visitedQuestions.size, 78, `Expected 78/78 questions reached, got ${visitedQuestions.size}`);
  assert.ok(visitedQuestions.has("AGG_Q3C"), "AGG_Q3C must be reachable");
  assert.equal(reachedGenera.size, 75, `Expected 75/75 genera reached, got ${reachedGenera.size}`);
  assert.ok(reachedGenera.has("Ammodiscus"), "Ammodiscus must be reachable");
  assert.ok(reachedGenera.has("Glomospira"), "Glomospira must be reachable");
  assert.equal(aggQ2aCoiledTarget, "AGG_Q3C", "Tubular and coiled must route to AGG_Q3C");
  assert.equal(aggQ2aUncoiledTarget, "AGG_Q3B", "Elongated tubular and uncoiled must route to AGG_Q3B");

  // 3. Legacy ambiguous answerValue check -> HTTP 409
  const conflict = await fetchJson(`${cleanBase}/api/diagnose/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nodeId: "AGG_Q2A", answerValue: "TUBULAR" }),
  });
  assert.equal(conflict.status, 409, `Ambiguous AGG_Q2A TUBULAR must return 409, got ${conflict.status}`);
  assert.deepEqual(
    (conflict.json?.matchingAnswerKeys || []).slice().sort(),
    ["AGG_Q2A.TUBULAR_COILED", "AGG_Q2A.TUBULAR_UNCOILED"]
  );

  // 4. Neutral states (NOT_OBSERVABLE and UNCERTAIN) on all 78/78 questions + START
  let neutralChecksPassed = 0;
  for (const qid of ["START", ...[...visitedQuestions].sort()]) {
    const pair = {};
    for (const state of ["NOT_OBSERVABLE", "UNCERTAIN"]) {
      const res = await fetchJson(`${cleanBase}/api/diagnose/question`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodeId: qid, answerValue: state }),
      });
      assert.equal(res.status, 200, `Neutral ${state} on ${qid} returned ${res.status}`);
      assert.equal(res.json?.nodeType, "outcome", `Neutral ${state} on ${qid} must return outcome`);
      assert.equal(res.json?.neutralState, state, `neutralState mismatch on ${qid}`);
      assert.ok(res.json?.node?.reachableGenera?.length > 0, `Empty reachableGenera on ${qid}`);
      assert.ok(res.json?.node?.availableBranches?.length > 0, `Empty availableBranches on ${qid}`);
      if (qid !== "START") {
        assert.ok(
          res.json.node.reachableGenera.every((g) => Boolean(g.module)),
          `reachableGenera on ${qid} should include module`
        );
      }
      pair[state] = res.json;
      neutralChecksPassed += 1;
    }
    assert.deepEqual(pair.NOT_OBSERVABLE.node.reachableGenera, pair.UNCERTAIN.node.reachableGenera);
    assert.deepEqual(pair.NOT_OBSERVABLE.node.availableBranches, pair.UNCERTAIN.node.availableBranches);
  }

  // 5. Score negative/edge tests (N06-N15)
  const scoreNegChecks = {};
  const postScore = (body, raw = false) =>
    fetchJson(`${cleanBase}/api/diagnose/score`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: raw ? body : JSON.stringify(body),
    });

  // N06: empty observations -> 200, 75 active, 0 excluded
  const n06 = await postScore({ observations: {} });
  assert.equal(n06.status, 200);
  assert.equal(n06.json.ranking.length, 75);
  assert.equal(n06.json.excluded.length, 0);
  scoreNegChecks.N06 = { status: n06.status, active: n06.json.ranking.length, excluded: n06.json.excluded.length };

  // N07: unknown chrId -> 400
  const n07 = await postScore({ observations: { CHR_999: { value: "YES", state: "PRESENT" } } });
  assert.equal(n07.status, 400);
  assert.ok(n07.json?.field);
  scoreNegChecks.N07 = { status: n07.status, field: n07.json.field };

  // N08: invalid value / cross-character value -> 400
  const n08 = await postScore({ observations: { CHR_01: { value: "PLANISPIRAL", state: "PRESENT" } } });
  assert.equal(n08.status, 400);
  assert.ok(n08.json?.field);
  scoreNegChecks.N08 = { status: n08.status, field: n08.json.field };

  // N09: invalid state -> 400
  const n09 = await postScore({ observations: { CHR_01: { value: "HYALINE", state: "MAYBE" } } });
  assert.equal(n09.status, 400);
  assert.ok(n09.json?.field);
  scoreNegChecks.N09 = { status: n09.status, field: n09.json.field };

  // N10: non-object observations -> 400
  const n10 = await postScore({ observations: ["CHR_01"] });
  assert.equal(n10.status, 400);
  assert.ok(n10.json?.field);
  scoreNegChecks.N10 = { status: n10.status, field: n10.json.field };

  // N11: unknown module -> 400
  const n11 = await postScore({ observations: {}, module: "PLANKTIC" });
  assert.equal(n11.status, 400);
  assert.ok(n11.json?.field);
  scoreNegChecks.N11 = { status: n11.status, field: n11.json.field };

  // N12: contradictory state/value -> 400
  const n12 = await postScore({ observations: { CHR_11: { value: "PRESENT", state: "ABSENT" } } });
  assert.equal(n12.status, 400);
  assert.ok(n12.json?.field);
  scoreNegChecks.N12 = { status: n12.status, field: n12.json.field };

  // N13: out-of-scope profile (>=3 non-CHR_01 obs excluding every genus) -> 200 NO_MATCH_WITHIN_CORE_TAXA
  const n13 = await postScore({
    observations: {
      CHR_01: { value: "AGGLUTINATED", state: "PRESENT" },
      CHR_02: { value: "STELLATE", state: "PRESENT" },
      CHR_03: { value: "PRESENT", state: "PRESENT" },
      CHR_04: { value: "UNDIVIDED", state: "PRESENT" },
      CHR_05: { value: "ANNULAR", state: "PRESENT" },
    },
  });
  assert.equal(n13.status, 200);
  assert.equal(n13.json.status, "NO_MATCH_WITHIN_CORE_TAXA");
  scoreNegChecks.N13 = { status: n13.status, outcome: n13.json.status };

  // N14: value-encoded UNCERTAIN -> 200, module null, 75 active, 0 excluded (both forms)
  const n14a = await postScore({ observations: { CHR_01: { value: "UNCERTAIN", state: "PRESENT" } } });
  const n14b = await postScore({ observations: { CHR_01: { value: "UNCERTAIN" } } });
  for (const r of [n14a, n14b]) {
    assert.equal(r.status, 200);
    assert.equal(r.json.module, null);
    assert.equal(r.json.ranking.length, 75);
    assert.equal(r.json.excluded.length, 0);
  }
  scoreNegChecks.N14 = { status: 200, module: null, active: 75, excluded: 0 };

  // N15: malformed JSON -> 400 JSON
  const n15 = await postScore("{bad json", true);
  assert.equal(n15.status, 400);
  assert.match(n15.contentType, /application\/json/i);
  assert.equal(n15.json?.success, false);
  scoreNegChecks.N15 = { status: n15.status, contentType: n15.contentType };

  // 6. Probe A2: 75/75 ideal profiles live API vs local v33 oracle exact parity
  let probeA2 = null;
  if (withProbeA2) {
    const profiles = buildIdealProfiles();
    assert.equal(profiles.length, 75);
    const moduleMaps = Object.fromEntries(MODULES.map((m) => [m, buildLocalGeneraMap(m)]));
    let exactMatches = 0;
    const mismatches = [];
    for (const p of profiles) {
      const apiRes = await postScore({ observations: p.observations });
      assert.equal(apiRes.status, 200, `probe_A2 ${p.genus} returned ${apiRes.status}`);
      const oracleRes = scoreGenera(p.observations, moduleMaps[p.module]);
      const apiSig = compactScoreSignature(apiRes.json);
      const oracleSig = compactScoreSignature(oracleRes);
      try {
        assert.deepEqual(apiSig, oracleSig);
        exactMatches += 1;
      } catch (err) {
        mismatches.push({ genus: p.genus, message: err.message });
      }
    }
    assert.equal(mismatches.length, 0, `probe_A2 mismatches: ${JSON.stringify(mismatches.slice(0, 3))}`);
    probeA2 = { total: profiles.length, exactMatches, mismatches: mismatches.length };
  }

  return {
    baseUrl: cleanBase,
    verifiedAt: new Date().toISOString(),
    health: health.json,
    decisionTreeCrawl: {
      questionsReached: visitedQuestions.size,
      totalQuestionsExpected: 78,
      generaReached: reachedGenera.size,
      totalGeneraExpected: 75,
      outcomesReached: reachedOutcomes.size,
      edgesTraversed,
      aggQ3cReached: visitedQuestions.has("AGG_Q3C"),
      ammodiscusReached: reachedGenera.has("Ammodiscus"),
      glomospiraReached: reachedGenera.has("Glomospira"),
      aggQ2aCoiledTarget,
      aggQ2aUncoiledTarget,
      legacyAmbiguousTubularStatus: conflict.status,
      legacyAmbiguousMatchingKeys: conflict.json.matchingAnswerKeys,
    },
    neutralStates: {
      nodesTested: visitedQuestions.size + 1,
      totalRequestsPassed: neutralChecksPassed,
      states: ["NOT_OBSERVABLE", "UNCERTAIN"],
    },
    scoreValidation: scoreNegChecks,
    probeA2,
  };
}

function parseArgs(argv) {
  const opts = { baseUrl: null, out: null, withProbeA2: true, checkSha: true, expectReleaseTag: "v33" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--base-url") opts.baseUrl = argv[++i];
    else if (a === "--out") opts.out = argv[++i];
    else if (a === "--no-probe-a2") opts.withProbeA2 = false;
    else if (a === "--with-probe-a2") opts.withProbeA2 = true;
    else if (a === "--skip-sha-check") opts.checkSha = false;
    else if (a === "--release-tag") opts.expectReleaseTag = argv[++i];
  }
  return opts;
}

if (require.main === module) {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.baseUrl) {
    console.error("Usage: node eval/crawl_v33_api.cjs --base-url <url> [--out <file>]");
    process.exit(1);
  }
  runCrawl(opts)
    .then((summary) => {
      if (opts.out) {
        fs.mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true });
        fs.writeFileSync(path.resolve(opts.out), JSON.stringify(summary, null, 2) + "\n", "utf8");
      }
      console.log(JSON.stringify(summary, null, 2));
    })
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    });
}

module.exports = { runCrawl, buildIdealProfiles };
