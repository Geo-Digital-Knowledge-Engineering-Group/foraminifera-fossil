const { getSession } = require("../db/neo4j");
const { getApiReleaseInfo } = require("../services/releaseInfo");

async function getHealth(req, res) {
  const apiInfo = getApiReleaseInfo();

  // Allow unit tests or offline health checks when NEO4J_URI is not configured.
  if (!process.env.NEO4J_URI) {
    return res.status(200).json({
      status: "ok",
      message: "Foraminifera Fossil API is running.",
      release: {
        tag: apiInfo.tag,
        gitCommit: apiInfo.gitCommit,
        dataSha256: apiInfo.dataSha256,
        importedAt: null,
      },
      api: {
        tag: apiInfo.tag,
        gitCommit: apiInfo.gitCommit,
        dataSha256: apiInfo.dataSha256,
      },
      graph: null,
    });
  }

  let session;
  try {
    session = getSession();
    const result = await session.run(
      `MATCH (rel:Release)
       RETURN rel.tag AS tag,
              rel.gitCommit AS gitCommit,
              rel.dataSha256 AS dataSha256,
              rel.importedAt AS importedAt
       ORDER BY rel.importedAt DESC
       LIMIT 1`
    );

    if (result.records.length === 0) {
      return res.status(200).json({
        status: "version_mismatch",
        message: "Graph Release node is missing; re-import master ontology data.",
        mismatchReasons: ["missing_release_node"],
        release: null,
        api: {
          tag: apiInfo.tag,
          gitCommit: apiInfo.gitCommit,
          dataSha256: apiInfo.dataSha256,
        },
        graph: null,
      });
    }

    const rec = result.records[0];
    const graphInfo = {
      tag: rec.get("tag") || null,
      gitCommit: rec.get("gitCommit") || null,
      dataSha256: rec.get("dataSha256") || null,
      importedAt: rec.get("importedAt") || null,
    };

    const mismatchReasons = [];
    if (graphInfo.tag !== apiInfo.tag) {
      mismatchReasons.push(`tag mismatch: api=${apiInfo.tag}, graph=${graphInfo.tag}`);
    }
    if (graphInfo.dataSha256 !== apiInfo.dataSha256) {
      mismatchReasons.push("dataSha256 mismatch between running API master JSON files and Neo4j graph");
    }

    if (mismatchReasons.length > 0) {
      return res.status(200).json({
        status: "version_mismatch",
        message: "API and Neo4j graph release versions do not match.",
        mismatchReasons,
        release: graphInfo,
        api: {
          tag: apiInfo.tag,
          gitCommit: apiInfo.gitCommit,
          dataSha256: apiInfo.dataSha256,
        },
        graph: graphInfo,
      });
    }

    return res.status(200).json({
      status: "ok",
      message: "Foraminifera Fossil API is running.",
      release: graphInfo,
      api: {
        tag: apiInfo.tag,
        gitCommit: apiInfo.gitCommit,
        dataSha256: apiInfo.dataSha256,
      },
      graph: graphInfo,
    });
  } catch (error) {
    console.error("Health check graph query failed:", error.message);
    return res.status(200).json({
      status: "graph_unavailable",
      message: "Foraminifera Fossil API is running, but Neo4j graph health could not be verified.",
      release: null,
      api: {
        tag: apiInfo.tag,
        gitCommit: apiInfo.gitCommit,
        dataSha256: apiInfo.dataSha256,
      },
      graph: null,
    });
  } finally {
    if (session) {
      await session.close().catch(() => {});
    }
  }
}

module.exports = {
  getHealth,
};
