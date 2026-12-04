#!/usr/bin/env node
// Quantum Metric plugin check.
// Currently exercises derive against the meridian example and exits 1 on any error.
// Status remains stub in the manifest until failing fixtures are added and shown to fail.
// Exit 2 means the check did not run. Exit 2 is never a pass.

import { readFile } from "node:fs/promises";
import { derive, eventPayload, auditPayload } from "./derive.mjs";

const args = process.argv.slice(2);
const collegePath = args[args.indexOf("--college") + 1] ?? "spec/cardinal-colleges/meridian.json";
const contractPath = args[args.indexOf("--contract") + 1] ?? "spec/property-contracts/meridian.json";

async function main() {
  let college, contract;
  try {
    college = JSON.parse(await readFile(collegePath, "utf8"));
    contract = JSON.parse(await readFile(contractPath, "utf8"));
  } catch (err) {
    process.stderr.write(`quantummetric check: unreadable input (${err.message})\n`);
    process.exit(2);
  }

  const derived = derive(college, contract);
  if (derived.errors.length > 0) {
    for (const err of derived.errors) {
      process.stderr.write(`quantummetric check: ${err.code} ${err.detail ?? err.notation ?? ""}\n`);
    }
    process.exit(1);
  }

  // Smoke: build a payload for the first cardinal that has properties and audit it.
  const first = derived.provisioning[0];
  if (first) {
    const payload = eventPayload(derived, {
      notation: first.notation,
      values: { price: 99 },
    });
    const findings = auditPayload(derived, payload.event);
    if (findings.length > 0) {
      for (const finding of findings) {
        process.stderr.write(`quantummetric check: audit ${finding.code} ${finding.name ?? ""}\n`);
      }
      process.exit(1);
    }
  }

  process.stdout.write(
    JSON.stringify(
      {
        canon: derived.canon,
        provisioningCount: derived.provisioning.length,
        runtimeMapKeys: Object.keys(derived.runtimeMap),
        refusals: derived.refusals.length,
      },
      null,
      2,
    ) + "\n",
  );
  process.exit(0);
}

main().catch((err) => {
  process.stderr.write(`quantummetric check: ${err.message}\n`);
  process.exit(2);
});
