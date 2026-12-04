# Canon plugin: Quantum Metric

**Status:** Draft, non-normative. Does not change the specification (draft 0.3).
**Applies to:** web, iOS and Android surfaces that emit a canon and also run Quantum Metric.
**Manifest:** [plugin.json](plugin.json). Each claim about Quantum Metric carries an evidence class. A `design` claim is not established.
**Contract:** [../CONTRACT.md](../CONTRACT.md) (draft 0.2).
**Applying the plugin:** [MIGRATION.md](MIGRATION.md). A Quantum Metric engineer can pull this repository and produce artifacts from a finished CardinalCollege without a Quantum Metric account.

Canon names the part. Quantum Metric records events. This plugin derives the events from the CardinalCollege so the two do not become a second vocabulary that must be kept in step by hand.

This plugin does not derive a Canon from source code or from another analytics platform. That is the job of a migration utility. Once a CardinalCollege exists, this plugin is applied to it.

## 1. Principle

Quantum Metric auto-captures clicks, page views and network activity. It does not give a client-side hook that binds a stable identity to a specific DOM node the way Fullstory's `data-fs-element` does. Enrichment happens by firing pre-registered events, either from generated JavaScript or by writing into a structured object the customer already publishes.

- The CardinalCollege is the only source of names and property contracts.
- Quantum Metric event ids and payload shapes are the output of this plugin.
- Removing Quantum Metric must leave the canon emission intact.

## 2. What this plugin derives

From a CardinalCollege plus a property contract, `derive.mjs` produces:

- a provisioning list (event definitions that must be registered in the Quantum Metric UI);
- a runtime map (notation → event id placeholder + payload shape);
- a generated web client helper (`clientHelper`) that calls `QuantumMetricAPI.sendEvent` when an id is registered;
- an optional data-layer writer (`dataLayerWriter`) that publishes into an existing root such as `window.digitalData`;
- mobile emission sketches (`mobileHelper`) for iOS and Android.

Identity keys `canon`, `canon_element` and `canon_instance` are added by the plugin. They are not contract properties.

`migrate.mjs` runs the derive and writes the artifacts. It takes only a CardinalCollege and a property contract. See [MIGRATION.md](MIGRATION.md).

## 3. Event-id round-trip

Event ids are not invented. The provisioning list is the input to the Quantum Metric registration step. After registration, the integer ids are recorded in a mapping file and applied with `applyEventIds(derived, mapping)`.

Mapping shape: `{ "meridian.card.plan": 42 }` or `{ "meridian.card.plan": { "eventId": 42 } }`.

Non-positive or non-integer ids are rejected. Unknown notations are ignored. The runtime map is then ready for the generated helper.

## 4. Emission modes

### Direct event mode (universal)

The generated helper looks up the notation and calls `QuantumMetricAPI.sendEvent(eventId, 0, notation, attrs)` when the id is registered. Payload keys come from the property contract. Excluded properties are refused.

### Data-layer mode (optional)

`dataLayerWriter` publishes cardinal dimensions into a caller-supplied root. The customer must already publish that object and must configure Quantum Metric to read it. This does not replace event-id registration.

### Mobile

`mobileHelper(derived, "ios")` and `mobileHelper(derived, "android")` emit sketches that follow the same event-id model. Exact SDK method signatures are design-class and must be confirmed against the current Quantum Metric native documentation before use. The sketches are not a claim that the signatures are correct.

## 5. How the plugin stays up-to-date

- Adding, renaming or removing a cardinal is a change to the CardinalCollege.
- Re-run derive against the current college and property contract. It regenerates the provisioning list and the runtime map.
- Register any new event ids in the Quantum Metric UI (or via an admin API if one exists) and record the integers back into the mapping.
- The generated helper and the data-layer writer are rebuilt from the updated map.
- The static check compares a surface's payloads against what the plugin would derive. A mismatch is a finding.

## 6. Check

```bash
node spec/plugins/quantummetric/check.mjs \
  --college spec/cardinal-colleges/meridian.json \
  --contract spec/property-contracts/meridian.json
```

| Exit | Meaning |
|---|---|
| 0 | ran; the contract derives; excluded properties are refused |
| 1 | ran; schema, unknown notation, excluded value emitted, unknown name, or bad type |
| 2 | did not run |

`--fixture` audits a payload. `--mapping` applies registered ids. `--live` reports the live-layer limits (weaker than static; says what it cannot see).

Failing fixtures live in `spec/conformance/property-enrichment/qm-*.json`. The tests in `scripts/quantummetric-plugin.test.mjs` run each one and require exit 1.

## 7. Live layer

The live layer is weaker than the static check. It can confirm, by manual inspection, that an event name exists in the Quantum Metric UI and that a `sendEvent` call appears in a session. It cannot see payload shape correctness, excluded-property refusal, or whether an id was registered programmatically. `liveLayerLimits()` states these bounds. The check emits them when `--live` is passed.

## 8. Admin API extension point

No public Quantum Metric admin API for event registration was found. If one exists, the provisioning step can call it without changing the derive output or the runtime map shape. The mapping file remains the hand-off point: an automation that receives integer ids from the admin API writes them into the same mapping that `applyEventIds` already accepts. The rest of the plugin does not change.

## 9. What was observed

- Home Depot: 641 events, 105 unique selectors used for extraction, heavy use of `window.digitalData`.
- Crate & Barrel: recording script assigns `window.QuantumMetricAPI`, contains `digitalData` checks, and includes custom JS that calls `sendEvent` with hard-coded ids.
- Public web surface: `sendEvent`, `lastClicked`, `getPrevEventData`, `setSessionVar`, `addEventListener`. No client-side registration method.

## 10. Open questions

1. Does Quantum Metric expose a programmatic admin API for event registration? If yes, the extension point in section 8 closes the loop. If no, the gate remains manual.
2. Exact web multidimensional call shape, if any, beyond `sendEvent` with an attrs object.
3. Exact iOS and Android `sendEvent` signatures. The mobile helpers are sketches only.
4. Whether session variables survive navigation and are suitable for cardinal-derived state.

## 11. Conformance

A surface conforms to this plugin when, in addition to the specification:

- Every event fired by the generated helper corresponds to a cardinal in the declared college.
- No Quantum Metric event id or payload key is hand-authored outside the plugin's output.
- Excluded properties are refused.
- The registration list is regenerated from the college.
- Disabling Quantum Metric leaves every canon attribute in place.

The static check enforces the payload and refusal rules. It does not yet enforce that the surface actually embeds the generated helper.
