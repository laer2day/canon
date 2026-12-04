# Canon derivation engine

**Status:** Draft, non-normative. Does not change the specification.
**Job:** assess a digital property (or a set of services) and propose a CardinalCollege from source code and existing analytic instrumentation.

This is the standard path from non-canon to canon. It should be run whenever a digital surface, or a set of surfaces, is being brought under a CardinalCollege. Destination plugins (Quantum Metric, Amplitude, PostHog, etc.) are stage 2. They consume a finished CardinalCollege. They do not derive one.

## What the engine does

It reads source files and looks for two kinds of evidence:

1. **Existing instrumentation** — `data-fs-element`, `data-element`, `data-testid`, `accessibilityIdentifier`, `testTag`, `contentDescription`, and similar. These are guardrails and recommendations. They are not cardinals.
2. **Interactive structure** — elements that look like interactive parts (`button`, `a`, `input`, `role=button`, etc.). These are candidates for review.

From that evidence it produces a **proposal**, not a CardinalCollege:

- recommended notations (slugified from legacy names or element type + context);
- a confidence and a reason for each recommendation;
- flags for things that should not become cardinals (personal data, ephemeral lists, pure layout);
- a draft CardinalCollege that a human can edit and then validate.

## Multi-surface

A product that ships on web, iOS and Android is assessed together. One prefix, one CardinalCollege. The same entity carries the same instance id on every surface. Run the engine over each surface's source, then reconcile the recommendations into one college. A notation that appears on one surface and not another is either a real difference or a gap; decide which and record it.

## After web and mobile

Once the CardinalCollege covers web and mobile, the next frontier is the agentic surface. An agent that visits the property should be able to use Canon without rediscovering the surface. That surface is powered by nDOM instructions and guidance, the same web notations the surface already emits, and MCP capabilities whose tools are the notations. The surface contract and the MCP scaffold are the start of that path. They are not finished.

## What it does not do

- It does not invent instance identifiers from visible text or position.
- It does not treat a FullStory (or any other vendor) name as a notation.
- It does not write into a vendor system.
- It does not claim the draft is conformant until a human reviews it and `validate-canon.mjs` says `VALID`.

## Usage

```bash
node spec/derivation/derive.mjs \
  --source path/to/surface \
  --prefix meridian \
  --out artifacts/canon-proposal
```

Outputs:

| File | Purpose |
|---|---|
| `proposal.json` | Recommendations with confidence, source, and include/exclude reasons. |
| `draft-college.json` | A CardinalCollege draft from the included recommendations. Not yet validated. |
| `report.md` | Human-readable summary. |

After review:

```bash
node --experimental-strip-types --no-warnings scripts/validate-canon.mjs artifacts/canon-proposal/draft-college.json
```

## Rules the engine applies

- Notations are lowercase, dot-namespaced, max 50 characters, and start with the given prefix.
- A legacy name that looks like personal data (email, phone) is recommended for exclusion.
- A name that looks like a list row or search result is recommended as ephemeral (no instance id).
- Repeating patterns (same legacy name on multiple elements) are recommended as `repeating`.
- Unique names are recommended as `singleton`.
- Every recommendation carries the file and the evidence that produced it, so a reviewer can reject it.

The engine is a guide. The CardinalCollege is still approved by the owner of the prefix.
