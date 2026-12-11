const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { once } = require("node:events");

const DATA_DIR = path.join(__dirname, "../data");
const ruleMap = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "rule_chr_mapping.json"), "utf-8"));
const LEVEL_NAMES = { M: "MANDATORY", D: "DIAGNOSTIC", S: "SUPPORTING", C: "CONTRADICTORY" };

function createScoringMockSession() {
  const rec = (obj) => ({ get: (k) => obj[k], toObject: () => obj });
  return {
    async run(cypher, params = {}) {
      if (cypher.includes("HAS_RULE")) {
        const filtered = params.module
          ? ruleMap.filter((r) => r.module === params.module)
          : ruleMap;
        return {
          records: filtered.map((r) =>
            rec({
              genus: r.genus,
              module: r.module,
              flag: null,
              taxFlag: false,
              level: LEVEL_NAMES[r.level] || r.level,
              ruleKey: r.rule_key,
              ruleText: r.text,
              matchMode: r.match_mode || "ALL",
              mappings: (r.mappings || []).map((m) => ({
                chrId: m.chr_id,
                value: m.value ?? null,
                confidence: m.confidence || "HIGH",
              })),
            })
          ),
        };
      }
      return { records: [] };
    },
    async close() {},
  };
}

async function withAppServer(fn) {
  const neo4jPath = require.resolve("../src/db/neo4j");
  const ctrlPath = require.resolve("../src/controllers/diagnoseController");
  const routePath = require.resolve("../src/routes/diagnoseRoutes");
  const appPath = require.resolve("../src/app");

  const saved = new Map();
  for (const p of [neo4jPath, ctrlPath, routePath, appPath]) {
    saved.set(p, require.cache[p]);
  }

  require.cache[neo4jPath] = {
    id: neo4jPath,
    filename: neo4jPath,
    loaded: true,
    exports: { getSession: () => createScoringMockSession() },
  };
  delete require.cache[ctrlPath];
  delete require.cache[routePath];
  delete require.cache[appPath];

  const app = require("../src/app");
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    return await fn(baseUrl);
  } finally {
    await new Promise((r) => server.close(r));
    for (const [p, entry] of saved.entries()) {
      if (entry) require.cache[p] = entry;
      else delete require.cache[p];
    }
  }
}

async function postScore(baseUrl, body) {
  const res = await fetch(baseUrl + "/api/diagnose/score", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  const contentType = res.headers.get("content-type") || "";
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, contentType, text, json };
}

test("Görev 3 (N14): CHR_01 UNCERTAIN in all encodings evaluates all 75 genera with 0 excluded and no module filter", async () => {
  const encodings = [
    { CHR_01: { value: null, state: "UNCERTAIN" } },
    { CHR_01: { value: "UNCERTAIN", state: "PRESENT" } },
    { CHR_01: { value: "UNCERTAIN" } },
    { CHR_01: { value: "UNCERTAIN", state: "UNCERTAIN" } },
    { CHR_01: { value: "NOT_OBSERVABLE", state: "PRESENT" } },
    { CHR_01: { value: "UNKNOWN" } },
  ];

  await withAppServer(async (baseUrl) => {
    for (const observations of encodings) {
      const r = await postScore(baseUrl, { observations });
      assert.equal(r.status, 200, `Failed for ${JSON.stringify(observations)}: ${r.text}`);
      assert.equal(r.json.success, true);
      assert.equal(r.json.module, null, "No module filter may be applied when CHR_01 is neutral");
      assert.equal(r.json.ranking.length, 75, "All 75 genera must remain active");
      assert.equal(r.json.excluded.length, 0, "0 genera may be excluded");
      assert.equal(r.json.status, "INDETERMINATE");
    }
  });
});

test("Görev 3: value-encoded UNCERTAIN stays UNCERTAIN (not converted to NOT_OBSERVABLE)", () => {
  const { validateAndNormalizeScoreInput } = require("../src/services/observationNormalization");
  const r1 = validateAndNormalizeScoreInput({
    observations: {
      CHR_01: { value: "UNCERTAIN", state: "PRESENT" },
      CHR_02: { value: "UNCERTAIN" },
      CHR_03: { value: "NOT_OBSERVABLE", state: "PRESENT" },
      CHR_21: { value: "UNKNOWN", state: "PRESENT" },
    },
  });
  assert.equal(r1.ok, true);
  assert.deepEqual(r1.observations.CHR_01, { value: null, state: "UNCERTAIN", reason: "" });
  assert.deepEqual(r1.observations.CHR_02, { value: null, state: "UNCERTAIN", reason: "" });
  assert.deepEqual(r1.observations.CHR_03, { value: null, state: "NOT_OBSERVABLE", reason: "" });
  assert.deepEqual(r1.observations.CHR_21, { value: null, state: "NOT_OBSERVABLE", reason: "" });
});

test("Görev 3 (N06 & N13): valid empty observations, valid ABSENT encodings, and out-of-scope combinations keep 200 behavior", async () => {
  await withAppServer(async (baseUrl) => {
    // N06: empty observations -> 200 INDETERMINATE across 75 genera
    const n06 = await postScore(baseUrl, { observations: {} });
    assert.equal(n06.status, 200);
    assert.equal(n06.json.status, "INDETERMINATE");
    assert.equal(n06.json.ranking.length, 75);
    assert.equal(n06.json.excluded.length, 0);

    // Valid UI encoding: CHR_03 value ABSENT with state PRESENT, and Section VI-A state ABSENT with value ABSENT
    const uiScenarioA = await postScore(baseUrl, {
      observations: {
        CHR_01: { value: "AGGLUTINATED", state: "PRESENT" },
        CHR_03: { value: "ABSENT", state: "PRESENT" },
        CHR_04: { value: "UNDIVIDED", state: "PRESENT" },
        CHR_06: { value: "PLANISPIRAL", state: "PRESENT" },
        CHR_07: { value: "SINGLE_PLANE", state: "PRESENT" },
      },
    });
    assert.equal(uiScenarioA.status, 200);
    assert.equal(uiScenarioA.json.identification, "Ammodiscus");
    assert.equal(uiScenarioA.json.status, "CONFIRMED_GENUS");

    const absentStateOk = await postScore(baseUrl, {
      observations: {
        CHR_01: { value: "AGGLUTINATED", state: "PRESENT" },
        CHR_03: { value: "ABSENT", state: "ABSENT" },
        CHR_04: { value: "UNDIVIDED", state: "PRESENT" },
        CHR_06: { value: "PLANISPIRAL", state: "PRESENT" },
        CHR_07: { value: "SINGLE_PLANE", state: "PRESENT" },
      },
    });
    assert.equal(absentStateOk.status, 200);
    assert.equal(absentStateOk.json.identification, "Ammodiscus");

    // N13: valid controlled values that exclude every genus -> 200 NO_MATCH_WITHIN_CORE_TAXA
    const n13 = await postScore(baseUrl, {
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
    assert.equal(n13.json.ranking.length, 0);
  });
});

test("Görev 3 (N07–N12): invalid inputs return 400 JSON naming the offending field", async () => {
  const invalidCases = [
    {
      name: "N07 unknown character ID",
      body: { observations: { CHR_99: { value: "PRESENT", state: "PRESENT" } } },
      expectedField: "CHR_99",
    },
    {
      name: "N08 unknown value for character",
      body: { observations: { CHR_02: { value: "HEXAGONAL", state: "PRESENT" } } },
      expectedField: "CHR_02",
    },
    {
      name: "N08b cross-character value (CHR_02 value on CHR_01)",
      body: { observations: { CHR_01: { value: "GLOBULAR", state: "PRESENT" } } },
      expectedField: "CHR_01",
    },
    {
      name: "N09 invalid state",
      body: { observations: { CHR_01: { value: "AGGLUTINATED", state: "MAYBE" } } },
      expectedField: "CHR_01",
    },
    {
      name: "N10 observations is an array (non-object)",
      body: { observations: [] },
      expectedField: "observations",
    },
    {
      name: "N10b observations is a string (non-object)",
      body: { observations: "invalid" },
      expectedField: "observations",
    },
    {
      name: "N10c observations is null",
      body: { observations: null },
      expectedField: "observations",
    },
    {
      name: "N11 unknown module",
      body: { module: "CALCAREOUS", observations: {} },
      expectedField: "module",
    },
    {
      name: "N12 contradictory state ABSENT with value PRESENT",
      body: { observations: { CHR_03: { value: "PRESENT", state: "ABSENT" } } },
      expectedField: "CHR_03",
    },
    {
      name: "N12b contradictory state ABSENT with non-absence value GLOBULAR",
      body: { observations: { CHR_02: { value: "GLOBULAR", state: "ABSENT" } } },
      expectedField: "CHR_02",
    },
    {
      name: "N12c state PRESENT with null value",
      body: { observations: { CHR_03: { value: null, state: "PRESENT" } } },
      expectedField: "CHR_03",
    },
  ];

  await withAppServer(async (baseUrl) => {
    for (const tc of invalidCases) {
      const r = await postScore(baseUrl, tc.body);
      assert.equal(r.status, 400, `${tc.name}: expected 400, got ${r.status} (${r.text})`);
      assert.ok(r.json && typeof r.json === "object", `${tc.name}: response must be JSON`);
      assert.equal(r.json.success, false);
      assert.ok(
        r.json.field === tc.expectedField || String(r.json.error || "").includes(tc.expectedField),
        `${tc.name}: error JSON must include field '${tc.expectedField}', got ${r.text}`
      );
    }
  });
});

test("Görev 3 (N15): malformed JSON body returns 400 JSON (never HTML)", async () => {
  await withAppServer(async (baseUrl) => {
    const r = await postScore(baseUrl, "{ malformed json");
    assert.equal(r.status, 400, `Expected 400, got ${r.status}`);
    assert.match(r.contentType, /application\/json/i);
    assert.ok(r.json && r.json.success === false, `Expected JSON error body, got: ${r.text}`);
    assert.ok(!r.text.includes("<html"), "Response must not be an HTML error page");
  });
});

test("Görev 3: VLM normalizeObservations output remains 100% compatible with /score", async () => {
  const { normalizeObservations } = require("../src/services/observationNormalization");
  const normalized = normalizeObservations({
    CHR_01: { value: "AGGLUTINATED", state: "PRESENT", reason: "grainy" },
    CHR_02: { value: "BOGUS_HALLUCINATION", state: "PRESENT", reason: "hallucinated" },
    CHR_03: { value: "ABSENT", state: "PRESENT", reason: "no septa" },
    CHR_04: { value: "UNDIVIDED", state: "PRESENT", reason: "single tube" },
    CHR_06: { value: "PLANISPIRAL", state: "UNCERTAIN", reason: "tentative" },
    CHR_16: { value: "NOT_OBSERVABLE", state: "NOT_OBSERVABLE", reason: "hidden" },
    CHR_21: { value: "UNKNOWN", state: "NOT_OBSERVABLE", reason: "random cut" },
  });
  await withAppServer(async (baseUrl) => {
    const r = await postScore(baseUrl, { observations: normalized });
    assert.equal(r.status, 200, `VLM-normalized sheet rejected: ${r.text}`);
    assert.equal(r.json.success, true);
    assert.equal(r.json.module, "AGGLUTINATED");
  });
});
