/**
 * releaseInfo.js
 *
 * Computes deterministic release identity for the running API and graph import:
 *   - tag: semantic release tag (default "v33", override via RELEASE_TAG)
 *   - gitCommit: running commit SHA from env (RENDER_GIT_COMMIT / GIT_COMMIT) or git HEAD
 *   - dataSha256: ordered SHA-256 digest over all api/data/*.json master files
 */

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const DEFAULT_DATA_DIR = path.resolve(__dirname, "../../data");
const REPO_ROOT = path.resolve(__dirname, "../../..");
const DEFAULT_RELEASE_TAG = "v33";

let _cachedGitCommit = null;

function getReleaseTag() {
  return (process.env.RELEASE_TAG || DEFAULT_RELEASE_TAG).trim();
}

function computeDataSha256(dataDir = DEFAULT_DATA_DIR) {
  const files = fs
    .readdirSync(dataDir)
    .filter((f) => f.endsWith(".json"))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  const hash = crypto.createHash("sha256");
  for (const file of files) {
    // Normalize CRLF -> LF so Windows and Linux checkouts produce the exact same SHA-256.
    const normalizedContent = fs
      .readFileSync(path.join(dataDir, file), "utf-8")
      .replace(/\r\n/g, "\n");
    hash.update(file);
    hash.update("\0");
    hash.update(normalizedContent, "utf-8");
    hash.update("\0");
  }

  return {
    dataSha256: hash.digest("hex"),
    files,
  };
}

function getApiGitCommit() {
  const fromEnv =
    process.env.RENDER_GIT_COMMIT ||
    process.env.GIT_COMMIT ||
    process.env.SOURCE_COMMIT ||
    process.env.COMMIT_SHA;
  if (fromEnv && fromEnv.trim()) {
    return fromEnv.trim();
  }
  if (_cachedGitCommit) return _cachedGitCommit;
  try {
    const out = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: REPO_ROOT,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (out) {
      _cachedGitCommit = out;
      return out;
    }
  } catch {
    // git binary or .git metadata not available in packaged container
  }
  return "unknown";
}

function getApiReleaseInfo(dataDir = DEFAULT_DATA_DIR) {
  const { dataSha256, files } = computeDataSha256(dataDir);
  return {
    tag: getReleaseTag(),
    gitCommit: getApiGitCommit(),
    dataSha256,
    dataFileCount: files.length,
  };
}

module.exports = {
  DEFAULT_RELEASE_TAG,
  getReleaseTag,
  computeDataSha256,
  getApiGitCommit,
  getApiReleaseInfo,
};
