#!/usr/bin/env node
/**
 * verify_worms_v33.cjs
 *
 * One-shot live WoRMS verification against all 75 genera in api/data/genera_*.json
 * using the production wormsService.searchByName (with extant_only=false).
 * Writes structured results to eval/results/v33_worms_verification.json.
 */

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const Module = require("node:module");

// Allow running without a Neo4j connection (searchByName does not touch Neo4j).
process.env.WORMS_TIMEOUT = process.env.WORMS_TIMEOUT || "12000";

const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  if (request === "../db/neo4j" || request.endsWith("db/neo4j")) {
    return "__noop_neo4j__";
  }
  return origResolve.call(this, request, parent, isMain, options);
};
require.cache["__noop_neo4j__"] = {
  id: "__noop_neo4j__",
  filename: "__noop_neo4j__",
  loaded: true,
  exports: {
    getSession: () => ({ run: async () => ({ records: [] }), close: async () => {} }),
  },
};

const { searchByName, CACHE_VERSION } = require("../api/src/services/wormsService");
Module._resolveFilename = origResolve;

const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "api/data");
const OUT_PATH = path.join(ROOT, "eval/results/v33_worms_verification.json");

function loadAllGenera() {
  const rows = [];
  for (const mod of ["agglutinated", "porcelaneous", "hyaline"]) {
    const j = JSON.parse(fs.readFileSync(path.join(DATA_DIR, `genera_${mod}.json`), "utf-8"));
    for (const g of j.genera) {
      rows.push({ genus: g.genus, module: g.module });
    }
  }
  return rows;
}

async function queryWithRetry(name, attempts = 3) {
  let lastErr = null;
  for (let i = 0; i < attempts; i++) {
    try {
      return await searchByName(name);
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
  throw lastErr;
}

async function main() {
  const genera = loadAllGenera();
  assert.equal(genera.length, 75, "Expected 75 genera");

  const results = [];
  const accepted = [];
  const unaccepted = [];
  const notFound = [];

  for (const { genus, module } of genera) {
    const rec = await queryWithRetry(genus);
    if (!rec) {
      notFound.push(genus);
      results.push({
        genus,
        module,
        found: false,
        status: "not_found",
        aphiaId: null,
        valid_name: null,
        valid_AphiaID: null,
        authority: null,
        phylum: null,
        class: null,
        isExtinct: null,
      });
    } else {
      const status = (rec.status || "").toLowerCase();
      const entry = {
        genus,
        module,
        found: true,
        status,
        aphiaId: rec.AphiaID,
        scientificname: rec.scientificname,
        valid_name: rec.valid_name || null,
        valid_AphiaID: rec.valid_AphiaID || null,
        authority: rec.authority || null,
        phylum: rec.phylum || null,
        class: rec.class || null,
        isExtinct: rec.isExtinct ?? null,
        url: rec.url || null,
      };
      results.push(entry);
      if (status === "accepted") accepted.push(entry);
      else unaccepted.push(entry);
    }
    // Polite pacing against WoRMS REST API
    await new Promise((r) => setTimeout(r, 80));
  }

  const idalina = results.find((r) => r.genus === "Idalina");
  const summary = {
    verifiedAt: new Date().toISOString(),
    cacheVersion: CACHE_VERSION,
    queryParameters: "like=false&marine_only=false&extant_only=false",
    totalGenera: genera.length,
    acceptedCount: accepted.length,
    unacceptedCount: unaccepted.length,
    notFoundCount: notFound.length,
    unacceptedSynonyms: unaccepted.map((u) => ({
      genus: u.genus,
      aphiaId: u.aphiaId,
      status: u.status,
      valid_name: u.valid_name,
      valid_AphiaID: u.valid_AphiaID,
    })),
    notFoundGenera: notFound,
    idalinaCheck: idalina
      ? { status: idalina.status, aphiaId: idalina.aphiaId, authority: idalina.authority }
      : null,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify({ summary, records: results }, null, 2) + "\n", "utf-8");
  console.log(JSON.stringify(summary, null, 2));

  // Acceptance criteria assertions (Task 4)
  assert.equal(accepted.length, 70, `Expected 70 accepted genera, got ${accepted.length}`);
  assert.equal(unaccepted.length, 3, `Expected 3 unaccepted synonyms, got ${unaccepted.length}`);
  assert.equal(notFound.length, 2, `Expected 2 not-found genera, got ${notFound.length}`);
  assert.deepEqual(notFound.slice().sort(), ["Chordoperculinoides", "Pyrgoina"]);
  assert.equal(idalina.status, "accepted");
  assert.equal(idalina.aphiaId, 520932);

  const synMap = Object.fromEntries(unaccepted.map((u) => [u.genus, u.valid_name]));
  assert.deepEqual(synMap, {
    Planocamerinoides: "Nummulites",
    Palaeonummulites: "Nummulites",
    Nummulitoides: "Ranikothalia",
  });
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
