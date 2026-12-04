#!/usr/bin/env node
// Canon derivation engine.
// Scans source for existing instrumentation and interactive structure.
// Emits a proposal and a draft CardinalCollege. Does not treat vendor names as cardinals.
// No network. No vendor accounts.
//
// Usage:
//   node spec/derivation/derive.mjs --source <dir> --prefix <prefix> [--out artifacts/canon-proposal]

import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import { join, extname, relative } from "node:path";

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

const sourceDir = arg("source");
const prefix = arg("prefix") ?? "app";
const outDir = arg("out") ?? "artifacts/canon-proposal";

if (!sourceDir) {
  console.error("usage: --source <dir> --prefix <prefix> [--out <dir>]");
  process.exit(2);
}

const INSTRUMENTATION = [
  /data-fs-element\s*=\s*["']([^"']+)["']/gi,
  /data-element\s*=\s*["']([^"']+)["']/gi,
  /data-testid\s*=\s*["']([^"']+)["']/gi,
  /accessibilityIdentifier\s*=\s*["']([^"']+)["']/gi,
  /testTag\s*=\s*["']([^"']+)["']/gi,
  /contentDescription\s*=\s*["']([^"']+)["']/gi,
];

const INTERACTIVE = /<(button|a|input|select|textarea)\b|role\s*=\s*["'](button|link|menuitem)["']/gi;

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE = /\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/;
const EPHEMERAL = /(result|row|item|search|list-item)/i;

function slug(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
}

function suggestNotation(prefix, name) {
  const parts = slug(name).split("-").filter(Boolean);
  const type = parts[0] || "part";
  const rest = parts.slice(1).join("-") || "item";
  const notation = `${prefix}.${type}.${rest}`;
  return notation.length > 50 ? notation.slice(0, 50) : notation;
}

function shouldExclude(name) {
  if (EMAIL.test(name) || PHONE.test(name)) return "personal-data";
  if (/password|ssn|secret|token/i.test(name)) return "sensitive";
  return null;
}

async function walk(dir, files = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, files);
    else if (/\.(tsx?|jsx?|vue|html|swift|kt|xml)$/i.test(entry.name)) files.push(full);
  }
  return files;
}

async function main() {
  const files = await walk(sourceDir);
  const findings = new Map();

  for (const file of files) {
    const text = await readFile(file, "utf8");
    const rel = relative(sourceDir, file);

    for (const re of INSTRUMENTATION) {
      re.lastIndex = 0;
      let match;
      while ((match = re.exec(text))) {
        const name = match[1].trim();
        if (!name) continue;
        const key = name.toLowerCase();
        if (!findings.has(key)) {
          findings.set(key, { name, sources: [], count: 0, kind: "instrumentation" });
        }
        const row = findings.get(key);
        row.count++;
        if (row.sources.length < 5) row.sources.push({ file: rel, kind: "instrumentation" });
      }
    }

    INTERACTIVE.lastIndex = 0;
    let im;
    let interactiveCount = 0;
    while ((im = INTERACTIVE.exec(text))) interactiveCount++;
    if (interactiveCount > 0 && !findings.has(rel)) {
      findings.set(`file:${rel}`, {
        name: rel,
        sources: [{ file: rel, kind: "structure", count: interactiveCount }],
        count: interactiveCount,
        kind: "structure",
      });
    }
  }

  const recommendations = [];
  for (const [key, row] of findings) {
    if (row.kind === "structure") {
      recommendations.push({
        source: key,
        evidence: "interactive-structure",
        recommendation: "review",
        reason: `${row.count} interactive element(s) in file; no named instrumentation found. Decide whether any should be cardinals.`,
        sources: row.sources,
      });
      continue;
    }
    const exclude = shouldExclude(row.name);
    const ephemeral = EPHEMERAL.test(row.name);
    const notation = suggestNotation(prefix, row.name);
    recommendations.push({
      legacyName: row.name,
      suggestedNotation: notation,
      cardinality: row.count > 1 ? "repeating" : "singleton",
      ephemeral: ephemeral || undefined,
      exclude: exclude || undefined,
      confidence: exclude ? "low" : row.count > 1 ? "medium" : "low",
      reason: exclude
        ? `Excluded: ${exclude}. Do not make a cardinal from personal or sensitive data.`
        : ephemeral
          ? "Looks like a list or result row. Recommend ephemeral (no instance id)."
          : `Seen ${row.count} time(s) in instrumentation. Review before accepting.`,
      sources: row.sources,
    });
  }

  const included = recommendations.filter((r) => r.suggestedNotation && !r.exclude);
  const draft = {
    version: "0.1.0",
    prefix,
    defaultLocale: "en",
    locales: [{ tag: "en", dir: "ltr" }],
    cardinals: included.map((r) => ({
      notation: r.suggestedNotation,
      cardinality: r.cardinality,
      namedBy: "visible",
      ephemeral: r.ephemeral || undefined,
      prefLabel: { en: r.legacyName },
    })),
  };

  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "proposal.json"), JSON.stringify({ prefix, recommendations }, null, 2));
  await writeFile(join(outDir, "draft-college.json"), JSON.stringify(draft, null, 2));

  const report = `# Canon derivation proposal

Prefix: ${prefix}
Source: ${sourceDir}
Files scanned: ${files.length}
Recommendations: ${recommendations.length}
Included in draft: ${included.length}

## Recommendations

${recommendations
  .map((r) => {
    if (r.evidence === "interactive-structure") {
      return `- **${r.source}** — ${r.reason}`;
    }
    const flag = r.exclude ? `EXCLUDE (${r.exclude})` : r.ephemeral ? "ephemeral" : r.cardinality;
    return `- **${r.legacyName}** → \`${r.suggestedNotation}\` (${flag}, ${r.confidence}) — ${r.reason}`;
  })
  .join("\n")}

## Next steps

1. Review the recommendations. Reject any that should not be cardinals.
2. Edit \`draft-college.json\` (fix notations, cardinality, labels, instances).
3. Validate: \`node --experimental-strip-types --no-warnings scripts/validate-canon.mjs ${outDir}/draft-college.json\`
4. Once the CardinalCollege is approved, apply a destination plugin (Quantum Metric, Amplitude, etc.).

This engine does not produce a finished Canon. The owner of the prefix approves the CardinalCollege.
`;

  await writeFile(join(outDir, "report.md"), report);
  console.log(`Wrote proposal to ${outDir}`);
  console.log(`Recommendations: ${recommendations.length}, included in draft: ${included.length}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(2);
});
