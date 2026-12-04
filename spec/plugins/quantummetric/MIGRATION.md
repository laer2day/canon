# Test migration: FullStory to Quantum Metric via Canon

**Audience:** a Quantum Metric engineer who has never used Canon.
**Goal:** pull this repository, run a dry-run migration, and produce the artifacts needed to register events and instrument a test surface.
**Status:** Draft, non-normative. Does not change the specification.

Canon is the intermediate layer. FullStory names are not translated directly into Quantum Metric event ids. They are first turned into cardinals; the Quantum Metric plugin then derives events from those cardinals.

## What you need

- Node.js (the repository already uses it).
- A CardinalCollege and a property contract. The repository includes an example: `spec/cardinal-colleges/meridian.json` and `spec/property-contracts/meridian.json`.
- Optional: a FullStory inventory file (see `examples/fullstory-inventory.example.json`).
- Access to a Quantum Metric org where you can create events in Settings → Events. The dry run does not require this.

## Dry run (no Quantum Metric account)

From the repository root:

```bash
node spec/plugins/quantummetric/migrate.mjs \
  --college spec/cardinal-colleges/meridian.json \
  --contract spec/property-contracts/meridian.json \
  --inventory spec/plugins/quantummetric/examples/fullstory-inventory.example.json \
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

## From a FullStory inventory

The inventory example lists legacy `data-fs-element` names. Canon does not automatically map those names to cardinals. A person must decide the notation for each legacy name (see the FullStory retrofit guide for the inventory and cutover steps). Once the CardinalCollege exists, the Quantum Metric side is the dry run above.

## What this does not claim

- Existing FullStory dashboards survive the move. That is a FullStory question, not a Quantum Metric one.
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
