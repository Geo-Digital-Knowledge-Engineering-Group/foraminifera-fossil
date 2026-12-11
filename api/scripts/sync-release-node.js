/**
 * sync-release-node.js
 *
 * Verifies core v33 graph counts and updates the (:Release) node's dataSha256
 * using LF-normalized releaseInfo.js so Windows imports match Linux servers.
 * Requires NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD in the operator's shell.
 */
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const { getSession, closeDriver } = require("../src/db/neo4j");
const { getApiReleaseInfo } = require("../src/services/releaseInfo");

async function main() {
  const info = getApiReleaseInfo();
  const session = getSession();
  try {
    const check = await session.run(`
      MATCH (g:Genus) WITH count(g) AS genera
      MATCH (q:Question) WITH genera, count(q) AS questions
      MATCH (r:RuleItem) WITH genera, questions, count(r) AS rules
      RETURN genera, questions, rules
    `);
    const row = check.records[0];
    const counts = {
      genera: row.get("genera").toNumber(),
      questions: row.get("questions").toNumber(),
      rules: row.get("rules").toNumber(),
    };
    if (counts.genera !== 75 || counts.questions !== 78 || counts.rules !== 708) {
      throw new Error(`Unexpected graph counts (run full import instead): ${JSON.stringify(counts)}`);
    }

    const importedAt = new Date().toISOString();
    await session.run(
      `MERGE (rel:Release {tag: $tag})
       SET rel.gitCommit = $gitCommit,
           rel.dataSha256 = $dataSha256,
           rel.importedAt = $importedAt`,
      {
        tag: info.tag,
        gitCommit: info.gitCommit,
        dataSha256: info.dataSha256,
        importedAt,
      }
    );
    console.log(
      JSON.stringify(
        {
          updated: true,
          tag: info.tag,
          gitCommit: info.gitCommit,
          dataSha256: info.dataSha256,
          importedAt,
          verifiedCounts: counts,
        },
        null,
        2
      )
    );
  } finally {
    await session.close();
    await closeDriver();
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
