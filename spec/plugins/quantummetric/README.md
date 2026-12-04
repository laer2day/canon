# Canon plugin: Quantum Metric

**Status:** Draft, non-normative. Does not change the specification (draft 0.3).
**Applies to:** web surfaces that emit a canon and also run Quantum Metric.
**Manifest:** [plugin.json](plugin.json). Each claim about Quantum Metric carries an evidence class. A `design` claim is not established.
**Contract:** [../CONTRACT.md](../CONTRACT.md) (draft 0.2).

Canon names the part. Quantum Metric records events. This plugin says how a cardinal becomes a Quantum Metric event without creating a second vocabulary that must be kept in step by hand.

## 1. Principle: Canon owns identity, Quantum Metric consumes derived events

Quantum Metric auto-captures clicks, page views and network activity. It does not give the customer a client-side hook that binds a stable identity to a specific DOM node the way Fullstory's `data-fs-element` does. Enrichment happens by firing pre-registered events, either from custom JavaScript or by reading a structured object the customer already publishes.

- The CardinalCollege is the only source of names and property contracts.
- Quantum Metric event ids and payload shapes are the output of this plugin applied to the college, not a second list maintained beside it.
- Removing Quantum Metric must leave the canon emission intact. Removing the canon must not be required to remove Quantum Metric. The binding is a generated translation layer.

## 2. What this plugin derives

From a CardinalCollege plus a property contract, the plugin is intended to produce:

- a mapping from each cardinal notation to a Quantum Metric event id and a payload shape;
- a generated client-side helper that, on interaction with a cardinal-identified element, calls `QuantumMetricAPI.sendEvent` (or the multidimensional variant) with the derived payload;
- an optional data-layer writer that publishes cardinal-derived dimensions into an existing structured object (`digitalData`, `dataLayer`, `adobeDataLayer`, etc.) when the customer already uses one.

Identity keys such as `canon`, `canon_element` and `canon_instance` are added by the plugin from the notation and the college version. They are not hand-authored Quantum Metric property names.

## 3. The configuration-maintenance difference from Fullstory

Fullstory reads `data-fs-element` (and related attributes) that the surface writes. Once the surface emits the attribute, Fullstory can resolve the element without any further configuration in the Fullstory UI.

Quantum Metric does not work that way. An event id must be registered in the Quantum Metric platform UI before any session can fire it. There is no public client-side registration API. The registration step is a human (or an automation that calls an undocumented admin endpoint) clicking through Settings → Events and receiving back an integer id.

This plugin therefore has a two-phase output:

1. **Provisioning artifact** — a list of event definitions (name, type, description) that must be registered in the Quantum Metric UI. The plugin can generate this list from the CardinalCollege. It cannot register the events itself.
2. **Runtime mapping** — a static map from cardinal notation to the already-registered event id plus the payload shape. This map is bundled with the page. At runtime the helper looks up the notation and fires `sendEvent`.

When a cardinal is added or renamed, the plugin regenerates both the provisioning list and the runtime map. The Quantum Metric configuration is an artifact of the CardinalCollege, not a parallel taxonomy someone keeps in sync by hand. The registration step itself remains a manual or semi-automated gate.

## 4. Emission modes

### Direct event mode (universal)

Works for any Quantum Metric customer.

- Interaction with a cardinal-stamped element triggers a lookup in the generated map.
- The helper calls `QuantumMetricAPI.sendEvent(eventId, flags, value, attrs)` or the multidimensional equivalent.
- Payload keys come from the property contract. Excluded properties are refused.

### Data-layer mode (optional)

Works when the customer already publishes a structured object that Quantum Metric is configured to read.

- The plugin writes cardinal-derived dimensions into that object (for example `window.digitalData.canon` or a customer-specific path).
- Quantum Metric's existing event definitions pick the values up through their JSValue expressions.
- This mode does not replace the need for event-id registration; it only changes how the payload is delivered.

Both modes can be used together. The plugin does not invent a data layer for a customer who does not already have one.

## 5. How the plugin stays up-to-date

- The CardinalCollege is the single source of truth. Adding, renaming or removing a cardinal is a change to the college.
- The plugin's derive step is re-run (in CI or at deploy) against the current college and property contract. It regenerates the provisioning list and the runtime map.
- The provisioning list is the input to the Quantum Metric registration step. A human (or an automation that has access to the Quantum Metric admin API, if one exists) registers any new event ids and records the resulting integer ids back into the mapping.
- The runtime map is bundled with the surface. No Quantum Metric configuration is edited by hand for payload shape or property names.
- Drift is detected by the plugin's check: the surface's emitted events and the Quantum Metric event definitions are compared against what the plugin would derive from the current college. A mismatch is a finding, not a silent rename.

The check is currently a stub (exit 2). It will become an implemented static check once the derive step and the mapping format exist. A live layer, if added later, will be weaker than the static check and will say what it cannot see.

## 6. What was observed

The following were seen in production Quantum Metric deployments. They are not claims that every Quantum Metric customer works this way.

- **Home Depot:** 641 events, 105 unique selectors used for value extraction, zero selector-based events, heavy use of `window.digitalData`.
- **Crate & Barrel:** recording script assigns `window.QuantumMetricAPI`, contains dozens of `digitalData` checks, and includes explicit custom JS snippets that call `sendEvent` with hard-coded event ids. Selectors appear as `lastClicked.closest(...).querySelector(...)` patterns for text extraction.
- **Public API surface:** `sendEvent`, `lastClicked`, `getPrevEventData`, `setSessionVar`, `addEventListener`. No client-side method for registering a new event id.

## 7. Open questions

1. **Does Quantum Metric expose a programmatic API for event registration?** Public documentation shows only the UI path. If an admin API exists, the provisioning step can be closed. If it does not, the gate remains manual.
2. **Multidimensional event shape.** The mobile and React Native SDKs document `sendMultidimensionalEvent`. The web API surface in the Crate & Barrel script uses `sendEvent` with an optional attrs object. Confirm the exact web multidimensional call before the plugin emits it.
3. **Session variables as a durable store.** `setSessionVar` / `getSessionVar` exist. Whether they survive navigation or are suitable for cardinal-derived state is not established.
4. **iOS and Android.** This plugin currently derives web only. Native Quantum Metric SDKs use the same event-id model. Extending the plugin to mobile is a later step.

## 8. Conformance (intended)

A surface conforms to this plugin when, in addition to the specification:

- Every event fired by the generated helper corresponds to a cardinal in the declared college.
- No Quantum Metric event id or payload key is hand-authored outside the plugin's output.
- Excluded properties from the property contract are refused and do not appear in any payload.
- The Quantum Metric registration list is regenerated from the college; it is not edited by hand for names or shapes.
- Disabling Quantum Metric leaves every canon attribute in place.

The check that enforces these rules does not yet exist.
