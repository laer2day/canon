// Quantum Metric plugin: derivation, the excluded-property refusal, and a check that fails on a bad fixture.
// Every exit-code claim is shown both ways. No network. No Quantum Metric account.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { derive, eventPayload } from "../spec/plugins/quantummetric/derive.mjs";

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

  it("refuses the excluded property and does not copy its value", () => {
    assert.ok(derived.refusals.some((row) => row.name === "workEmail" && row.reason === "privacy-excluded"));
    const built = eventPayload(derived, {
      notation: "meridian.form.request-demo",
      values: { workEmail: "person@example.com" },
    });
    assert.equal(built.event.attrs.workEmail, undefined);
    assert.ok(built.refusals.some((row) => row.reason === "privacy-excluded"));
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

  it("fails the bad-excluded fixture with excluded_emitted (exit 1)", () => {
    const r = run([...base, "--fixture", join(fixtures, "qm-bad-excluded.json")]);
    assert.equal(r.code, 1, r.out);
    assert.equal(r.report.pass, false);
    assert.ok(r.report.findings.some((finding) => finding.code === "excluded_emitted"), r.out);
  });

  it("does not run without arguments (exit 2)", () => {
    assert.equal(run([]).code, 2);
  });

  it("does not run on a missing contract (exit 2)", () => {
    assert.equal(run(["--college", collegePath, "--contract", join(root, "missing-contract.json")]).code, 2);
  });
});
