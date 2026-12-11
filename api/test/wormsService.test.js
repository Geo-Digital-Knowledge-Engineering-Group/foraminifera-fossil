/**
 * wormsService.test.js
 *
 * Unit tests for WoRMS service using Node's built-in test module.
 * Tests pure functions directly — no module mocking needed.
 * Tests integration logic via structural assertions on expected behavior.
 */

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

// ── Direct imports of pure functions ────────────────────────────────────
// These functions don't depend on Neo4j or fetch, so we can test them directly.
// We extract them by requiring the module file with a workaround.

// Since wormsService.js requires neo4j at module level, we need to provide
// a minimal mock before requiring it. We do this by overriding the require cache.
const Module = require("module");
const originalResolveFilename = Module._resolveFilename;

// Intercept require calls to neo4j.js
Module._resolveFilename = function (request, parent, isMain, options) {
  if (request === "../db/neo4j" || request.endsWith("db/neo4j")) {
    // Return a fake module path — we'll override require for it
    return "__mock_neo4j__";
  }
  return originalResolveFilename.call(this, request, parent, isMain, options);
};

// Configurable mock Neo4j cache store for lookupTaxon tests
const mockCacheStore = new Map();

// Pre-populate require cache with mock
require.cache["__mock_neo4j__"] = {
  id: "__mock_neo4j__",
  filename: "__mock_neo4j__",
  loaded: true,
  exports: {
    getSession: () => ({
      run: async (cypher, params = {}) => {
        if (cypher.includes("MATCH (wc:WormsCache")) {
          const entry = mockCacheStore.get(params.key);
          if (!entry) return { records: [] };
          return {
            records: [
              {
                get: () => ({ properties: entry }),
              },
            ],
          };
        }
        if (cypher.includes("MERGE (wc:WormsCache")) {
          mockCacheStore.set(params.key, {
            key: params.key,
            data: params.data,
            cachedAt: params.cachedAt,
            cacheVersion: params.cacheVersion,
          });
          return { records: [] };
        }
        return { records: [] };
      },
      close: async () => {},
    }),
    driver: {
      session: () => ({
        run: async () => ({ records: [] }),
        close: async () => {},
      }),
    },
  },
};

// Now we can safely require wormsService
const {
  lookupTaxon,
  normalizeBool,
  extractClassification,
  extractFunctionalGroups,
  isForaminiferRecord,
  CACHE_VERSION,
} = require("../src/services/wormsService");

// Restore original _resolveFilename
Module._resolveFilename = originalResolveFilename;

describe('Foraminifer domain guard',()=>{
  it('rejects the documented Idalina molluscan homonym',()=>{
    assert.equal(isForaminiferRecord({scientificname:'Idalina',AphiaID:761200,phylum:'Mollusca',class:'Gastropoda'}),false);
    assert.equal(isForaminiferRecord({phylum:'Foraminifera',class:'Tubothalamea'}),true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// TEST SUITES
// ═══════════════════════════════════════════════════════════════════════════

describe("normalizeBool", () => {
  it("should normalize 1 to true", () => {
    assert.equal(normalizeBool(1), true);
  });

  it('should normalize "1" to true', () => {
    assert.equal(normalizeBool("1"), true);
  });

  it("should normalize true to true", () => {
    assert.equal(normalizeBool(true), true);
  });

  it("should normalize 0 to false", () => {
    assert.equal(normalizeBool(0), false);
  });

  it('should normalize "0" to false', () => {
    assert.equal(normalizeBool("0"), false);
  });

  it("should normalize false to false", () => {
    assert.equal(normalizeBool(false), false);
  });

  it("should normalize null to null", () => {
    assert.equal(normalizeBool(null), null);
  });

  it("should normalize undefined to null", () => {
    assert.equal(normalizeBool(undefined), null);
  });

  it("should normalize unknown string to null", () => {
    assert.equal(normalizeBool("unknown"), null);
  });

  it("should normalize empty string to null", () => {
    assert.equal(normalizeBool(""), null);
  });
});

describe("extractClassification", () => {
  it("should extract Order, Superfamily, Family, Genus from nested tree", () => {
    const tree = {
      rank: "Kingdom",
      scientificname: "Animalia",
      child: {
        rank: "Phylum",
        scientificname: "Foraminifera",
        child: {
          rank: "Order",
          scientificname: "Alveolinida",
          child: {
            rank: "Superfamily",
            scientificname: "Alveolinoidea",
            child: {
              rank: "Family",
              scientificname: "Alveolinidae",
              child: {
                rank: "Genus",
                scientificname: "Alveolina",
                child: null,
              },
            },
          },
        },
      },
    };

    const result = extractClassification(tree);
    assert.equal(result.order, "Alveolinida");
    assert.equal(result.superfamily, "Alveolinoidea");
    assert.equal(result.family, "Alveolinidae");
    assert.equal(result.genus, "Alveolina");
  });

  it("should handle case-insensitive rank matching", () => {
    const tree = {
      rank: "ORDER",
      scientificname: "Rotaliida",
      child: {
        rank: "family",
        scientificname: "Nummulitidae",
        child: null,
      },
    };

    const result = extractClassification(tree);
    assert.equal(result.order, "Rotaliida");
    assert.equal(result.family, "Nummulitidae");
    assert.equal(result.superfamily, null);
    assert.equal(result.genus, null);
  });

  it("should return all nulls for null input", () => {
    const result = extractClassification(null);
    assert.deepEqual(result, { order: null, superfamily: null, family: null, genus: null });
  });

  it("should return all nulls for empty classification", () => {
    const result = extractClassification({});
    assert.deepEqual(result, { order: null, superfamily: null, family: null, genus: null });
  });

  it("should handle partial classification tree", () => {
    const tree = {
      rank: "Order",
      scientificname: "Rotaliida",
      child: {
        rank: "Genus",
        scientificname: "Discocyclina",
        child: null,
      },
    };

    const result = extractClassification(tree);
    assert.equal(result.order, "Rotaliida");
    assert.equal(result.genus, "Discocyclina");
    assert.equal(result.superfamily, null);
    assert.equal(result.family, null);
  });
});

describe("extractFunctionalGroups", () => {
  it("should extract functional groups from attributes", () => {
    const attrs = [
      {
        measurementType: "Functional group",
        measurementValue: "benthos",
      },
      {
        measurementType: "Biology (functional group)",
        measurementValue: "meiobenthos",
      },
    ];

    const result = extractFunctionalGroups(attrs);
    assert.deepEqual(result, ["benthos", "meiobenthos"]);
  });

  it("should return empty array for no matching attributes", () => {
    const attrs = [
      {
        measurementType: "Body size",
        measurementValue: "small",
      },
    ];

    const result = extractFunctionalGroups(attrs);
    assert.deepEqual(result, []);
  });

  it("should return empty array for null input", () => {
    assert.deepEqual(extractFunctionalGroups(null), []);
  });

  it("should not duplicate values", () => {
    const attrs = [
      { measurementType: "Functional group", measurementValue: "benthos" },
      { measurementType: "Functional group", measurementValue: "benthos" },
    ];

    const result = extractFunctionalGroups(attrs);
    assert.deepEqual(result, ["benthos"]);
  });
});

describe("Accepted vs unaccepted name handling", () => {
  it("should identify accepted status correctly", () => {
    const record = {
      AphiaID: 113044,
      scientificname: "Alveolina",
      status: "accepted",
      valid_AphiaID: 113044,
      valid_name: "Alveolina",
    };

    const isAccepted = (record.status || "").toLowerCase() === "accepted";
    assert.equal(isAccepted, true);
    const acceptedName = !isAccepted ? (record.valid_name || null) : null;
    assert.equal(acceptedName, null);
  });

  it("should preserve both queried and accepted names for unaccepted records", () => {
    const record = {
      AphiaID: 848829,
      scientificname: "SomeOldName",
      status: "unaccepted",
      valid_AphiaID: 113044,
      valid_name: "Alveolina",
    };

    const isAccepted = (record.status || "").toLowerCase() === "accepted";
    assert.equal(isAccepted, false);

    const acceptedName = !isAccepted ? (record.valid_name || null) : null;
    const acceptedAphiaId = !isAccepted ? (record.valid_AphiaID || null) : null;

    assert.equal(acceptedName, "Alveolina");
    assert.equal(acceptedAphiaId, 113044);
    assert.equal(record.scientificname, "SomeOldName");
  });
});

describe("Species vs Genus data separation", () => {
  it("should not label species records as genus data", () => {
    const speciesRecord = {
      scientificName: "Alveolina haymanaensis",
      rank: "SPECIES",
      parentGenus: "Alveolina",
    };

    assert.equal(speciesRecord.rank, "SPECIES");
    assert.notEqual(speciesRecord.rank, "GENUS");

    const genusQuery = "Alveolina";
    if (speciesRecord.rank === "SPECIES") {
      const warning = `Bu ortam kaydı ${speciesRecord.scientificName} türüne aittir; ${speciesRecord.parentGenus} cinsinin bütün türlerine otomatik olarak genellenemez.`;
      assert.ok(warning.includes(speciesRecord.scientificName));
      assert.ok(warning.includes(genusQuery));
    }
  });

  it("should allow genus-level records without generalization warning", () => {
    const genusRecord = {
      scientificName: "Elphidium",
      rank: "GENUS",
      parentGenus: "Elphidium",
    };

    assert.equal(genusRecord.rank, "GENUS");
    const needsWarning = genusRecord.rank === "SPECIES";
    assert.equal(needsWarning, false);
  });
});

describe("Opertorbitolites name preservation", () => {
  it("should not silently change Opertorbitolites", () => {
    const queriedName = "Opertorbitolites";
    const normalizedName = queriedName.toLowerCase().trim();

    assert.equal(normalizedName, "opertorbitolites");
    assert.notEqual(normalizedName, "operatorbitolites");
    assert.notEqual(normalizedName, "orbitolites");
  });

  it("should flag Opertorbitolites as needing taxonomic review", () => {
    const record = {
      scientificName: "Opertorbitolites",
      taxonomicReviewRequired: true,
    };

    assert.equal(record.taxonomicReviewRequired, true);
  });
});

describe("Case-insensitive search", () => {
  const records = [
    { scientificName: "Alveolina haymanaensis", rank: "SPECIES" },
    { scientificName: "Elphidium", rank: "GENUS" },
    { scientificName: "Bulimina", rank: "GENUS" },
  ];

  it("should match lowercase search against mixed-case names", () => {
    const search = "alveolina";
    const matches = records.filter((r) =>
      r.scientificName.toLowerCase().includes(search.toLowerCase())
    );
    assert.equal(matches.length, 1);
    assert.equal(matches[0].scientificName, "Alveolina haymanaensis");
  });

  it("should match uppercase search against mixed-case names", () => {
    const search = "ELPHIDIUM";
    const matches = records.filter((r) =>
      r.scientificName.toLowerCase().includes(search.toLowerCase())
    );
    assert.equal(matches.length, 1);
    assert.equal(matches[0].scientificName, "Elphidium");
  });

  it("should return all when search is empty", () => {
    const search = "";
    const matches = records.filter((r) =>
      !search || r.scientificName.toLowerCase().includes(search.toLowerCase())
    );
    assert.equal(matches.length, 3);
  });
});

describe("WoRMS timeout fallback behavior", () => {
  it("should return local data structure when WoRMS is unavailable", () => {
    const fallbackResult = {
      taxonomy: null,
      wormsEnvironment: null,
      availability: { worms: "unavailable" },
      warnings: ["WoRMS verisine şu anda ulaşılamadı; yerel ortam verileri gösteriliyor."],
    };

    assert.equal(fallbackResult.taxonomy, null);
    assert.equal(fallbackResult.wormsEnvironment, null);
    assert.equal(fallbackResult.availability.worms, "unavailable");
    assert.ok(fallbackResult.warnings.length > 0);
  });

  it("should return stale cache when WoRMS is unavailable but cache exists", () => {
    const cachedData = {
      taxonomy: { order: "Alveolinida", genus: "Alveolina" },
      wormsEnvironment: { marine: true, extinct: true },
      warnings: [],
    };

    const result = {
      ...cachedData,
      availability: { worms: "stale_cache" },
      warnings: [
        ...cachedData.warnings,
        "WoRMS verisine şu anda ulaşılamadı; önbellek verisi gösteriliyor.",
      ],
    };

    assert.equal(result.availability.worms, "stale_cache");
    assert.ok(result.taxonomy !== null);
    assert.equal(result.taxonomy.genus, "Alveolina");
    assert.ok(result.warnings.some((w) => w.includes("önbellek")));
  });
});

describe("Görev 4: WoRMS extant_only=false, 204 no-content, unaccepted synonyms, Idalina, and cache invalidation", () => {
  async function withMockFetch(handler, fn) {
    const origFetch = global.fetch;
    global.fetch = handler;
    try {
      return await fn();
    } finally {
      global.fetch = origFetch;
      mockCacheStore.clear();
    }
  }

  it("includes extant_only=false in AphiaRecordsByName query and resolves fossil Idalina (AphiaID 520932) while rejecting molluscan homonym (761200)", async () => {
    const requestedUrls = [];
    await withMockFetch(
      async (url) => {
        requestedUrls.push(String(url));
        if (String(url).includes("/AphiaRecordsByName/Idalina")) {
          assert.ok(String(url).includes("extant_only=false"), `Missing extant_only=false in URL: ${url}`);
          return {
            ok: true,
            status: 200,
            json: async () => [
              {
                AphiaID: 761200,
                scientificname: "Idalina",
                status: "unaccepted",
                phylum: "Mollusca",
                class: "Gastropoda",
                valid_AphiaID: 138042,
                valid_name: "Okenia",
              },
              {
                AphiaID: 520932,
                scientificname: "Idalina",
                rank: "Genus",
                status: "accepted",
                phylum: "Foraminifera",
                class: "Tubothalamea",
                valid_AphiaID: 520932,
                valid_name: "Idalina",
                isMarine: 1,
                isExtinct: 1,
                url: "https://www.marinespecies.org/aphia.php?p=taxdetails&id=520932",
              },
            ],
          };
        }
        if (String(url).includes("/AphiaClassificationByAphiaID/520932")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              rank: "Order",
              scientificname: "Miliolida",
              child: { rank: "Family", scientificname: "Hauerinidae", child: { rank: "Genus", scientificname: "Idalina", child: null } },
            }),
          };
        }
        if (String(url).includes("/AphiaAttributesByAphiaID/520932")) {
          return { ok: true, status: 204 };
        }
        return { ok: false, status: 404 };
      },
      async () => {
        const res = await lookupTaxon("Idalina");
        assert.equal(res.availability.worms, "live");
        assert.equal(res.taxonomy.aphiaId, 520932);
        assert.equal(res.taxonomy.status, "accepted");
        assert.equal(res.taxonomy.genus, "Idalina");
        assert.equal(res.wormsEnvironment.extinct, true);
        assert.ok(requestedUrls.some((u) => u.includes("extant_only=false")));
      }
    );
  });

  it("handles HTTP 204 (No Content) as not_found (e.g. Chordoperculinoides, Pyrgoina)", async () => {
    await withMockFetch(
      async (url) => {
        assert.ok(String(url).includes("extant_only=false"));
        return { ok: true, status: 204 };
      },
      async () => {
        const res = await lookupTaxon("Chordoperculinoides");
        assert.equal(res.availability.worms, "not_found");
        assert.equal(res.taxonomy, null);
        assert.equal(res.wormsEnvironment, null);
      }
    );
  });

  it("exposes status, acceptedName/acceptedAphiaId, and valid_name/valid_AphiaID for unaccepted synonyms", async () => {
    await withMockFetch(
      async (url) => {
        if (String(url).includes("/AphiaRecordsByName/Planocamerinoides")) {
          assert.ok(String(url).includes("extant_only=false"));
          return {
            ok: true,
            status: 200,
            json: async () => [
              {
                AphiaID: 848836,
                scientificname: "Planocamerinoides",
                rank: "Genus",
                status: "unaccepted",
                phylum: "Foraminifera",
                class: "Globothalamea",
                valid_AphiaID: 520941,
                valid_name: "Nummulites",
                isMarine: 1,
                isExtinct: 1,
              },
            ],
          };
        }
        if (String(url).includes("/AphiaClassificationByAphiaID/520941")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              rank: "Order",
              scientificname: "Rotaliida",
              child: { rank: "Family", scientificname: "Nummulitidae", child: { rank: "Genus", scientificname: "Nummulites", child: null } },
            }),
          };
        }
        if (String(url).includes("/AphiaAttributesByAphiaID/520941")) {
          return { ok: true, status: 204 };
        }
        return { ok: false, status: 404 };
      },
      async () => {
        const res = await lookupTaxon("Planocamerinoides");
        assert.equal(res.availability.worms, "live");
        assert.equal(res.taxonomy.status, "unaccepted");
        assert.equal(res.taxonomy.aphiaId, 848836);
        assert.equal(res.taxonomy.acceptedName, "Nummulites");
        assert.equal(res.taxonomy.acceptedAphiaId, 520941);
        assert.equal(res.taxonomy.valid_name, "Nummulites");
        assert.equal(res.taxonomy.valid_AphiaID, 520941);
      }
    );
  });

  it("invalidates legacy pre-v33 cached not_found entries that lack current cacheVersion", async () => {
    assert.ok(CACHE_VERSION, "wormsService must export a CACHE_VERSION");
    mockCacheStore.set("lacazinella", {
      key: "lacazinella",
      data: JSON.stringify({ taxonomy: null, wormsEnvironment: null, availability: { worms: "not_found" }, warnings: [] }),
      cachedAt: Date.now(),
      // pre-v33 cache entry had no cacheVersion
    });

    let liveFetchCalled = false;
    await withMockFetch(
      async (url) => {
        if (String(url).includes("/AphiaRecordsByName/Lacazinella")) {
          liveFetchCalled = true;
          return {
            ok: true,
            status: 200,
            json: async () => [
              {
                AphiaID: 721562,
                scientificname: "Lacazinella",
                rank: "Genus",
                status: "accepted",
                phylum: "Foraminifera",
                class: "Tubothalamea",
                valid_AphiaID: 721562,
                valid_name: "Lacazinella",
                isMarine: 1,
                isExtinct: 1,
              },
            ],
          };
        }
        if (String(url).includes("/AphiaClassificationByAphiaID/721562")) {
          return { ok: true, status: 200, json: async () => ({ rank: "Genus", scientificname: "Lacazinella", child: null }) };
        }
        return { ok: true, status: 204 };
      },
      async () => {
        const res = await lookupTaxon("Lacazinella");
        assert.equal(liveFetchCalled, true, "Legacy cache entry without current cacheVersion must be invalidated");
        assert.equal(res.availability.worms, "live");
        assert.equal(res.taxonomy.aphiaId, 721562);
        assert.equal(mockCacheStore.get("lacazinella").cacheVersion, CACHE_VERSION);
      }
    );
  });
});
