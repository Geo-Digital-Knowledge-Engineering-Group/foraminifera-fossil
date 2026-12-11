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

function createTreeSession(trees) {
  const allGenera = MODULES.flatMap(
    (m) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, `genera_${m}.json`), "utf-8")).genera
  );
  const nodesById = new Map();
  for (const t of trees) {
    for (const n of t.nodes) nodesById.set(n.id, { ...n, module: t.module });
  }
  const genusByName = new Map(allGenera.map((g) => [g.genus, g]));
  const rec = (obj) => ({ get: (k) => obj[k], toObject: () => obj });

  function resolveTarget(nextStr) {
    if (nextStr.startsWith("GENUS:")) {
      const name = nextStr.slice(6);
      const g = genusByName.get(name) || { genus: name, module: "AGGLUTINATED" };
      return { labels: ["Genus"], nextType: "genus", properties: { name: g.genus, module: g.module } };
    }
    if (nextStr.startsWith("INDETERMINATE:") || nextStr.startsWith("REDIRECT:")) {
      const [kind] = nextStr.split(":");
      return { labels: ["Outcome"], nextType: "outcome", properties: { id: nextStr.replace(":", "_"), kind } };
    }
    const q = nodesById.get(nextStr);
    return {
      labels: ["Question"],
      nextType: "question",
      properties: {
        id: q.id,
        code: q.code || "",
        textEn: q.text_en || "",
        textTr: q.text_tr || "",
        module: q.module,
        chrId: q.chr_id || null,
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
          genera.set(name, genusByName.get(name)?.module || q.module);
        } else if (!a.next.startsWith("INDETERMINATE:") && !a.next.startsWith("REDIRECT:")) {
          dfs(a.next);
        }
      }
    };
    dfs(startId);
    return [...genera.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, module]) => ({ name, module }));
  }

  return {
    async run(cypher, params = {}) {
      if (cypher.includes("MATCH (g:Genus)-[:BELONGS_TO]->(m:Module)")) {
        return {
          records: allGenera
            .slice()
            .sort((a, b) => a.genus.localeCompare(b.genus))
            .map((g) => rec({ name: g.genus, module: g.module })),
        };
      }
      if (cypher.includes("ANSWER*1..10")) {
        return { records: reachableGeneraFrom(params.nodeId).map((g) => rec(g)) };
      }
      if (cypher.includes("WHERE a.key = $answerKey")) {
        const q = nodesById.get(params.nodeId);
        if (!q) return { records: [] };
        return {
          records: q.answers
            .filter((a) => a.answer_key === params.answerKey)
            .map((a) => {
              const t = resolveTarget(a.next);
              return rec({ labels: t.labels, next: { properties: t.properties }, answerKey: a.answer_key, val: a.value });
            }),
        };
      }
      if (cypher.includes("WHERE a.value = $answerValue")) {
        const q = nodesById.get(params.nodeId);
        if (!q) return { records: [] };
        return {
          records: q.answers
            .filter((a) => a.value === params.answerValue || a.value === "*")
            .map((a) => {
              const t = resolveTarget(a.next);
              return rec({ labels: t.labels, next: { properties: t.properties }, answerKey: a.answer_key, val: a.value });
            }),
        };
      }
      if (cypher.includes("-[a:ANSWER]->(next)")) {
        const q = nodesById.get(params.qId || params.nodeId);
        if (!q) return { records: [] };
        return {
          records: [...q.answers]
            .sort((a, b) => (a.value || "").localeCompare(b.value || "") || (a.answer_key || "").localeCompare(b.answer_key || ""))
            .map((a) => {
              const t = resolveTarget(a.next);
              return rec({
                answerKey: a.answer_key || null,
                value: a.value,
                labelEn: a.label_en || a.value,
                labelTr: a.label_tr || null,
                nextType: t.nextType,
                labels: t.labels,
                next: { properties: t.properties },
              });
            }),
        };
      }
      if (cypher.includes("HAS_RULE")) return { records: [] };
      if (cypher.includes("CLOSEST_COMPARISON")) return { records: [rec({ comparisons: [], module: "AGGLUTINATED" })] };
      if (cypher.includes("Character {id: $chrId}")) return { records: [] };
      throw new Error(`Unhandled mock Cypher: ${cypher}`);
    },
    async close() {},
  };
}

async function withServer(trees, fn) {
  const neo4jPath = require.resolve("../src/db/neo4j");
  const ctrlPath = require.resolve("../src/controllers/diagnoseController");
  const origNeo4j = require.cache[neo4jPath];
  const origCtrl = require.cache[ctrlPath];

  require.cache[neo4jPath] = {
    id: neo4jPath,
    filename: neo4jPath,
    loaded: true,
    exports: { getSession: () => createTreeSession(trees) },
  };
  delete require.cache[ctrlPath];

  const ctrl = require("../src/controllers/diagnoseController");
  const app = express();
  app.use(express.json());
  app.post("/api/diagnose/question", ctrl.question);

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    return await fn(baseUrl);
  } finally {
    await new Promise((r) => server.close(r));
    if (origNeo4j) require.cache[neo4jPath] = origNeo4j;
    else delete require.cache[neo4jPath];
    if (origCtrl) require.cache[ctrlPath] = origCtrl;
    else delete require.cache[ctrlPath];
  }
}

test("Görev 2: NOT_OBSERVABLE and UNCERTAIN return 200 neutral outcome with neutralState on all 78/78 questions (including wildcard questions AGG_Q4H, AGG_Q4I, AGG_Q5E, AGG_Q6B)", async () => {
  const trees = loadTrees();
  const allQuestionIds = trees.flatMap((t) => t.nodes.map((n) => n.id));
  assert.equal(allQuestionIds.length, 78);

  await withServer(trees, async (baseUrl) => {
    for (const qid of allQuestionIds) {
      const results = {};
      for (const state of ["NOT_OBSERVABLE", "UNCERTAIN"]) {
        const res = await fetch(baseUrl + "/api/diagnose/question", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nodeId: qid, answerValue: state }),
        });
        assert.equal(res.status, 200, `${qid} with ${state} expected 200, got ${res.status}`);
        const body = await res.json();
        assert.equal(body.nodeType, "outcome", `${qid} with ${state} must return neutral outcome, not walk wildcard`);
        assert.equal(body.neutralState, state, `${qid} response must echo neutralState=${state}`);
        assert.equal(body.node.neutralState, state);
        assert.equal(body.node.kind, state);
        assert.equal(body.node.skippedQuestion, qid);
        assert.ok(Array.isArray(body.node.reachableGenera));
        assert.ok(Array.isArray(body.node.availableBranches) && body.node.availableBranches.length > 0);
        results[state] = body;
      }
      // NOT_OBSERVABLE and UNCERTAIN must yield identical reachableGenera and availableBranches
      assert.deepEqual(results.NOT_OBSERVABLE.node.reachableGenera, results.UNCERTAIN.node.reachableGenera);
      assert.deepEqual(results.NOT_OBSERVABLE.node.availableBranches, results.UNCERTAIN.node.availableBranches);
    }
  });
});

test("Görev 2: neutral state walks '*' edge ONLY when '*' is the sole outgoing edge of a question", async () => {
  const syntheticTree = [
    {
      module: "AGGLUTINATED",
      entry: "SOLO_STAR",
      nodes: [
        {
          id: "SOLO_STAR",
          code: "S1",
          text_en: "Single wildcard forwarding question",
          text_tr: "Tek joker cikisli soru",
          answers: [{ value: "*", answer_key: "SOLO_STAR.WILDCARD", label_en: "Any", next: "NEXT_Q" }],
        },
        {
          id: "NEXT_Q",
          code: "S2",
          text_en: "Follow-up question",
          text_tr: "Sonraki soru",
          answers: [
            { value: "YES", answer_key: "NEXT_Q.YES", label_en: "Yes", next: "GENUS:Ammodiscus" },
            { value: "*", answer_key: "NEXT_Q.WILDCARD", label_en: "No", next: "GENUS:Glomospira" },
          ],
        },
      ],
    },
  ];

  await withServer(syntheticTree, async (baseUrl) => {
    for (const state of ["NOT_OBSERVABLE", "UNCERTAIN"]) {
      // Sole '*' edge -> walks to NEXT_Q
      const r1 = await fetch(baseUrl + "/api/diagnose/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodeId: "SOLO_STAR", answerValue: state }),
      });
      assert.equal(r1.status, 200);
      const b1 = await r1.json();
      assert.equal(b1.nodeType, "question");
      assert.equal(b1.node.id, "NEXT_Q");
      assert.equal(b1.neutralState, state);

      // Multiple outgoing edges (YES + '*') -> stays neutral outcome, does NOT walk '*'
      const r2 = await fetch(baseUrl + "/api/diagnose/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodeId: "NEXT_Q", answerValue: state }),
      });
      assert.equal(r2.status, 200);
      const b2 = await r2.json();
      assert.equal(b2.nodeType, "outcome");
      assert.equal(b2.neutralState, state);
      assert.deepEqual(
        b2.node.reachableGenera.map((g) => g.name),
        ["Ammodiscus", "Glomospira"]
      );
    }
  });
});

test("Görev 2: client UI separates Not Observable and Uncertain into two distinct buttons", () => {
  const fossilsSrc = fs.readFileSync(path.join(__dirname, "../../client/src/pages/Fossils.js"), "utf-8");
  const langSrc = fs.readFileSync(path.join(__dirname, "../../client/src/contexts/LanguageContext.js"), "utf-8");
  assert.match(fossilsSrc, /value:\s*["']NOT_OBSERVABLE["']/);
  assert.match(fossilsSrc, /value:\s*["']UNCERTAIN["']/);
  assert.match(fossilsSrc, /btn\.not_observable/);
  assert.match(fossilsSrc, /btn\.uncertain/);
  assert.match(langSrc, /"btn\.not_observable":\s*"Gözlenemiyor"/);
  assert.match(langSrc, /"btn\.uncertain":\s*"Emin değilim"/);
  assert.match(langSrc, /"btn\.not_observable":\s*"Not Observable"/);
  assert.match(langSrc, /"btn\.uncertain":\s*"Uncertain"/);
});
