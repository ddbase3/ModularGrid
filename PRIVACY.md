# Privacy

ModularGrid renders caller-supplied data in the browser. Its adapters and configured
plugins determine network calls, export, and any browser state persistence; the
consuming application remains responsible for authorization and data lifecycle.
The shared ModularDropdown only keeps transient DOM and open state; it adds no
network recipients or persistent values. Existing grid-specific reopen state is
in memory. See ClientStack's root PRIVACY.md for deployment considerations.
