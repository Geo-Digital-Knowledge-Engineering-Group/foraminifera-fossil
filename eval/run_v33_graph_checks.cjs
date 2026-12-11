/* Loads, queries, and end-to-end crawls ONLY the isolated local v33 test database. */
const fs = require("fs");
const path = require("path");
const assert = require("assert/strict");
const cp = require("child_process");
const { once } = require("events");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "eval", "results", "v33");
const neo4j = require(path.join(ROOT, "api", "node_modules", "neo4j-driver"));
const { runCrawl } = require(path.join(__dirname, "crawl_v33_api.cjs"));
const { getApiReleaseInfo } = require(path.join(ROOT, "api", "src", "services", "releaseInfo"));

const read = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, "api", "data", n), "utf8"));
const rules = read("rule_chr_mapping.json");
const characters = read("characters.json").characters;
const levels = { M: "MANDATORY", D: "DIAGNOSTIC", S: "SUPPORTING", C: "CONTRADICTORY" };

const uri = process.env.ISOLATED_NEO4J_URI || "bolt://127.0.0.1:17687";
const user = process.env.ISOLATED_NEO4J_USERNAME || "neo4j";
const password = process.env.ISOLATED_NEO4J_PASSWORD || "v33-local-test";
const database = process.env.ISOLATED_NEO4J_DATABASE || "neo4j";

function normalize(rows) {
  return [...new Set(rows.map((x) => JSON.stringify(x, Object.keys(x).sort())))].sort();
}

async function main() {
  assert(
    uri.startsWith("bolt://127.0.0.1:") || uri.startsWith("bolt://localhost:"),
    `Refusing to run isolated checks against non-local URI: ${uri}`
  );
  fs.mkdirSync(OUT, { recursive: true });

  // 1. Run api/import_ontology.js against isolated Neo4j
  const run = cp.spawnSync(process.execPath, ["import_ontology.js"], {
    cwd: path.join(ROOT, "api"),
    encoding: "utf8",
    env: {
      ...process.env,
      NEO4J_URI: uri,
      NEO4J_USERNAME: user,
      NEO4J_PASSWORD: password,
      NEO4J_DATABASE: database,
      RELEASE_TAG: "v33",
    },
  });
  fs.writeFileSync(path.join(OUT, "isolated_graph_import.txt"), (run.stdout || "") + (run.stderr || ""), "utf8");
  assert.equal(run.status, 0, `import_ontology.js failed:\n${run.stderr || run.stdout}`);

  const driver = neo4j.driver(uri, neo4j.auth.basic(user, password));
  const session = driver.session({ database });
  let server = null;
  let apiCloseDriver = null;

  try {
    // 2. Verify Release node in Neo4j
    const relRes = await session.run(
      `MATCH (r:Release) RETURN r.tag AS tag, r.gitCommit AS gitCommit, r.dataSha256 AS dataSha256, r.importedAt AS importedAt`
    );
    assert.equal(relRes.records.length, 1, "Expected exactly 1 Release node");
    const relProps = relRes.records[0].toObject();
    const localRelease = getApiReleaseInfo();
    assert.equal(relProps.tag, "v33");
    assert.equal(relProps.dataSha256, localRelease.dataSha256);
    assert.ok(relProps.importedAt);

    // 3. Run all 10 Cypher competency queries (CQ1-CQ10)
    const file = fs.readFileSync(
      path.join(ROOT, "client/src/assets/scs/supplementary/S2_competency_queries/S2_queries.cypher"),
      "utf8"
    );
    const blocks = file.split(/(?=\/\/ CQ\d+:)/).filter((x) => x.startsWith("// CQ"));
    assert.equal(blocks.length, 10);
    const evidence = [];

    for (const block of blocks) {
      const id = block.match(/CQ\d+/)[0];
      const params = JSON.parse(block.match(/Parameters:\s*(\{[^\n]*\})/)[1]);
      const query = block
        .split("\n")
        .filter((x) => !x.trim().startsWith("//"))
        .join("\n")
        .trim();
      const result = await session.run(query, params);
      const rows = result.records.map((r) => r.toObject());
      let expected = null;

      if (id === "CQ1") {
        expected = rules
          .filter((r) => r.module === params.m)
          .flatMap((r) =>
            r.mappings.length
              ? r.mappings.map((m) => ({
                  genus: r.genus,
                  level: levels[r.level],
                  character: m.chr_id,
                  state: m.value ?? null,
                }))
              : [{ genus: r.genus, level: levels[r.level], character: null, state: null }]
          );
      }
      if (id === "CQ2") {
        expected = rules
          .filter((r) => r.genus === params.g && r.level === "M")
          .flatMap((r) =>
            r.mappings
              .filter((m) => m.chr_id === params.c)
              .map((m) => ({ text: r.text, state: m.value ?? null }))
          );
      }
      if (id === "CQ3") {
        const shared = rules
          .filter((r) => r.genus === params.g && r.level === "D")
          .flatMap((r) => r.mappings.filter((m) => m.value));
        expected = rules
          .filter((r) => r.genus !== params.g && r.level === "D")
          .flatMap((r) =>
            r.mappings
              .filter((m) => m.value && shared.some((a) => a.chr_id === m.chr_id && a.value === m.value))
              .map((m) => ({ genus: r.genus, character: m.chr_id }))
          );
      }
      if (id === "CQ4") {
        expected = characters.find((c) => c.id === params.c).values.map((state) => ({ state }));
      }
      if (id === "CQ5") {
        const tree = ["agglutinated", "porcelaneous", "hyaline"]
          .map((m) => read("decision_tree_" + m + ".json"))
          .find((t) => t.nodes.some((n) => n.id === params.q));
        const nodes = Object.fromEntries(tree.nodes.map((n) => [n.id, n]));
        const genera = new Set();
        const walk = (nid) => {
          for (const a of nodes[nid].answers) {
            if (a.next.startsWith("GENUS:")) genera.add(a.next.slice(6));
            else if (nodes[a.next]) walk(a.next);
          }
        };
        walk(params.q);
        expected = [...genera].map((genus) => ({ genus }));
      }
      if (id === "CQ6") {
        const tree = read("decision_tree_" + params.m.toLowerCase() + ".json");
        const asked = new Set(
          tree.nodes.flatMap((n) => [n.chr_id, ...n.answers.flatMap((a) => Object.keys(a.maps_to || {}))]).filter(Boolean)
        );
        expected = characters.filter((c) => !asked.has(c.id)).map((c) => ({ character: c.id }));
      }
      if (id === "CQ7") {
        expected = rules.filter((r) => !r.mappings.some((m) => m.value)).map((r) => ({ rule_key: r.rule_key }));
      }
      if (id === "CQ8") {
        expected = [];
      }
      if (id === "CQ9") {
        expected = ["agglutinated", "porcelaneous", "hyaline"]
          .flatMap((m) => read("genera_" + m + ".json").genera)
          .filter((g) => (g.system_flags || []).some((f) => f.includes("taxonomicReviewRequired = TRUE")))
          .map((g) => ({ genus: g.genus }));
      }
      if (expected !== null) {
        assert.deepEqual(normalize(rows), normalize(expected), `${id} differs from master JSON`);
      }
      if (id === "CQ10") {
        assert(rows.length > 0, "CQ10 must retrieve actual linked profile data");
      }
      evidence.push({
        id,
        query,
        parameters: params,
        rows,
        passed: true,
        expected_source: expected === null ? "Actual stored TaxonProfile records" : "Independent master-JSON projection",
      });
    }

    const components = (
      await session.run("CALL dbms.components() YIELD name,versions,edition RETURN name,versions,edition")
    ).records.map((r) => r.toObject());

    fs.writeFileSync(
      path.join(OUT, "competency_queries.json"),
      JSON.stringify(
        {
          database: uri,
          isolated_test_database: true,
          production_database_modified: false,
          release: relProps,
          components,
          checks: evidence,
        },
        null,
        2
      ) + "\n",
      "utf8"
    );

    // 4. Boot real Express API against isolated Neo4j & run exhaustive v33 crawl + probe_A2
    process.env.NEO4J_URI = uri;
    process.env.NEO4J_USERNAME = user;
    process.env.NEO4J_PASSWORD = password;
    process.env.NEO4J_DATABASE = database;
    process.env.RELEASE_TAG = "v33";

    const app = require(path.join(ROOT, "api", "src", "app"));
    const { closeDriver } = require(path.join(ROOT, "api", "src", "db", "neo4j"));
    apiCloseDriver = closeDriver;

    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    const crawlSummary = await runCrawl({
      baseUrl,
      expectReleaseTag: "v33",
      checkSha: true,
      withProbeA2: true,
    });

    // 5. Verify /api/health returns version_mismatch when graph Release differs, then restore
    await session.run(`MATCH (r:Release) SET r.tag = 'v32'`);
    const mismatchRes = await fetch(`${baseUrl}/api/health`);
    const mismatchBody = await mismatchRes.json();
    assert.equal(mismatchRes.status, 200);
    assert.equal(mismatchBody.status, "version_mismatch");
    await session.run(`MATCH (r:Release) SET r.tag = 'v33'`);
    const restoredRes = await fetch(`${baseUrl}/api/health`);
    const restoredBody = await restoredRes.json();
    assert.equal(restoredBody.status, "ok");

    crawlSummary.versionMismatchVerified = {
      mismatchStatus: mismatchBody.status,
      mismatchReasons: mismatchBody.mismatchReasons,
      restoredStatus: restoredBody.status,
    };

    fs.writeFileSync(path.join(OUT, "api_crawl_v33.json"), JSON.stringify(crawlSummary, null, 2) + "\n", "utf8");

    console.log(
      JSON.stringify(
        {
          competencyQueriesPassed: evidence.length,
          releaseTag: relProps.tag,
          dataSha256: relProps.dataSha256,
          questionsReached: crawlSummary.decisionTreeCrawl.questionsReached,
          generaReached: crawlSummary.decisionTreeCrawl.generaReached,
          aggQ3cReached: crawlSummary.decisionTreeCrawl.aggQ3cReached,
          ammodiscusReached: crawlSummary.decisionTreeCrawl.ammodiscusReached,
          neutralRequestsPassed: crawlSummary.neutralStates.totalRequestsPassed,
          probeA2ExactMatches: crawlSummary.probeA2.exactMatches,
          versionMismatchVerified: true,
          production_database_modified: false,
        },
        null,
        2
      )
    );

  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (apiCloseDriver) {
      await apiCloseDriver().catch(() => {});
    }
    await session.close().catch(() => {});
    await driver.close().catch(() => {});
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
