// Quantum Metric plugin: derivation, event-id round-trip, client helper, fixtures, and live-layer limits.
// Every exit-code claim is shown both ways. No network. No Quantum Metric account.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { derive, eventPayload, applyEventIds, clientHelper, dataLayerWriter, mobileHelper, liveLayerLimits } from "../spec/plugins/quantummetric/derive.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const check = join(root, "spec/plugins/quantummetric/check.mjs");
const collegePath = join(root, "spec/cardinal-colleges/meridian.json");
const contractPath = join(root, "spec/property-contracts/meridian.json");
const fixtures = join(root, "spec/conformance/property-enrichment");
const college = JSON.parse(readFileSync(collegePath, "utf8"));
const contract = JSON.parse(readFileSync(contractPath, "utf8"));

function run(args) {
  const r = spawnSync(process.execPath, [check, ...args], { encoding: "utf8" });
  return { code: r.status, out: r.stdout, err: r.stderr, report: r.stdout ? JSON.parse(r.stdout) : null };
}

describe("quantummetric derive", () => {
  const derived = derive(college, contract);

  it("reads the meridian contract with no errors", () => {
    assert.deepEqual(derived.errors, []);
    assert.equal(derived.canon, "meridian@0.1.0");
  });

  it("produces a provisioning entry and a runtime map entry for each contract cardinal", () => {
    assert.equal(derived.provisioning.length, contract.cardinals.length);
    assert.equal(Object.keys(derived.runtimeMap).length, contract.cardinals.length);
    for (const entry of derived.provisioning) {
      assert.equal(derived.runtimeMap[entry.notation].eventId, null);
      assert.equal(derived.runtimeMap[entry.notation].eventName, `canon:${entry.notation}`);
    }
  });

  it("applies registered event ids and leaves others null", () => {
    const result = applyEventIds(derived, { "meridian.card.plan": 42 });
    assert.equal(result.errors.length, 0);
    assert.equal(result.applied, 1);
    assert.equal(derived.runtimeMap["meridian.card.plan"].eventId, 42);
    assert.equal(derived.runtimeMap["meridian.nav.primary"].eventId, null);
  });

  it("rejects a non-positive event id", () => {
    const result = applyEventIds(derived, { "meridian.card.plan": 0 });
    assert.ok(result.errors.some((err) => err.code === "bad_event_id"));
  });

  it("generates a client helper that embeds the map", () => {
    const src = clientHelper(derived);
    assert.match(src, /canonQuantumMetric/);
    assert.match(src, /QuantumMetricAPI\.sendEvent/);
    assert.match(src, /meridian\.card\.plan/);
  });

  it("generates a data-layer writer for an existing root", () => {
    const src = dataLayerWriter(derived, "digitalData");
    assert.match(src, /window\.digitalData/);
    assert.match(src, /canonQuantumMetricDataLayer/);
  });

  it("generates mobile sketches for ios and android", () => {
    const ios = mobileHelper(derived, "ios");
    const android = mobileHelper(derived, "android");
    assert.match(ios, /QMNative\.sendEvent/);
    assert.match(android, /QuantumMetric\.sendEvent/);
  });

  it("refuses the excluded property and does not copy its value", () => {
    assert.ok(derived.refusals.some((row) => row.name === "workEmail" && row.reason === "privacy-excluded"));
    const built = eventPayload(derived, {
      notation: "meridian.form.request-demo",
      values: { workEmail: "person@example.com" },
    });
    assert.equal(built.event.attrs.workEmail, undefined);
    assert.ok(built.refusals.some((row) => row.reason === "privacy-excluded"));
  });

  it("describes live-layer limits", () => {
    const limits = liveLayerLimits();
    assert.ok(limits.cannotSee.length > 0);
    assert.match(limits.note, /weaker/);
  });
});

describe("quantummetric check exit codes", () => {
  const base = ["--college", collegePath, "--contract", contractPath];

  it("passes the meridian contract (exit 0) and records the excluded refusal", () => {
    const r = run(base);
    assert.equal(r.code, 0, r.out + r.err);
    assert.equal(r.report.pass, true);
    assert.ok(r.report.refusals.some((row) => row.name === "workEmail"));
    assert.ok(r.report.provisioningCount > 0);
  });

  const bad = {
    "qm-bad-excluded.json": "excluded_emitted",
    "qm-bad-hand-authored.json": "unknown_property",
    "qm-bad-type.json": "type_coercion",
  };
  for (const [name, code] of Object.entries(bad)) {
    it(`fails ${name} with ${code} (exit 1)`, () => {
      const r = run([...base, "--fixture", join(fixtures, name)]);
      assert.equal(r.code, 1, r.out);
      assert.equal(r.report.pass, false);
      assert.ok(r.report.findings.some((finding) => finding.code === code), r.out);
    });
  }

  it("reports live limits when --live is passed (exit 0 on clean input)", () => {
    const r = run([...base, "--live"]);
    assert.equal(r.code, 0, r.out);
    assert.equal(r.report.layer, "live");
    assert.ok(r.report.liveLimits);
    assert.ok(r.report.liveLimits.cannotSee.length > 0);
  });

  it("does not run without arguments (exit 2)", () => {
    assert.equal(run([]).code, 2);
  });

  it("does not run on a missing contract (exit 2)", () => {
    assert.equal(run(["--college", collegePath, "--contract", join(tmpdir(), "missing-contract.json")]).code, 2);
  });
});
