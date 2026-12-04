#!/usr/bin/env node
// Quantum Metric plugin static check. No network, no Quantum Metric account.
//
//   node spec/plugins/quantummetric/check.mjs --college <cardinalcollege.json> --contract <property-contract.json> [--fixture <payload.json>] [--mapping <ids.json>] [--live]
//
// Exit 0: ran, the contract derives, and (when a fixture is given) the payload matches it.
// Exit 1: ran, and found drift.
// Exit 2: did not run. 2 is never a pass.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import { auditPayload, derive, eventPayload, applyEventIds, liveLayerLimits } from "./derive.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}
function has(name) {
  return process.argv.includes(`--${name}`);
}
function notRun(msg) {
  process.stderr.write(`quantummetric check did not run: ${msg}\n`);
  process.exit(2);
}

const collegePath = arg("college");
const contractPath = arg("contract");
const fixturePath = arg("fixture");
const mappingPath = arg("mapping");
const live = has("live");
if (!collegePath || !contractPath) notRun("usage: --college <cardinalcollege.json> --contract <property-contract.json> [--fixture <payload.json>] [--mapping <ids.json>] [--live]");

function load(path, label) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    notRun(`cannot read ${label} ${path}: ${err.message}`);
  }
}

const college = load(collegePath, "college");
const contract = load(contractPath, "contract");
if (!college || typeof college !== "object" || Array.isArray(college)) notRun(`${collegePath} is not a CardinalCollege object`);
if (Object.hasOwn(college, "concepts") || Object.hasOwn(college, "canon")) {
  notRun(`${collegePath} uses a pre-0.3 key (concepts or top-level canon); a CardinalCollege uses cardinals and version`);
}
if (!Array.isArray(college.cardinals) || typeof college.version !== "string" || !college.version) {
  notRun(`${collegePath} has no cardinals array or no version`);
}

const schema = JSON.parse(readFileSync(join(root, "spec/property-contract.schema.json"), "utf8"));
const validate = new Ajv2020({ allErrors: true, strict: false }).compile(schema);
const findings = [];
if (!validate(contract)) {
  for (const err of validate.errors) findings.push({ code: "schema", detail: `${err.instancePath || "/"} ${err.message}` });
}

let derived = null;
if (findings.length === 0) {
  derived = derive(college, contract);
  for (const err of derived.errors) findings.push(err);
}

if (findings.length === 0 && mappingPath) {
  const mapping = load(mappingPath, "mapping");
  const result = applyEventIds(derived, mapping);
  for (const err of result.errors) findings.push(err);
}

if (findings.length === 0 && fixturePath) {
  const fixture = load(fixturePath, "fixture");
  const payload = fixture.payload ?? fixture;
  for (const finding of auditPayload(derived, payload)) findings.push(finding);
}

if (findings.length === 0 && !fixturePath) {
  for (const row of derived.refusals) {
    const built = eventPayload(derived, {
      notation: row.notation,
      values: { [row.name]: "refused-value" },
    });
    if (!built.refusals.some((item) => item.name === row.name && item.reason === "privacy-excluded")) {
      findings.push({ code: "refusal_missing", name: row.name, notation: row.notation });
    }
    if (built.event && row.name in (built.event.attrs ?? {})) {
      findings.push({ code: "excluded_emitted", name: row.name, notation: row.notation });
    }
  }
}

const report = {
  plugin: "quantummetric",
  layer: live ? "live" : "static",
  college: `${college.prefix}@${college.version}`,
  pass: findings.length === 0,
  refusals: derived ? derived.refusals : [],
  provisioningCount: derived ? derived.provisioning.length : 0,
  findings,
};
if (live) report.liveLimits = liveLayerLimits();
process.stdout.write(JSON.stringify(report, null, 2) + "\n");
process.exit(findings.length ? 1 : 0);
