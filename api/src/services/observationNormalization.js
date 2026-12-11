// Shared observation normalization & strict /score validation backed by characters.json.
const { characters } = require("../../data/characters.json");

const VALID_MODULES = new Set(["AGGLUTINATED", "PORCELANEOUS", "HYALINE"]);
const VALID_STATES = new Set(["PRESENT", "ABSENT", "NOT_OBSERVABLE", "UNCERTAIN"]);
const NEUTRAL_STATES = new Set(["NOT_OBSERVABLE", "UNCERTAIN"]);
const NEUTRAL_VALUE_TOKENS = new Set(["NOT_OBSERVABLE", "UNCERTAIN", "UNKNOWN"]);
const ABSENCE_CONTROLLED_VALUES = new Set(["ABSENT", "NONE"]);
const CHAR_BY_ID = new Map(characters.map((c) => [c.id, c]));

/**
 * Soft normalizer used by VLM draft extraction and archived-receipt replay.
 * Never throws; invalid or missing draft fields fall back to neutral states
 * without promoting UNCERTAIN or NOT_OBSERVABLE into positive evidence.
 */
function normalizeObservations(raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  return Object.fromEntries(
    characters.map((c) => {
      const item = source[c.id] || {};
      let value = item.value === "" ? null : (item.value ?? null);
      let state = VALID_STATES.has(item.state) ? item.state : "NOT_OBSERVABLE";

      if (value !== null && !c.values.includes(value)) {
        if (value === "UNCERTAIN") {
          value = null;
          state = "UNCERTAIN";
        } else if (value === "NOT_OBSERVABLE" || value === "UNKNOWN") {
          value = null;
          state = NEUTRAL_STATES.has(state) ? state : "NOT_OBSERVABLE";
        } else {
          value = null;
          if (!NEUTRAL_STATES.has(state)) state = "NOT_OBSERVABLE";
        }
      }

      if (!NEUTRAL_STATES.has(state)) {
        if (value === "UNCERTAIN") {
          state = "UNCERTAIN";
        } else if (value === null || value === "NOT_OBSERVABLE" || value === "UNKNOWN") {
          state = "NOT_OBSERVABLE";
        } else if (state === "ABSENT" && !ABSENCE_CONTROLLED_VALUES.has(value)) {
          state = "UNCERTAIN";
        }
      }

      return [c.id, { value, state, reason: typeof item.reason === "string" ? item.reason : "" }];
    })
  );
}

/**
 * Strict validator and normalizer for POST /api/diagnose/score.
 * Uses characters.json as the single source of truth.
 *
 * Neutral encodings:
 *   - value in {UNCERTAIN, NOT_OBSERVABLE, UNKNOWN} (with state omitted or PRESENT)
 *     is converted to value: null with the corresponding neutral state; UNCERTAIN
 *     stays UNCERTAIN and is never collapsed into NOT_OBSERVABLE.
 *
 * Section VI-A ABSENT semantics:
 *   - Observation state ABSENT marks an evaluable character whose recorded state
 *     encodes morphological absence (controlled value ABSENT or NONE). Pairing
 *     state: ABSENT with any non-absence value (e.g. value: PRESENT) is rejected
 *     as contradictory (HTTP 400).
 */
function validateAndNormalizeScoreInput(payload = {}) {
  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, field: "body", error: "Request body must be a JSON object." };
  }

  const { observations: rawObs, module: rawModule } = payload;

  let moduleName = null;
  if (rawModule !== undefined && rawModule !== null) {
    if (typeof rawModule !== "string" || !VALID_MODULES.has(rawModule)) {
      return {
        ok: false,
        field: "module",
        error: `Unknown module '${String(rawModule)}'. Allowed modules: AGGLUTINATED, PORCELANEOUS, HYALINE.`,
      };
    }
    moduleName = rawModule;
  }

  if (rawObs === undefined) {
    return { ok: true, module: moduleName, observations: {} };
  }

  if (rawObs === null || typeof rawObs !== "object" || Array.isArray(rawObs)) {
    return {
      ok: false,
      field: "observations",
      error: "observations must be a JSON object keyed by character ID (CHR_01–CHR_21).",
    };
  }

  const normalized = {};

  for (const [chrId, item] of Object.entries(rawObs)) {
    const charDef = CHAR_BY_ID.get(chrId);
    if (!charDef) {
      return {
        ok: false,
        field: chrId,
        error: `Unknown character ID '${chrId}'.`,
      };
    }

    if (item === null || typeof item !== "object" || Array.isArray(item)) {
      return {
        ok: false,
        field: chrId,
        error: `${chrId}: observation entry must be an object with value/state.`,
      };
    }

    const rawState = item.state;
    if (rawState !== undefined && rawState !== null) {
      if (typeof rawState !== "string" || !VALID_STATES.has(rawState)) {
        return {
          ok: false,
          field: chrId,
          error: `${chrId}: invalid observation state '${String(rawState)}'. Allowed states: PRESENT, ABSENT, NOT_OBSERVABLE, UNCERTAIN.`,
        };
      }
    }

    let rawValue = item.value;
    if (rawValue === "") rawValue = null;
    if (rawValue !== undefined && rawValue !== null && typeof rawValue !== "string") {
      return {
        ok: false,
        field: chrId,
        error: `${chrId}: value must be a string or null.`,
      };
    }
    const val = rawValue ?? null;
    const reason = typeof item.reason === "string" ? item.reason : "";

    // Value-encoded neutral states (UNCERTAIN, NOT_OBSERVABLE, UNKNOWN)
    if (val !== null && NEUTRAL_VALUE_TOKENS.has(val)) {
      if (rawState === "ABSENT") {
        return {
          ok: false,
          field: chrId,
          error: `${chrId}: contradictory state 'ABSENT' with neutral value '${val}'.`,
        };
      }
      let targetState;
      if (val === "UNCERTAIN") {
        targetState = rawState === "NOT_OBSERVABLE" ? "NOT_OBSERVABLE" : "UNCERTAIN";
      } else if (val === "NOT_OBSERVABLE") {
        targetState = rawState === "UNCERTAIN" ? "UNCERTAIN" : "NOT_OBSERVABLE";
      } else {
        // UNKNOWN (e.g. CHR_21)
        targetState = rawState === "UNCERTAIN" ? "UNCERTAIN" : "NOT_OBSERVABLE";
      }
      normalized[chrId] = { value: null, state: targetState, reason };
      continue;
    }

    // Controlled vocabulary check against characters.json
    if (val !== null && !charDef.values.includes(val)) {
      return {
        ok: false,
        field: chrId,
        error: `${chrId}: value '${val}' is not in the controlled vocabulary for ${chrId}.`,
      };
    }

    // State/value consistency checks
    if (rawState === "ABSENT") {
      if (val === null || !ABSENCE_CONTROLLED_VALUES.has(val)) {
        return {
          ok: false,
          field: chrId,
          error: `${chrId}: contradictory state 'ABSENT' with value '${String(val)}'. Per Section VI-A, state 'ABSENT' requires controlled absence value 'ABSENT' or 'NONE'.`,
        };
      }
      normalized[chrId] = { value: val, state: "ABSENT", reason };
      continue;
    }

    if (rawState === "PRESENT") {
      if (val === null) {
        return {
          ok: false,
          field: chrId,
          error: `${chrId}: state 'PRESENT' requires a non-null controlled value.`,
        };
      }
      normalized[chrId] = { value: val, state: "PRESENT", reason };
      continue;
    }

    if (rawState === "NOT_OBSERVABLE" || rawState === "UNCERTAIN") {
      normalized[chrId] = { value: val, state: rawState, reason };
      continue;
    }

    // rawState omitted/null
    if (val === null) {
      normalized[chrId] = { value: null, state: "NOT_OBSERVABLE", reason };
    } else {
      normalized[chrId] = { value: val, state: "PRESENT", reason };
    }
  }

  return { ok: true, module: moduleName, observations: normalized };
}

module.exports = {
  normalizeObservations,
  validateAndNormalizeScoreInput,
  VALID_MODULES,
  VALID_STATES,
};
