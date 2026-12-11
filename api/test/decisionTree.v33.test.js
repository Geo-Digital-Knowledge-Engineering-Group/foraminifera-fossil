const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { once } = require("node:events");
const express = require("express");

const DATA_DIR = path.join(__dirname, "../data");
const MODULES = ["agglutinated", "porcelaneous", "hyaline"];

function loadTrees() {
  return MODULES.map((m) =>
    JSON.parse(fs.readFileSync(path.join(DATA_DIR, `decision_tree_${m}.json`), "utf-8"))
  );
}

test("Görev 1: master decision trees carry unique answer_key on every answer and preserve AGG_Q2A TUBULAR values", () => {
  const trees = loadTrees();
  let totalQuestions = 0;
  for (const tree of trees) {
    for (const node of tree.nodes) {
      totalQuestions++;
      const seenKeys = new Set();
      for (const ans of node.answers) {
        assert.equal(
          typeof ans.answer_key,
          "string",
          `${node.id} answer (${ans.value}) must have a string answer_key`
        );
        assert.ok(ans.answer_key.trim().length > 0, `${node.id} answer_key must be non-empty`);
        assert.ok(
          !seenKeys.has(ans.answer_key),
          `${node.id} has duplicate answer_key ${ans.answer_key}`
        );
        seenKeys.add(ans.answer_key);
      }
    }
  }
  assert.equal(totalQuestions, 78);

  const agg = trees[0];
  const q2a = agg.nodes.find((n) => n.id === "AGG_Q2A");
  const tubular = q2a.answers.filter((a) => a.value === "TUBULAR");
  assert.equal(tubular.length, 2, "AGG_Q2A must keep value=TUBULAR on both tubular answers");
  const uncoiled = tubular.find((a) => a.next === "AGG_Q3B");
  const coiled = tubular.find((a) => a.next === "AGG_Q3C");
  assert.ok(uncoiled && coiled);
  assert.equal(uncoiled.answer_key, "AGG_Q2A.TUBULAR_UNCOILED");
  assert.equal(coiled.answer_key, "AGG_Q2A.TUBULAR_COILED");
  assert.deepEqual(uncoiled.constraint, { CHR_06: "UNCOILED" });
  assert.deepEqual(coiled.constraint, { CHR_06: "!UNCOILED" });
});

test("Görev 1: import integrity validator rejects duplicate (question, value) without distinct answer_key", () => {
  const { validateDecisionTrees } = require("../src/services/treeValidation");
  assert.doesNotThrow(() => validateDecisionTrees(loadTrees()));

  assert.throws(
    () =>
      validateDecisionTrees([
        {
          module: "AGGLUTINATED",
          entry: "Q1",
          nodes: [
            {
              id: "Q1",
              answers: [
                { value: "TUBULAR", next: "Q2" },
                { value: "TUBULAR", next: "Q3" },
              ],
            },
          ],
        },
      ]),
    /answer_key/i
  );

  assert.throws(
    () =>
      validateDecisionTrees([
        {
          module: "AGGLUTINATED",
          entry: "Q1",
          nodes: [
            {
              id: "Q1",
              answers: [
                { value: "TUBULAR", answer_key: "Q1.DUP", next: "Q2" },
                { value: "TUBULAR", answer_key: "Q1.DUP", next: "Q3" },
              ],
            },
          ],
        },
      ]),
    /duplicate|unique|answer_key/i
  );
});

/**
 * In-memory Neo4j session backed by the real master JSON files so HTTP routing
 * can be exercised deterministically without a live Neo4j daemon.
 */
function createGraphMockSession(trees) {
  const chars = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "characters.json"), "utf-8"));
  const allGenera = MODULES.flatMap(
    (m) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, `genera_${m}.json`), "utf-8")).genera
  );
  const nodesById = new Map();
  const entryByMod = new Map();
  for (const t of trees) {
    entryByMod.set(t.module, t.entry);
    for (const n of t.nodes) {
      nodesById.set(n.id, { ...n, module: t.module });
    }
  }
  const genusByName = new Map(allGenera.map((g) => [g.genus, g]));

  const rec = (obj) => ({
    get: (k) => obj[k],
    toObject: () => obj,
  });

  function resolveTarget(nextStr) {
    if (nextStr.startsWith("GENUS:")) {
      const name = nextStr.slice(6);
      const g = genusByName.get(name) || { genus: name, module: "UNKNOWN" };
      return {
        labels: ["Genus"],
        nextType: "genus",
        properties: {
          name: g.genus,
          module: g.module,
          flag: g.flag || null,
          taxonomicReviewRequired: Boolean(
            g.system_flags && g.system_flags.some((f) => f.includes("taxonomicReviewRequired = TRUE"))
          ),
        },
      };
    }
    if (nextStr.startsWith("INDETERMINATE:") || nextStr.startsWith("REDIRECT:")) {
      const [kind] = nextStr.split(":");
      return {
        labels: ["Outcome"],
        nextType: "outcome",
        properties: { id: nextStr.replace(":", "_"), kind },
      };
    }
    const q = nodesById.get(nextStr);
    return {
      labels: ["Question"],
      nextType: "question",
      properties: {
        id: q.id,
        code: q.code,
        textEn: q.text_en,
        textTr: q.text_tr,
        module: q.module,
        chrId: q.chr_id || null,
        sectionSensitive: Boolean(q.section_sensitive),
        observationHint: q.observation_hint || null,
      },
    };
  }

  function reachableGeneraFrom(startId) {
    const visited = new Set();
    const genera = new Map();
    const dfs = (id) => {
      if (visited.has(id)) return;
      visited.add(id);
      const q = nodesById.get(id);
      if (!q) return;
      for (const a of q.answers) {
        if (a.next.startsWith("GENUS:")) {
          const name = a.next.slice(6);
          const g = genusByName.get(name);
          genera.set(name, g ? g.module : q.module);
        } else if (!a.next.startsWith("INDETERMINATE:") && !a.next.startsWith("REDIRECT:")) {
          dfs(a.next);
        }
      }
    };
    dfs(startId);
    return [...genera.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, module]) => ({ name, module }));
  }

  return {
    async run(cypher, params = {}) {
      if (cypher.includes("Character {id: 'CHR_01'}")) {
        const c = chars.characters.find((x) => x.id === "CHR_01");
        return {
          records: [
            rec({
              nameEn: c.name_en,
              nameTr: c.name_tr,
              chrId: c.id,
              values: c.values.map((code) => ({
                code,
                labelTr: c.value_labels_tr?.[code] || null,
                labelEn: c.value_labels_en?.[code] || null,
              })),
            }),
          ],
        };
      }
      if (cypher.includes("TREE_ENTRY")) {
        const eid = entryByMod.get(params.module);
        if (!eid) return { records: [] };
        const t = resolveTarget(eid);
        return { records: [rec({ q: { properties: t.properties } })] };
      }
      if (cypher.includes("ANSWER*1..10")) {
        return {
          records: reachableGeneraFrom(params.nodeId).map((g) => rec(g)),
        };
      }
      if (cypher.includes("WHERE a.key = $answerKey")) {
        const q = nodesById.get(params.nodeId);
        if (!q) return { records: [] };
        const hits = q.answers.filter((a) => a.answer_key === params.answerKey);
        return {
          records: hits.map((a) => {
            const target = resolveTarget(a.next);
            return rec({
              labels: target.labels,
              next: { properties: target.properties },
              answerKey: a.answer_key || null,
              val: a.value,
              labelEn: a.label_en || a.value,
              labelTr: a.label_tr || null,
            });
          }),
        };
      }
      if (cypher.includes("WHERE a.value = $answerValue")) {
        const q = nodesById.get(params.nodeId);
        if (!q) return { records: [] };
        let hits = q.answers.filter((a) => a.value === params.answerValue || a.value === "*");
        hits.sort((a, b) => Number(b.value === params.answerValue) - Number(a.value === params.answerValue));
        if (cypher.includes("LIMIT 1")) hits = hits.slice(0, 1);
        return {
          records: hits.map((a) => {
            const target = resolveTarget(a.next);
            return rec({
              labels: target.labels,
              next: { properties: target.properties },
              answerKey: a.answer_key || null,
              val: a.value,
              labelEn: a.label_en || a.value,
              labelTr: a.label_tr || null,
            });
          }),
        };
      }
      if (cypher.includes("-[a:ANSWER]->(next)")) {
        const q = nodesById.get(params.qId || params.nodeId);
        if (!q) return { records: [] };
        const sorted = [...q.answers].sort((a, b) =>
          (a.value || "").localeCompare(b.value || "") ||
          (a.answer_key || "").localeCompare(b.answer_key || "")
        );
        return {
          records: sorted.map((a) => {
            const target = resolveTarget(a.next);
            return rec({
              answerKey: a.answer_key || null,
              value: a.value,
              labelEn: a.label_en || a.value,
              labelTr: a.label_tr || null,
              nextType: target.nextType,
              labels: target.labels,
              next: { properties: target.properties },
            });
          }),
        };
      }
      if (cypher.includes("Character {id: $chrId}")) {
        const c = chars.characters.find((x) => x.id === params.chrId);
        if (!c) return { records: [] };
        return {
          records: [
            rec({
              nameEn: c.name_en,
              nameTr: c.name_tr,
              values: c.values.map((code) => ({
                code,
                labelTr: c.value_labels_tr?.[code] || null,
                labelEn: c.value_labels_en?.[code] || null,
              })),
            }),
          ],
        };
      }
      if (cypher.includes("HAS_RULE")) {
        const g = genusByName.get(params.name);
        if (!g) return { records: [] };
        const LEVEL = { M: "MANDATORY", D: "DIAGNOSTIC", S: "SUPPORTING", C: "CONTRADICTORY" };
        const rows = [];
        for (const [k, list] of Object.entries(g.rules || {})) {
          for (const item of list) {
            rows.push(
              rec({
                level: LEVEL[k],
                text: typeof item === "string" ? item : item.text,
                code: typeof item === "string" ? null : item.code || null,
              })
            );
          }
        }
        return { records: rows };
      }
      if (cypher.includes("CLOSEST_COMPARISON")) {
        const g = genusByName.get(params.name);
        return {
          records: [
            rec({
              comparisons: g?.closest_comparisons || [],
              module: g?.module || null,
            }),
          ],
        };
      }
      throw new Error(`Unhandled mock Cypher: ${cypher}`);
    },
    async close() {},
  };
}

async function withMockDiagnoseServer(trees, fn) {
  const neo4jModPath = require.resolve("../src/db/neo4j");
  const ctrlPath = require.resolve("../src/controllers/diagnoseController");
  const origNeo4j = require.cache[neo4jModPath];
  const origCtrl = require.cache[ctrlPath];

  require.cache[neo4jModPath] = {
    id: neo4jModPath,
    filename: neo4jModPath,
    loaded: true,
    exports: {
      getSession: () => createGraphMockSession(trees),
    },
  };
  delete require.cache[ctrlPath];

  const ctrl = require("../src/controllers/diagnoseController");
  const app = express();
  app.use(express.json());
  app.post("/api/diagnose/question/entry", ctrl.questionEntry);
  app.post("/api/diagnose/question", ctrl.question);

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    return await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    if (origNeo4j) require.cache[neo4jModPath] = origNeo4j;
    else delete require.cache[neo4jModPath];
    if (origCtrl) require.cache[ctrlPath] = origCtrl;
    else delete require.cache[ctrlPath];
  }
}

test("Görev 1: API walk routes AGG_Q2A.TUBULAR_COILED to AGG_Q3C, returns 409 for ambiguous legacy answerValue, and crawls 78/78 questions & 75/75 genera", async () => {
  const trees = loadTrees();
  await withMockDiagnoseServer(trees, async (baseUrl) => {
    const post = async (endpoint, body) => {
      const r = await fetch(baseUrl + endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return { status: r.status, body: await r.json() };
    };

    // Ambiguous legacy answerValue on AGG_Q2A must return 409
    const ambiguous = await post("/api/diagnose/question", {
      nodeId: "AGG_Q2A",
      answerValue: "TUBULAR",
    });
    assert.equal(ambiguous.status, 409);

    // Unique legacy answerValue on AGG_Q1 still works (backward compatibility)
    const legacyOk = await post("/api/diagnose/question", {
      nodeId: "AGG_Q1",
      answerValue: "ABSENT",
    });
    assert.equal(legacyOk.status, 200);
    assert.equal(legacyOk.body.node.id, "AGG_Q2A");
    assert.ok(legacyOk.body.node.answers.every((a) => typeof a.answerKey === "string" && a.answerKey.length > 0));

    // Tubular and coiled -> AGG_Q3C -> Ammodiscus
    const toQ3C = await post("/api/diagnose/question", {
      nodeId: "AGG_Q2A",
      answerKey: "AGG_Q2A.TUBULAR_COILED",
    });
    assert.equal(toQ3C.status, 200);
    assert.equal(toQ3C.body.node.id, "AGG_Q3C");

    const toAmmodiscus = await post("/api/diagnose/question", {
      nodeId: "AGG_Q3C",
      answerKey: "AGG_Q3C.SINGLE_PLANE",
    });
    assert.equal(toAmmodiscus.status, 200);
    assert.equal(toAmmodiscus.body.nodeType, "genus");
    assert.equal(toAmmodiscus.body.node.name, "Ammodiscus");

    // Exhaustive BFS crawl across all 3 modules using answerKey
    const visitedQuestions = new Set();
    const reachedGenera = new Set();
    const queue = [];

    for (const mod of ["AGGLUTINATED", "PORCELANEOUS", "HYALINE"]) {
      const entry = await post("/api/diagnose/question/entry", { module: mod });
      assert.equal(entry.status, 200);
      assert.equal(entry.body.nodeType, "question");
      queue.push(entry.body.node);
    }

    while (queue.length > 0) {
      const q = queue.shift();
      if (visitedQuestions.has(q.id)) continue;
      visitedQuestions.add(q.id);
      assert.ok(q.answers.length > 0, `${q.id} must have answers`);
      for (const ans of q.answers) {
        assert.ok(ans.answerKey, `${q.id} answer missing answerKey`);
        const step = await post("/api/diagnose/question", {
          nodeId: q.id,
          answerKey: ans.answerKey,
        });
        assert.equal(step.status, 200, `${q.id} -> ${ans.answerKey} failed with ${step.status}`);
        if (step.body.nodeType === "question") {
          queue.push(step.body.node);
        } else if (step.body.nodeType === "genus") {
          reachedGenera.add(step.body.node.name);
        }
      }
    }

    assert.equal(visitedQuestions.size, 78, "All 78 questions must be reachable");
    assert.ok(visitedQuestions.has("AGG_Q3C"), "AGG_Q3C must be reachable");
    assert.equal(reachedGenera.size, 75, "All 75 genera must be reachable");
    assert.ok(reachedGenera.has("Ammodiscus"), "Ammodiscus must be reachable");
  });
});
