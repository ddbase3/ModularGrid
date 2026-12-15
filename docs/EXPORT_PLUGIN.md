# ExportPlugin

`ExportPlugin` is the ModularGrid UI control for server/delegated exports.

It deliberately does not own data serialization. The grid may be backed by server-side paging, filters, access-control rules or data that is not loaded into the browser. Therefore the plugin collects export choices and delegates the operation to the configured `onExport` callback.

## UI contract

The plugin renders one control in its configured layout zone. A consumer may place it in a horizontal topline without introducing nested topline rows.

The dropdown exposes:

- exporter/format choice
- data scope choice
- field choice

Configuration example:

```js
export: {
	zone: 'topLine1',
	order: 35,
	buttonLabel: 'Export',
	exporters: [
		{ name: 'csvreportexporter', label: 'CSV' },
		{ name: 'jsonreportexporter', label: 'JSON' }
	],
	scopes: [
		{ key: 'selected', label: 'Current selection' },
		{ key: 'filtered', label: 'Current filtering' },
		{ key: 'all', label: 'All data' }
	],
	fields: [
		{ key: 'name', label: 'Name' },
		{ key: 'email', label: 'Email' }
	],
	defaultFields: ['name', 'email'],
	onExport(request) {
		return sendExportRequest(request);
	}
}
```

The callback receives:

```js
{
	exporter,
	scope,
	fields,
	selectedRowIds
}
```

`selectedRowIds` comes from the normal ModularGrid selection state. The server or owning application remains responsible for interpreting those identifiers and applying authorization.

## Selection consistency

Table rendering must never mark a changed selection signature as already rendered while reusing old checkbox DOM. The infinite-scroll reuse and append paths therefore require unchanged selection and text-display signatures before they can reuse the existing table body.

## Standard administration toolbar integration

Use order 100 in the first `toolbar` zone for the shared green control directly after the framed selection control in the normal inline-start flow. Do not push Export to the far edge using an automatic margin, spacer or separate zone. At narrow widths the control wraps naturally. The ExportPlugin default is `preferredAlign: 'start'`: the popup starts at the trigger's left edge and extends to the right, opening below when space permits. The existing ModularDropdown viewport collision handling can align to the right edge, clamp horizontally or open upward when necessary. Do not copy or replace that positioning logic. SelectionPlugin supplies stable IDs; its header selects only loaded rows. BulkActionsPlugin renders one neutral, bordered noninteractive selection frame. At zero selection only the status label is rendered; there are no action-button DOM nodes for a host stylesheet to reveal. Applicable inner action buttons appear after selecting records, including temporarily disabled actions where applicable. The shared stylesheet protects explicit `hidden` attributes in grid controls and in the body-mounted Export menu against host display overrides. Inactive Export panels and empty Export status stay hidden in both stylesheet orders; the active panel, copy feedback and download action remain available. Set SelectionPlugin `showSummary: false` so the status is rendered only once. BulkActionsPlugin can use `requiresLoadedRows: false` for explicit ID-based server actions; clearing selection clears all IDs. RowActionsPlugin accepts a `group` string for adjacent menu sections, including a final `export` group. HeaderMenuPlugin and RowActionsPlugin render the same `mg-menu-section-divider` separator element between nonempty sections. SelectionPlugin accepts `isSelectable(row)` for excluding summary rows that are not real selectable records. Selection `selectPageLabel` and `rowLabel` configure localized accessible checkbox names. The export callback delegates authorization and full selected/filtered/all scope retrieval to the domain owner, independent of visible columns and loaded rows. Clipboard errors must not be reported as success; a file export remains independent.


### Inline copy confirmation

Use the existing BulkActionsPlugin action option `successLabel` with a localized
caption. The callback must return or resolve to `true` only after a successful
clipboard write. The plugin replaces the same action's caption and icon with the
success caption and `check-lg` for 2,000 ms, retaining its width and keyboard
focus. Pending copies cannot be repeatedly activated. Changing selection or
destroying the grid clears the confirmation and invalidates obsolete results.
Errors continue to use the consuming display's existing status feedback; a failed
copy never displays success. Use ordinary neutral action text and icons (`#222`)
and a noninteractive muted status label (`#666`) within the existing frame.
Header menus retain the accessible trigger label and functional section headings,
without a visible generic Column menu title.
