const neo4j = require("neo4j-driver");
require("dotenv").config();

let _driver = null;
let _configKey = null;

function getDriver() {
  const uri = process.env.NEO4J_URI;
  const user = process.env.NEO4J_USERNAME || process.env.NEO4J_USER;
  const pass = process.env.NEO4J_PASSWORD;

  if (!uri) {
    throw new Error("NEO4J_URI environment variable is not configured.");
  }

  const key = `${uri}|${user || ""}|${pass || ""}`;
  if (!_driver || _configKey !== key) {
    if (_driver) {
      _driver.close().catch(() => {});
    }
    _driver = neo4j.driver(uri, neo4j.auth.basic(user || "", pass || ""));
    _configKey = key;
  }
  return _driver;
}

function getSession(options) {
  const db = process.env.NEO4J_DATABASE;
  const opts = options || (db ? { database: db } : undefined);
  return getDriver().session(opts);
}

async function closeDriver() {
  if (_driver) {
    const d = _driver;
    _driver = null;
    _configKey = null;
    await d.close();
  }
}

module.exports = {
  get driver() {
    return getDriver();
  },
  getDriver,
  getSession,
  closeDriver,
};
