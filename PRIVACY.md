# Privacy

ModularGrid renders caller-supplied data in the browser. Its adapters and configured
plugins determine network calls, export, and any browser state persistence; the
consuming application remains responsible for authorization and data lifecycle.
The shared ModularDropdown only keeps transient DOM and open state; it adds no
network recipients or persistent values. Existing grid-specific reopen state is
in memory. See ClientStack's root PRIVACY.md for deployment considerations.

Row-action trigger alignment is CSS-only. It changes neither menu actions nor
data processing, network requests, browser persistence or authorization.

The shared neutral control palette and inline export placement are CSS-only.
They do not change export scopes, recipients, storage, requests or permissions.

The lighter control/option surfaces, vertical layout gap and preferred Export
popup alignment retain native select behavior and the same export operations.
No data processing or authorization changes.

Grid visibility hardening is presentation-only. It preserves the existing
selection state, export operations and authorized data flow. No additional
data processing, network requests, recipients, persistence or access grants.
