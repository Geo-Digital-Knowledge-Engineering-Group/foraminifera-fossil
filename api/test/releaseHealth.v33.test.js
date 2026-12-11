const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { once } = require("node:events");

async function withMockHealthServer(neo4jRecords, fn) {
  const neo4jPath = require.resolve("../src/db/neo4j");
  const healthCtrlPath = require.resolve("../src/controllers/healthController");
  const healthRoutePath = require.resolve("../src/routes/healthRoutes");
  const appPath = require.resolve("../src/app");

  const saved = new Map();
  for (const p of [neo4jPath, healthCtrlPath, healthRoutePath, appPath]) {
    saved.set(p, require.cache[p]);
  }
  const origUri = process.env.NEO4J_URI;
  process.env.NEO4J_URI = "bolt://mock-test:7687";

  const rec = (obj) => ({ get: (k) => obj[k], toObject: () => obj });
  require.cache[neo4jPath] = {
    id: neo4jPath,
    filename: neo4jPath,
    loaded: true,
    exports: {
      getSession: () => ({
        run: async () => ({ records: neo4jRecords.map(rec) }),
        close: async () => {},
      }),
    },
  };
  delete require.cache[healthCtrlPath];
  delete require.cache[healthRoutePath];
  delete require.cache[appPath];

  const app = require("../src/app");
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    return await fn(baseUrl);
  } finally {
    await new Promise((r) => server.close(r));
    if (origUri === undefined) delete process.env.NEO4J_URI;
    else process.env.NEO4J_URI = origUri;
    for (const [p, entry] of saved.entries()) {
      if (entry) require.cache[p] = entry;
      else delete require.cache[p];
    }
  }
}

test("Görev 6: releaseInfo computes deterministic sorted SHA-256 over api/data/*.json and reports tag v33", () => {
  const { computeDataSha256, getApiReleaseInfo } = require("../src/services/releaseInfo");
  const a = computeDataSha256();
  const b = computeDataSha256();
  assert.equal(a.dataSha256, b.dataSha256);
  assert.match(a.dataSha256, /^[0-9a-f]{64}$/);
  assert.ok(a.files.includes("characters.json"));
  assert.ok(a.files.includes("rule_chr_mapping.json"));
  assert.deepEqual(a.files, [...a.files].sort());

  const info = getApiReleaseInfo();
  assert.equal(info.tag, "v33");
  assert.equal(info.dataSha256, a.dataSha256);
  assert.equal(typeof info.gitCommit, "string");
  assert.ok(info.gitCommit.length > 0);
});

test("Görev 6: /api/health returns status ok with release metadata when graph matches API", async () => {
  const { getApiReleaseInfo } = require("../src/services/releaseInfo");
  const apiInfo = getApiReleaseInfo();

  await withMockHealthServer(
    [
      {
        tag: apiInfo.tag,
        gitCommit: apiInfo.gitCommit,
        dataSha256: apiInfo.dataSha256,
        importedAt: "2026-12-11T12:00:00.000Z",
      },
    ],
    async (baseUrl) => {
      const res = await fetch(baseUrl + "/api/health");
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.status, "ok");
      assert.equal(body.api.tag, "v33");
      assert.equal(body.api.dataSha256, apiInfo.dataSha256);
      assert.equal(body.api.gitCommit, apiInfo.gitCommit);
      assert.equal(body.graph.tag, "v33");
      assert.equal(body.graph.dataSha256, apiInfo.dataSha256);
      assert.equal(body.graph.importedAt, "2026-12-11T12:00:00.000Z");
    }
  );
});

test("Görev 6: /api/health returns status version_mismatch when graph tag, dataSha256, or Release node mismatches API", async () => {
  const { getApiReleaseInfo } = require("../src/services/releaseInfo");
  const apiInfo = getApiReleaseInfo();

  // Case 1: missing Release node (e.g. legacy pre-v33 graph)
  await withMockHealthServer([], async (baseUrl) => {
    const res = await fetch(baseUrl + "/api/health");
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, "version_mismatch");
    assert.equal(body.graph, null);
  });

  // Case 2: mismatched dataSha256
  await withMockHealthServer(
    [
      {
        tag: apiInfo.tag,
        gitCommit: apiInfo.gitCommit,
        dataSha256: "0".repeat(64),
        importedAt: "2026-12-11T12:00:00.000Z",
      },
    ],
    async (baseUrl) => {
      const res = await fetch(baseUrl + "/api/health");
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.status, "version_mismatch");
    }
  );

  // Case 3: mismatched tag
  await withMockHealthServer(
    [
      {
        tag: "v32",
        gitCommit: "f7cafc9",
        dataSha256: apiInfo.dataSha256,
        importedAt: "2026-12-08T12:00:00.000Z",
      },
    ],
    async (baseUrl) => {
      const res = await fetch(baseUrl + "/api/health");
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.status, "version_mismatch");
    }
  );
});

test("Görev 6: computeDataSha256 is invariant to CRLF vs LF line endings across Windows and Linux", () => {
  const os = require("node:os");
  const { computeDataSha256 } = require("../src/services/releaseInfo");
  const dirLf = fs.mkdtempSync(path.join(os.tmpdir(), "foram-sha-lf-"));
  const dirCrlf = fs.mkdtempSync(path.join(os.tmpdir(), "foram-sha-crlf-"));
  try {
    fs.writeFileSync(path.join(dirLf, "a.json"), "{\n  \"k\": 1\n}\n", "utf-8");
    fs.writeFileSync(path.join(dirCrlf, "a.json"), "{\r\n  \"k\": 1\r\n}\r\n", "utf-8");
    assert.equal(computeDataSha256(dirLf).dataSha256, computeDataSha256(dirCrlf).dataSha256);
  } finally {
    fs.rmSync(dirLf, { recursive: true, force: true });
    fs.rmSync(dirCrlf, { recursive: true, force: true });
  }
});

test("Görev 6: client Footer renders release version tag", () => {
  const footerSrc = fs.readFileSync(
    path.join(__dirname, "../../client/src/components/Footer.js"),
    "utf-8"
  );
  const webpackSrc = fs.readFileSync(
    path.join(__dirname, "../../client/webpack.config.js"),
    "utf-8"
  );
  assert.match(footerSrc, /REACT_APP_RELEASE_TAG/);
  assert.match(footerSrc, /site-footer-version/);
  assert.match(webpackSrc, /REACT_APP_RELEASE_TAG/);
});
