// Derives Quantum Metric provisioning and runtime artifacts from a CardinalCollege plus a property contract.
// No Quantum Metric SDK and no network. Property names come from the contract.
// Identity keys (canon, canon_element, canon_instance) are added by this plugin from the
// notation and the college version. They are not vendor names and they are not contract properties.
//
// Event ids are not invented here. The provisioning list is the input to the Quantum Metric
// registration step (Settings → Events). The runtime map holds a placeholder until the
// registered integer id is recorded back into the mapping via applyEventIds.
//
// Evidence: the shape below is this plugin's rule. Whether Quantum Metric accepts the
// resulting events was not run against Quantum Metric. See plugin.json.

export const IDENTITY_KEYS = ["canon", "canon_element", "canon_instance"];

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE = /\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/;

function isInt(value) {
  return typeof value === "number" && Number.isInteger(value) && Number.isFinite(value);
}

function isIsoDate(value) {
  if (typeof value !== "string" || !value) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && /^\d{4}-\d{2}-\d{2}/.test(value);
}

export function coerce(type, value) {
  switch (type) {
    case "string":
      return typeof value === "string" ? { ok: true, value } : { ok: false, reason: "expected string" };
    case "number":
      return typeof value === "number" && Number.isFinite(value)
        ? { ok: true, value }
        : { ok: false, reason: "expected a JSON number, not a numeric string" };
    case "integer":
      return isInt(value) ? { ok: true, value } : { ok: false, reason: "expected an integer JSON number" };
    case "boolean":
      return typeof value === "boolean" ? { ok: true, value } : { ok: false, reason: "expected boolean" };
    case "date":
      return isIsoDate(value) ? { ok: true, value } : { ok: false, reason: "expected an ISO-8601 date string" };
    case "string-list":
      return Array.isArray(value) && value.every((item) => typeof item === "string")
        ? { ok: true, value }
        : { ok: false, reason: "expected an array of strings" };
    case "number-list":
      return Array.isArray(value) && value.every((item) => typeof item === "number" && Number.isFinite(item))
        ? { ok: true, value }
        : { ok: false, reason: "expected an array of JSON numbers" };
    case "integer-list":
      return Array.isArray(value) && value.every((item) => isInt(item))
        ? { ok: true, value }
        : { ok: false, reason: "expected an array of integer JSON numbers" };
    case "boolean-list":
      return Array.isArray(value) && value.every((item) => typeof item === "boolean")
        ? { ok: true, value }
        : { ok: false, reason: "expected an array of booleans" };
    case "date-list":
      return Array.isArray(value) && value.every((item) => isIsoDate(item))
        ? { ok: true, value }
        : { ok: false, reason: "expected an array of ISO-8601 date strings" };
    default:
      return { ok: false, reason: `unknown canonical type ${type}` };
  }
}

export function personalData(value) {
  return typeof value === "string" && (EMAIL.test(value) || PHONE.test(value));
}

export function derive(college, contract) {
  const errors = [];
  const properties = [];
  const refusals = [];
  const provisioning = [];
  const runtimeMap = {};

  if (!college || !Array.isArray(college.cardinals)) {
    errors.push({ code: "college_shape", detail: "CardinalCollege has no cardinals array" });
    return { errors, properties, refusals, provisioning, runtimeMap, canon: null };
  }
  if (college.prefix !== contract.college) {
    errors.push({ code: "college_mismatch", detail: `contract college ${contract.college} != prefix ${college.prefix}` });
  }
  if (college.version !== contract.collegeVersion) {
    errors.push({
      code: "version_mismatch",
      detail: `contract collegeVersion ${contract.collegeVersion} != version ${college.version}`,
    });
  }

  const byNotation = new Map(college.cardinals.map((cardinal) => [cardinal.notation, cardinal]));
  const seen = new Set();

  for (const entry of contract.cardinals ?? []) {
    if (seen.has(entry.notation)) errors.push({ code: "duplicate_notation", notation: entry.notation });
    seen.add(entry.notation);
    const cardinal = byNotation.get(entry.notation);
    if (!cardinal) {
      errors.push({ code: "unknown_notation", notation: entry.notation });
      continue;
    }
    if (cardinal.deprecated) errors.push({ code: "deprecated_notation", notation: entry.notation });

    const names = new Set();
    const payloadShape = {};
    for (const prop of entry.properties ?? []) {
      if (names.has(prop.name)) errors.push({ code: "duplicate_property", notation: entry.notation, name: prop.name });
      names.add(prop.name);
      if (IDENTITY_KEYS.includes(prop.name)) {
        errors.push({ code: "reserved_name", notation: entry.notation, name: prop.name });
      }
      if (prop.privacy === "excluded") {
        refusals.push({ notation: entry.notation, name: prop.name, scope: prop.scope, reason: "privacy-excluded" });
        continue;
      }
      properties.push({ ...prop, notation: entry.notation });
      payloadShape[prop.name] = prop.type;
    }

    const eventName = `canon:${entry.notation}`;
    provisioning.push({
      notation: entry.notation,
      eventName,
      type: "conversion",
      description: `Canon-derived event for ${entry.notation}. Payload keys come from the property contract.`,
      payloadKeys: Object.keys(payloadShape),
    });

    runtimeMap[entry.notation] = {
      eventId: null,
      eventName,
      payloadShape,
      identityKeys: IDENTITY_KEYS,
    };
  }

  return {
    errors,
    properties,
    refusals,
    provisioning,
    runtimeMap,
    canon: college.prefix && college.version ? `${college.prefix}@${college.version}` : null,
  };
}

// Apply registered event ids from a mapping file. Mapping shape: { [notation]: integer } or { [notation]: { eventId: integer } }.
// Unknown notations are ignored. Non-integer ids are rejected.
export function applyEventIds(derived, mapping) {
  const errors = [];
  if (!mapping || typeof mapping !== "object") return { errors: [{ code: "mapping_shape" }], applied: 0 };
  let applied = 0;
  for (const [notation, value] of Object.entries(mapping)) {
    const id = typeof value === "number" ? value : value?.eventId;
    if (!isInt(id) || id <= 0) {
      errors.push({ code: "bad_event_id", notation, detail: "eventId must be a positive integer" });
      continue;
    }
    if (derived.runtimeMap[notation]) {
      derived.runtimeMap[notation].eventId = id;
      applied++;
    }
  }
  return { errors, applied };
}

export function eventPayload(derived, input) {
  const refusals = [];
  const attrs = { canon: input.canon ?? derived.canon };
  if (input.notation) attrs.canon_element = input.notation;
  if (input.instance) attrs.canon_instance = input.instance;

  const values = input.values ?? {};
  const mapEntry = derived.runtimeMap[input.notation];
  if (!mapEntry) {
    return { event: null, refusals: [{ name: input.notation, reason: "unknown_notation" }] };
  }

  for (const [name, raw] of Object.entries(values)) {
    const refused = derived.refusals.find((row) => row.name === name && row.notation === input.notation);
    if (refused) {
      refusals.push({ name, reason: "privacy-excluded", notation: input.notation });
      continue;
    }
    const prop = derived.properties.find((row) => row.name === name && row.notation === input.notation);
    if (!prop) {
      refusals.push({ name, reason: "not-in-contract", notation: input.notation });
      continue;
    }
    if (prop.privacy === "masked") {
      attrs[name] = "[masked]";
      continue;
    }
    const coerced = coerce(prop.type, raw);
    if (!coerced.ok) refusals.push({ name, reason: coerced.reason, notation: input.notation });
    else attrs[name] = coerced.value;
  }

  return {
    event: {
      id: mapEntry.eventId,
      flags: 0,
      value: input.notation,
      attrs,
    },
    refusals,
  };
}

// Generated web client helper. Embeds the runtime map. Calls QuantumMetricAPI.sendEvent when an id is registered.
export function clientHelper(derived) {
  const map = {};
  for (const [notation, entry] of Object.entries(derived.runtimeMap)) {
    map[notation] = { eventId: entry.eventId, eventName: entry.eventName };
  }
  return `// Generated by the Canon Quantum Metric plugin. Do not edit by hand.
// Property names come from the property contract. Event ids come from Quantum Metric registration.
(function () {
  var MAP = ${JSON.stringify(map)};
  window.canonQuantumMetric = {
    send: function (notation, values, instance) {
      var entry = MAP[notation];
      if (!entry || !entry.eventId) return false;
      var attrs = { canon: "${derived.canon}", canon_element: notation };
      if (instance) attrs.canon_instance = instance;
      for (var k in values) if (Object.prototype.hasOwnProperty.call(values, k)) attrs[k] = values[k];
      if (window.QuantumMetricAPI && QuantumMetricAPI.sendEvent) {
        QuantumMetricAPI.sendEvent(entry.eventId, 0, notation, attrs);
        return true;
      }
      return false;
    }
  };
})();
`;
}

// Optional data-layer writer. Publishes into a caller-supplied root (e.g. window.digitalData.canon).
// Does not invent a data layer. The customer must already publish one.
export function dataLayerWriter(derived, rootName = "digitalData") {
  return `// Generated data-layer writer. Writes cardinal dimensions into window.${rootName}.canon.
// Quantum Metric must already be configured to read this path. This does not replace event-id registration.
(function () {
  window.${rootName} = window.${rootName} || {};
  window.${rootName}.canon = window.${rootName}.canon || {};
  window.canonQuantumMetricDataLayer = {
    set: function (notation, values, instance) {
      var node = { canon: "${derived.canon}", canon_element: notation };
      if (instance) node.canon_instance = instance;
      for (var k in values) if (Object.prototype.hasOwnProperty.call(values, k)) node[k] = values[k];
      window.${rootName}.canon[notation] = node;
    }
  };
})();
`;
}

// Mobile emission sketches. These are design-class. Quantum Metric native SDKs use the same event-id model.
// iOS: QMNative.sendEvent(id, flags, value). Android: equivalent sendEvent. Confirm exact signatures before relying.
export function mobileHelper(derived, platform) {
  const lines = [`// Canon Quantum Metric mobile helper (${platform}). Design-class. Confirm SDK signatures before use.`];
  for (const [notation, entry] of Object.entries(derived.runtimeMap)) {
    if (platform === "ios") {
      lines.push(`// QMNative.sendEvent(${entry.eventId ?? "EVENT_ID"}, 0, "${notation}")`);
    } else if (platform === "android") {
      lines.push(`// QuantumMetric.sendEvent(${entry.eventId ?? "EVENT_ID"}, 0, "${notation}")`);
    }
  }
  return lines.join("\n") + "\n";
}

export function auditPayload(derived, payload) {
  const findings = [];
  if (!payload || typeof payload !== "object" || !payload.attrs || typeof payload.attrs !== "object") {
    findings.push({ code: "payload_shape", detail: "payload needs attrs" });
    return findings;
  }
  const attrs = payload.attrs;
  const notation = typeof attrs.canon_element === "string" ? attrs.canon_element : null;
  const excluded = new Map(derived.refusals.map((row) => [`${row.notation}:${row.name}`, row]));
  const allowed = new Map();
  for (const prop of derived.properties) {
    if (notation && prop.notation !== notation) continue;
    allowed.set(prop.name, prop);
  }
  for (const [key, value] of Object.entries(attrs)) {
    if (IDENTITY_KEYS.includes(key)) continue;
    const excludedKey = notation ? `${notation}:${key}` : null;
    if (excludedKey && excluded.has(excludedKey)) {
      findings.push({ code: "excluded_emitted", name: key, notation });
      continue;
    }
    const prop = allowed.get(key);
    if (!prop) {
      findings.push({ code: "unknown_property", name: key, notation });
      continue;
    }
    if (prop.privacy === "masked") {
      if (value !== "[masked]") findings.push({ code: "mask_leaked", name: key, detail: "masked properties travel as [masked]" });
      continue;
    }
    const coerced = coerce(prop.type, value);
    if (!coerced.ok) findings.push({ code: "type_coercion", name: key, detail: coerced.reason });
    else if (personalData(value)) findings.push({ code: "privacy_leak", name: key });
  }
  return findings;
}

// Live layer description. Weaker than static. Says what it cannot see.
export function liveLayerLimits() {
  return {
    canSee: ["registered event names in the Quantum Metric UI (manual)", "whether a sendEvent call appears in a session (manual)"],
    cannotSee: [
      "whether an event id was registered programmatically",
      "payload shape correctness against the property contract",
      "excluded property refusal",
      "mobile SDK signature correctness",
    ],
    note: "A live layer, if added, must be weaker than the static check and must declare these limits.",
  };
}
