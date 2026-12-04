# Semantic Surface Taxonomy

You're not naming buttons. You're naming one button twice and paying for it forever. The CardinalCollege is the layer where you name it once.

A vendor-neutral method for naming interactive parts so that people, assistive technologies, analytics, tests, and agents resolve the same identities.

This is a specification and a thin format. It is not a library, a framework, or a runtime. No package is published. Conformance does not require shared code.

## Start here: from non-canon to canon

**Taking any digital surface from non-canon to canon starts with the derivation engine.**

The standard path is:

1. **Assess the digital property.** Run the derivation engine over the source of the surfaces (web, iOS, Android, and any other surface that ships). It reads existing analytic instrumentation (`data-fs-element`, `data-testid`, `accessibilityIdentifier`, `testTag`, and similar) as guardrails and recommendations, not as cardinals. It also notes interactive structure that has no name yet.
2. **Review the proposal.** The engine emits a proposal and a draft CardinalCollege. A human accepts, rejects, or edits each recommendation. Personal data and ephemeral lists are flagged. The owner of the prefix approves the result.
3. **Validate.** `scripts/validate-canon.mjs` must print `VALID` before the draft is a Canon.
4. **Apply destination plugins.** Once the CardinalCollege exists, plugins for Quantum Metric, Amplitude, PostHog, Fullstory, or any other consumer derive their vendor artifacts from it. Plugins do not derive the Canon.

This methodology — assessing a set of digital surfaces together, and using pre-existing analytics instrumentation as a helper guide for what should and should not become a cardinal — is the intended way into Canon. It is not optional for a serious adoption.

The engine lives at [spec/derivation/](spec/derivation/README.md).

```bash
node spec/derivation/derive.mjs \
  --source path/to/surface \
  --prefix <prefix> \
  --out artifacts/canon-proposal
```

## After web and mobile: the agentic surface

Once a Canon exists for web and mobile, the next frontier is agentics.

The agentic surface is how any agent that visits the digital property makes full use of Canon. It is powered by:

- **nDOM instructions and guidance** — a structured description of the interactive parts, so an agent does not have to rediscover the surface from pixels or raw DOM.
- **Web** — the same notations the surface already emits (`data-element`, `data-instance`).
- **MCP** — capabilities whose tools are the notations, so an agent calls the cardinal rather than inventing a selector.

An agent that arrives at a canon-governed property should be able to read the watermark, resolve the CardinalCollege, and interact by notation. The surface contract ([spec/SURFACE-CONTRACT.md](spec/SURFACE-CONTRACT.md)) says how a visiting agent treats that claim. The MCP scaffold ([spec/mcp/](spec/mcp/README.md)) is the start of the agentic path. The agentic surface is not finished; it is the next layer after web and mobile.

## Documents

| Path | Role |
|---|---|
| [spec/semantic-surface-taxonomy.md](spec/semantic-surface-taxonomy.md) | The specification, draft 0.3 |
| [spec/canon.schema.json](spec/canon.schema.json) | Normative JSON Schema for a CardinalCollege |
| [spec/cardinal-colleges/meridian.json](spec/cardinal-colleges/meridian.json) | Non-normative example CardinalCollege |
| [spec/surfaces/meridian-home.json](spec/surfaces/meridian-home.json) | Non-normative surface fragment |
| [spec/conformance/](spec/conformance/) | Fixtures and expected resolutions |
| [spec/derivation/](spec/derivation/README.md) | Derivation engine: propose a CardinalCollege from source and existing instrumentation |
| [spec/plugins/CONTRACT.md](spec/plugins/CONTRACT.md) | Draft, non-normative contract for plugins that derive a vendor structure from a CardinalCollege, with a manifest schema |
| [spec/property-enrichment.md](spec/property-enrichment.md) | Companion draft 0.1, non-normative. Property contracts are a sibling of a CardinalCollege. Not part of specification 0.3 |
| [spec/property-contracts/meridian.json](spec/property-contracts/meridian.json) | Non-normative example property contract |
| [spec/plugins/amplitude/](spec/plugins/amplitude/README.md) | Non-normative Amplitude plugin. Derives track payloads from the property contract. Not run against Amplitude |
| [spec/plugins/quantummetric/](spec/plugins/quantummetric/README.md) | Non-normative Quantum Metric plugin. Consumes a finished CardinalCollege. Not run against Quantum Metric |
| [spec/personas/](spec/personas/README.md) | Non-normative persona directory, versioned apart from the specification. The orchestrator assigns work by file |
| [spec/mcp/](spec/mcp/README.md) | Non-normative MCP scaffold. Scans a tree, keeps drift sources, and writes jobs the orchestrator assigns. Start of the agentic surface |
| [spec/plugins/fullstory/](spec/plugins/fullstory/README.md) | Non-normative binding for surfaces that run Fullstory, plus a [retrofit guide](spec/plugins/fullstory/retrofit-guide.md) |
| [spec/plugins/posthog/](spec/plugins/posthog/README.md) | Non-normative, privacy-first PostHog analytics for web surfaces: a client, an IP-stripping proxy pattern and a static check |
| [spec/SURFACE-CONTRACT.md](spec/SURFACE-CONTRACT.md) | How a surface declares it is canon-governed, and how a visiting agent treats that claim |
| [LICENSE](LICENSE) | MIT |

`spec/semantic-surface-taxonomy.md` is the specification. An earlier engine proposal is not part of this repository. Where an older note disagrees with the spec, the spec wins.

## Checks

```bash
npm test
```

The suite reads the CardinalCollege and the fixtures. It fails a surface that repeats a singleton, emits a deprecated notation, sets an accessible name that does not contain the visible text, leaves a redundant `aria-label`, leaks personal data, declares the wrong CardinalCollege version, or uses a notation as a capability description.

## Studio

The page in this workspace is a non-normative demonstration. It imports `spec/cardinal-colleges/meridian.json` rather than keeping a second copy of the vocabulary.

The surrounding app scaffold — authentication, database migrations, and the install page — is how this workspace runs a preview. It is not part of the specification.
