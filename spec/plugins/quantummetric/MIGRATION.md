# Applying the Quantum Metric plugin

**Audience:** a Quantum Metric engineer who has never used Canon.
**Goal:** given a finished CardinalCollege, produce the artifacts needed to register events and instrument a test surface.
**Status:** Draft, non-normative. Does not change the specification.

## Boundary

This plugin does not migrate from FullStory, Amplitude, or any other platform. It does not turn existing element names into cardinals.

A migration has two stages, and only the second is this plugin's job:

1. **Derive the Canon.** Assess the digital experience. Inventory existing instrumentation for whatever analytics platform is in use. Derive a CardinalCollege from the source code and that inventory. This is the job of a migration utility (or a human following a migration process). It is not the job of any destination plugin.
2. **Apply a destination plugin.** Once the Canon exists, the Quantum Metric plugin (or any other plugin) derives its vendor artifacts from the CardinalCollege and the property contract.

FullStory element names are not cardinals. They are one possible input to stage 1.

## What you need

- Node.js.
- A CardinalCollege and a property contract. The repository includes an example: `spec/cardinal-colleges/meridian.json` and `spec/property-contracts/meridian.json`.
- Access to a Quantum Metric org where you can create events in Settings → Events. The dry run does not require this.

## Dry run (no Quantum Metric account)

From the repository root:

```bash
node spec/plugins/quantummetric/migrate.mjs \
  --college spec/cardinal-colleges/meridian.json \
  --contract spec/property-contracts/meridian.json \
  --out artifacts/quantum-migration
```

This writes:

| File | Purpose |
|---|---|
| `provisioning.json` | List of events to register in the Quantum Metric UI. |
| `mapping.template.json` | Place to record the integer event ids after registration. |
| `helper.js` | Generated web client that calls `QuantumMetricAPI.sendEvent`. Ids are still null. |
| `data-layer.js` | Optional writer for an existing data layer. |
| `mobile-ios.txt` / `mobile-android.txt` | Design-class sketches. Confirm SDK signatures before use. |
| `report.md` | Summary and next steps. |

Inspect `provisioning.json` and `report.md`. That is the end of the dry run.

## Registering events

1. In the Quantum Metric UI, go to Settings → Events.
2. Create one event per row in `provisioning.json`. Use the `eventName` as the name.
3. Copy the integer id Quantum Metric assigns into `mapping.template.json` (set `eventId`).
4. There is no public client-side registration API. If an admin API is later confirmed, write the returned ids into the same mapping file. The rest of the plugin does not change.

## Applying ids and regenerating the helper

After the mapping file has real ids, re-run derive with the mapping (or call `applyEventIds` from `derive.mjs`) and regenerate the helper. The check accepts `--mapping`:

```bash
node spec/plugins/quantummetric/check.mjs \
  --college spec/cardinal-colleges/meridian.json \
  --contract spec/property-contracts/meridian.json \
  --mapping artifacts/quantum-migration/mapping.template.json
```

A clean mapping exits 0. Bad ids exit 1.

## Wiring a test surface

1. Include the regenerated `helper.js` on the page after Quantum Metric loads.
2. When a cardinal-identified element is interacted with, call `window.canonQuantumMetric.send(notation, values, instance)`.
3. Confirm the event appears in a Quantum Metric session.

The static check in this repository does not call Quantum Metric. A real session is the only proof the event fired.

## What this does not claim

- That a Canon has been derived from a customer's source or from their existing instrumentation. That is stage 1, and it is not done here.
- Mobile SDK method signatures are confirmed. The sketches are design-class.
- A data layer is required. Direct `sendEvent` works for any Quantum Metric customer.
- The plugin registers events for you.

## Checks before you rely on it

```bash
node spec/plugins/quantummetric/check.mjs \
  --college spec/cardinal-colleges/meridian.json \
  --contract spec/property-contracts/meridian.json
```

Exit 0 means the example college derives cleanly. Exit 1 means drift. Exit 2 means the check did not run.
