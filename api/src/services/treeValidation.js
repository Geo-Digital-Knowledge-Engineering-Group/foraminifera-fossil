/**
 * treeValidation.js
 *
 * Integrity validation for decision tree master JSON files before graph import.
 * Ensures every answer carries a unique answer_key within its question and that
 * duplicate (question, value) pairs are permitted only when their answer_key
 * values are distinct.
 */

function validateDecisionTrees(trees) {
  if (!Array.isArray(trees) || trees.length === 0) {
    throw new Error("Decision trees array must be non-empty.");
  }

  const seenQuestionIds = new Set();

  for (const tree of trees) {
    if (!tree || !Array.isArray(tree.nodes)) {
      throw new Error(`Invalid decision tree structure for module ${tree?.module || "unknown"}.`);
    }

    for (const node of tree.nodes) {
      if (!node || typeof node.id !== "string" || !node.id.trim()) {
        throw new Error(`Decision tree node missing valid id in module ${tree.module}.`);
      }
      if (seenQuestionIds.has(node.id)) {
        throw new Error(`Duplicate question id detected across decision trees: ${node.id}`);
      }
      seenQuestionIds.add(node.id);

      if (!Array.isArray(node.answers) || node.answers.length === 0) {
        throw new Error(`Question ${node.id} must define at least one answer.`);
      }

      const seenKeys = new Set();
      const keysByValue = new Map();

      for (const answer of node.answers) {
        const val = answer?.value;
        const rawKey = answer?.answer_key;

        if (typeof rawKey !== "string" || !rawKey.trim()) {
          throw new Error(
            `Question ${node.id} answer (value=${String(val)}) is missing a valid answer_key.`
          );
        }
        const key = rawKey.trim();

        if (seenKeys.has(key)) {
          throw new Error(
            `Question ${node.id} has duplicate answer_key '${key}' (value=${String(val)}).`
          );
        }
        seenKeys.add(key);

        if (!keysByValue.has(val)) {
          keysByValue.set(val, new Set([key]));
        } else {
          const existingKeys = keysByValue.get(val);
          if (existingKeys.has(key)) {
            throw new Error(
              `Question ${node.id} has duplicate (question, value='${val}') without distinct answer_key.`
            );
          }
          existingKeys.add(key);
        }
      }
    }
  }

  return true;
}

module.exports = {
  validateDecisionTrees,
};
