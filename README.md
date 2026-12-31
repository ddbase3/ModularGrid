# ModularGrid

ModularGrid is a modular Vanilla JavaScript data grid framework.

It is intentionally being rebuilt as a modern, instance-based system instead of recreating the old jQuery-style widget architecture.

## Current direction

The project currently focuses on:

- Vanilla JavaScript
- ES modules
- no build step
- small stable core
- plugin-first feature growth
- free layout tree with named zones
- multiple independent grid instances on one page
- table, card and split-detail style views
- browser-based smoke coverage

## Current implemented baseline

The current code base already includes:

- core instance lifecycle
- state store
- event bus
- command registry
- plugin manager
- view manager
- layout engine
- array adapter
- ajax adapter
- html table adapter
- plugin-based search
- plugin-based filters
- plugin-based grouping
- plugin-based header menus
- plugin-based paging UI
- plugin-based page size UI
- plugin-based info UI
- plugin-based summaries
- plugin-based selection
- plugin-based row actions
- plugin-based bulk actions
- plugin-based export
- server/delegated export UI with format, scope and field selection
- column visibility plugin
- reset plugin
- storage plugins
- card view
- split detail view
- responsive view switching
- shared inline row detail behavior
- async row detail loading with loading/error/cache states
- demo-scoped server grouping workbench with child-table detail loading
- group summary rendering in table view
- configurable zebra rows in table view
- per-column long-text display strategies
- clamp / expand strategy for long text
- unified lightweight dropdown action styling
- header-driven column hover highlighting in table view
- sticky pinned columns in horizontally scrollable tables
- configurable column widths
- column resize handles
- visible-column reordering by drag and drop
- synchronized column order in the column selector
- server-mode loading strategy for ajax-backed grids

## Project structure

- `src/` core source, adapters, plugins, views and styles
- `demos/` manual demos
- `tests/` browser-based smoke coverage
- `docs/` continuation and architecture documentation

## How to run

Use a static web server from the ClientStack plugin root. The demos load the deployed sibling libraries, so deploy both ModularGrid and ModularDropdown first.

Example with Python:

```bash
python3 -m http.server 8000
```

Then open for example:

- `http://localhost:8000/dev/ModularGrid/demos/basic-array/`
- `http://localhost:8000/dev/ModularGrid/demos/card-view/`
- `http://localhost:8000/dev/ModularGrid/demos/extended-ajax/`
- `http://localhost:8000/dev/ModularGrid/demos/infinite-ajax/`
- `http://localhost:8000/dev/ModularGrid/demos/grouping-infinite-ajax/`
- `http://localhost:8000/dev/ModularGrid/tests/browser-smoke/`

## CSS isolation in host pages

ModularGrid applies its `border-box` sizing only to its generated layout nodes,
their descendants and its dropdown menus. This includes custom root layouts
without `mg-layout-root` and floating menus mounted directly under `body`.
The stylesheet must not reset the box model of unrelated host elements, such as
Base3Template header buttons. The scoped `:where()` selectors preserve the
original zero specificity so existing component-specific overrides still work.
The browser smoke test verifies host button geometry and grid sizing in both
stylesheet orders, including the detached dropdown sizing after opening.

## Zone layout and spacing

Zones are frameless horizontal flex rows with zero padding and an 8px gap.
The stack uses a 10px vertical gap between successive zones and between a zone
and the view. Horizontal gaps and the gap between controls within a zone
remain 8px. Native control margins from host stylesheets are reset inside
layout zones, so the measured gap between visible controls is also 8px.
Filter captions belong inside their controls: text/search/number fields use
a descriptive placeholder and an accessible name; select options must be
meaningful even when no filter is active. Native date/datetime inputs and
single-input custom controls share a single border with their inline caption.
Checkboxes and radio choices retain visible associated captions. At narrow
widths complete control groups may wrap as units, never into a vertical
label/field layout. Empty zones are hidden.

Embedded hosts can override the native presentation of the HTML `hidden`
attribute with their own display rules. The shared stylesheet protects the
explicit hidden state inside grid layouts and the body-mounted Export menu,
as well as empty zones, empty action status and the idle infinite-scroll
indicator. Use the existing visibility state at the component owner. The
selection frame contains no action-button DOM nodes when no records are
selected; host CSS must not be used to hide a second set of inactive actions.
A disabled action for a nonempty selection remains visible. Decorative
`aria-hidden` icons, native `hidden="until-found"` and unrelated host controls
are not affected by the hiding rules. The browser smoke test exercises host
visibility conflicts in both stylesheet orders.
Keep domain-specific control sizes in the consumer, not copies of zone CSS.

Ordinary framed action buttons and selects use the same very light `#f8f9fa`
background as the selection frame. Their hover background is `#f1f3f5` for
ordinary enabled controls. Text/search/number/date input frames and native
select option/optgroup backgrounds remain white, including when a select is
hovered or open. Native popup highlighting remains browser/OS controlled;
do not replace the native select just to style it. Preserve keyboard focus,
disabled states, the blue creation action and green Export variant, transparent
inner selection actions and specialized table/menu controls. Use the existing
shared stylesheet; do not add consumer color overrides. Export follows the
framed selection control in the normal inline-start toolbar flow, without a
spacer or automatic margin. Its popup prefers alignment to the trigger's left
edge (`preferredAlign: 'start'`) and opens downward when space permits, using
the existing viewport collision handling.

Use a single zone below the view for record information, action messages and
paging. Configure all contributions for the same zone, with ordered positions.
For example:

```js
plugins: [InfoPlugin, ActionStatusPlugin, PagingPlugin],
pluginOptions: {
	info: { zone: 'footerInfo', order: 10 },
	actionStatus: { zone: 'footerInfo', order: 20, element: statusElement },
	paging: { zone: 'footerInfo', order: 30, showWhenSinglePage: false }
}
```

`statusElement` is the existing attached HTML element outside the grid root.
`ActionStatusPlugin` contributes that same node, keeps its updates across
renders, and returns it to its original location on destruction. By default it
adds a polite status role; use `announce: false` for full structured results.
Do not add another status zone or copy the action message into grid state.
Use InfoPlugin for counts and ranges; do not repeat them in action messages.
Debug logs are hidden by default. Real detail/test results and errors remain
available. Page-wide actions spanning several grids remain page-owned.

Keep explicit zone assignments when using custom layouts or the classic helper;
legacy named zones remain supported. Use `bottom: ['footerInfo']` and configure
PagingPlugin's `zone` accordingly for new classic layouts.

## Filter configuration

Use `SearchPlugin` for full-text search, `FiltersPlugin` for fixed filters,
and `CompactFiltersPlugin` instead of `FiltersPlugin` when optional filters,
native dates, numbers, sliders, multiselects or custom controls are needed.
Do not install both filter plugins in the same instance: their filter commands
have the same names. Do not implement optional filter visibility in a consumer
or infer a field key from visible label text. Use the field key, `label`,
`placeholder`, `options`, `defaultValue` and `visibility` configuration.
An empty option can use `placeholder` for its display text without changing
its technical value. Supply translated strings through the existing grid
strings and owning plugin catalogs, including filter labels and option text.
The accessibility name must remain available after a value has been entered.

## Table styling in host pages

ModularGrid owns its table, row-group, row and cell borders. The table,
its direct row groups and rows have no borders. Header and body cells have
the same 1px solid #e2e2e2 bottom border, including the first data-row
separator. The class-based rules take precedence over ordinary host element
rules regardless of stylesheet load order. This includes the Base3Template default
black table borders. No host-specific stylesheet or `!important` override is
required. Ordinary tables outside the grid are unaffected.

For ClientStack deployments, maintain the development source
`dev/ModularGrid/src/styles/modulargrid.css` and its identical deployed copy
`assets/modulargrid/styles/modulargrid.css` together. The browser smoke test
checks generic host table styling in both stylesheet orders.

## Column header interaction

Column labels and the active sort hint start at the same left edge. With
`HeaderMenuPlugin`, the label toggles the configured default sort field and
clicking the sort hint reverses the currently active field without changing it.
The existing menu trigger remains a separate control.

The unused header surface is the native drag source (`grab` / `grabbing`);
there is no separate reorder handle. Buttons, links and other interactive
header controls cannot start a column drag. The resize handle retains its own
`col-resize` cursor and behavior. Utility columns and columns excluded by
`table.reorderableColumns: false` or `column.reorderable: false` cannot be moved.
Reordering stays within the effective pinned section.

Keyboard users can focus a reorderable header and use Left/Right arrow keys.
The existing HeaderMenuPlugin also offers adjacent-column moves without
requiring dragging, using the localized `moveColumn` label and the target
column name. All interaction methods execute the same `moveColumn` command.
Enable HeaderMenuPlugin on reorderable columns when a non-dragging pointer
alternative is required; the plain table view alone offers dragging and
keyboard reordering. Custom menu item callbacks must retain the move actions
if that alternative is required. No new settings or storage are introduced.

Browser smoke coverage includes header alignment, sort hint toggling, control
exclusion, keyboard focus, and menu and drag reordering. For a native pointer
check, drag the empty space beside the column label, then verify the header
moves, the labels still sort, and the menu and resize controls remain usable.

## Table zebra rows

The table view supports zebra row classes by default.

Visible data rows receive alternating classes:

- `mg-row-odd`
- `mg-row-even`

Inline detail rows receive matching classes:

- `mg-detail-row-odd`
- `mg-detail-row-even`

This keeps zebra styling stable even when grouped table sections insert additional non-data rows.

You can disable zebra classes per grid instance like this:

```javascript
const grid = new ModularGrid('#grid', {
	table: {
		zebraRows: false
	}
});
```

## Long text display strategies

Columns can define how text should be displayed across table, card and split-detail rendering.

Supported strategies:

- `wrap`
- `ellipsis`
- `nowrap`
- `clamp`

Example:

```javascript
const grid = new ModularGrid('#grid', {
	columns: [
		{
			key: 'notes',
			label: 'Notes',
			textDisplay: 'ellipsis'
		},
		{
			key: 'shortCode',
			label: 'Short code',
			textDisplay: 'nowrap'
		},
		{
			key: 'description',
			label: 'Description',
			textDisplay: {
				strategy: 'wrap'
			}
		},
		{
			key: 'summary',
			label: 'Summary',
			textDisplay: {
				strategy: 'clamp',
				lines: 3,
				expandable: true
			}
		}
	]
});
```

For ellipsis, the full value is exposed through the `title` attribute by default.

For clamp, the rendered text is limited to a configured number of lines and can optionally be expanded through a small view-level toggle. The expanded state is stored in the grid state instead of being handled only in the DOM.

## Async row detail

The row-detail plugin can now load detail content lazily after a row has been expanded.

This is useful when the main list should stay lightweight but the expanded detail view should render additional server-provided content.

Example:

```javascript
const grid = new ModularGrid('#grid', {
	plugins: [RowDetailPlugin],
	pluginOptions: {
		rowDetail: {
			rowIdKey: 'id',
			asyncDetail: {
				async load({ row }) {
					const response = await fetch('/detail-endpoint', {
						method: 'POST',
						headers: {
							'Content-Type': 'application/json'
						},
						body: JSON.stringify({
							id: row.id
						})
					});

					return response.json();
				}
			}
		}
	}
});
```

The plugin keeps the active row state in the shared grid state and stores per-row async detail cache entries with loading and error information.

For inspection of large contracts, use `cache: false` to discard inactive details and invalidate obsolete in-flight replies. `clearOnAppend: false` keeps the open detail while infinite scrolling appends records when `clearOnDataReload: true` is configured. The normal row click (or Enter/Space on a focused row) toggles the detail without a separate control. `createRowDetailSections(context, sections, label)` uses the active entry's section state for button navigation.

Opt in to native fullscreen using `fullscreen: { label, exitLabel, unavailableLabel, onError }` in rowDetail. Supply localized labels. The actual existing detail wrapper enters the browser Fullscreen API on a user gesture, with no dialog, backdrop or duplicate renderer. The wrapper fills the viewport edge to edge, retaining its normal internal detail padding. Its right-floating button toggles fullscreen; Escape is handled by the browser. The ordinary TableView renderer preserves the fullscreen DOM element during detail section changes, nested detail updates and appends. Fullscreen exits on row closure/change, data replacement or teardown; unsupported browser contexts disable the button rather than opening a substitute dialog. Existing configurations without the fullscreen option retain their layout. The development source and deployed assets must be identical.


## Grouping workbench demo

The grouping infinite ajax demo is intentionally isolated from the original infinite ajax service.

In that demo:

- the grid starts in the normal infinite-table mode
- grouping fields can be added and removed live through dedicated dropdown controls
- the same table keeps running with search, filters, export, selection and infinite loading
- grouped rows expose their matching entries through a child table in the async detail layer

This keeps the existing demos stable while still opening a practical path toward richer server-side grouping.

## Table column interaction baseline

In table view, hovering a visible header cell highlights the whole rendered column.

This includes:

- the hovered header cell
- the visible body cells that belong to the same column

Pinned cells keep their sticky behavior while still participating in the same hover state.

Open row-action menus are also raised above neighbouring table rows, so action dropdowns are not visually clipped by later-rendered row cells.

## Documentation

For continuation across chats, start with:

- `docs/README.md`
- `docs/CURRENT_STATUS.md`
- `docs/WORKING_RULES.md`
- `docs/architecture/CORE_CONTRACT.md`
- `docs/architecture/PLUGIN_API.md`
- `docs/architecture/LAYOUT_MODEL.md`
- `docs/todo/FEATURE_TODO.md`

## Important design rule

The core default layout is view-only.

Controls such as search, filters, grouping, paging, info bars, summaries, bulk actions, export buttons or extra tools must be added through:

- plugins
- named layout zones
- optional layout helpers

This keeps the core neutral and avoids hardcoded toolbar/footer structures.

### Export plugin boundary

`ExportPlugin` is a UI plugin. It collects exporter, data-scope and field selections and delegates the export through its configured `onExport` callback. It does not serialize the currently loaded browser rows itself. This keeps server-side paging, filtering, access control and complete-data exports under the owning application. See `docs/EXPORT_PLUGIN.md`.


### Standard administrative table presentation

Use `className: 'mg-admin-table-view'` on the existing `{ type: 'view', key: 'main' }` layout node for ordinary administration lists. The class owns the borderless scroll viewport with a fixed height of 540px (420px up to 900px viewport width), even for empty and short results. Use the existing CSS variables `--mg-table-max-height` and `--mg-table-max-height-narrow` only to preserve an intentional different height. The sticky header receives a subtle shadow when its table viewport is scrolled vertically; it is removed at the top. It does not change non-table layouts by default. Remove duplicate consumer frame and height rules when adopting it. Use the same top-zone contribution order as tool profiles (domain actions at 5, search at 10, reset at 20). Use ModularDialog `createStandardDialog` for record editors. Do not create another modal shell or focus lifecycle.

HeaderMenu sort options describe fields actually presented by that column, including fields combined in a cell renderer. Do not expose unrelated record fields or undisplayed aggregates; the server's allowed sort keys alone do not define the menu. Data sort actions precede clear sort, followed by pin/move/hide actions. The column, visibility and row menu triggers share the default ellipsis glyph and component-owned styling. Do not override it with three ASCII periods.

Column storage preserves only the user-editable order, width, visibility and pinning. It must not restore obsolete column labels, sort options, renderers or other definition metadata over current configuration.

### Standard control icons and column menus

Standard search, fixed and compact text/select filters, grouping, optional filter
picker, tree filters, page-size, reset, export, visibility and view-switching
controls render small Bootstrap Icons from the existing ClientStack icon set.
Decorative icons have `aria-hidden="true"`; controls retain text or an accessible
name. Search and text filters share an individual clear button inside their frame.
Clearing a text filter cancels that field's pending debounce, preserves other
fields and uses the existing grid command. Plugin commands run with the
installed plugin context so they access the same runtime timers as rendering
and destruction. Native inputs, selects and dates
retain their behavior. Checkbox and radio captions remain associated and visible.

`field.icon` and the search `icon` option may select a supported icon name
(or `false` to omit it). The exported `addControlIcon(button, name)` and
`createIconControl(inputOrSelect, name)` decorate existing domain controls.
Use these in layout contributions; do not create another button, icon font,
external asset request or click handler just to display an icon. The bundled
SVG paths are taken from ClientStack's Bootstrap Icons (MIT license).

Standard header menus begin directly with headings for data sorting and column
arrangement, compact icon-and-label actions and separators between groups.
Do not render a redundant generic Column menu title. Retain the translated
column-specific accessible name on the menu trigger.
Keep the existing per-column sort options and grid commands. Clear sort follows
the sort actions; hide follows arrangement. The rightmost visibility menu uses
`ColumnVisibilityPlugin` with `zone: ''` and `RowActionsPlugin`'s `headerMenu`
with a `columnVisibility` item and reset option, as in the profile lists.
For standard administrative lists all top zones are full-width stacked nodes;
contribute controls in order to the zone rather than nesting another toolbar
or creating a side-by-side zone layout.

### Standard data presentation and floating actions

Configure the shared cell renderers exported by `index.js` instead of recreating
pills and icons in display templates. `createCellLabel(text, { icon })` renders
a text value with a decorative Bootstrap icon. `createCellPill(text, { tone,
icon })` supports category chips and semantic tones. `createCellPills(values,
{ limit, emptyText, tone })` renders a collection. `createStatusPill(text,
status)` uses a technical status key and a separate localized label. Keep text
visible, use strong semantic colors for statuses, and leave normal rows neutral.
Shared behavior belongs in the grid or its existing plugins, not copied into
consumers; consistent configuration is the goal.

RowActionsPlugin uses the same compact menu-action styling as HeaderMenuPlugin.
Its three-dot triggers align at the right content edge of the header and data
cells, independently of the shared dropdown and ordinary host stylesheet load
order. The browser smoke test measures the rendered trigger positions with
both stylesheet orders and checks that floating actions still work.
The existing row action key determines common action icons; configure `icon`
explicitly for domain actions (`false` omits it). Both menus use the existing
floating dropdown implementation mounted outside the table scroll container.
Available viewport space, not table height, determines the menu placement and
maximum scroll height. Verify menus on short grids and near window edges.

## Automatic refresh of a bounded list

Install `AutoRefreshPlugin` for a periodically replaced snapshot, for example a log tail. It contributes pause/resume and manual reload controls to the existing toolbar and status/last-update information to the same footer as `InfoPlugin`.

```js
plugins: [AutoRefreshPlugin, InfoPlugin],
pluginOptions: {
	autoRefresh: { zone: 'toolbar', order: 5, statusZone: 'footerInfo', statusOrder: 30, interval: 3000, autoStart: true },
	info: { zone: 'footerInfo', order: 10 }
}
```

Use the normal adapter and data contract. The timer schedules the next request after completion (interval in milliseconds, minimum 1000). Manual reload and initial loading use the existing foreground operation. Automatic reload uses that operation with `silent: true`; an identical snapshot does not trigger a render. A changed ungrouped table without row details reconciles stable unique row IDs, retaining unchanged row nodes and scroll anchors. Without stable unique IDs, the existing table body renderer is used. Do not use this snapshot replacement plugin together with infinite append loading, which has a different data-window contract. Supply translated `autoRefreshPause`, `autoRefreshResume`, `autoRefreshReload`, `autoRefreshLive`, `autoRefreshPaused`, `autoRefreshUpdated`, `autoRefreshFailed` and `autoRefreshDenied` strings.

The plugin does not own a row cache or HTTP client. It defers applying successful background responses during open menus, active input editing, text selection or column resize/reorder. Hidden documents, pause and destruction cancel pending automatic reloads; foreground loads supersede old requests. The normal `AjaxAdapter` forwards an abort signal and provides HTTP error status. Transient background failures retain the last successful snapshot and show a failure status; HTTP 401/403 clears the data and stops automatic refresh. `setAutoRefresh` accepts a boolean. Use the existing lifecycle and call `grid.destroy()` when a containing tab unloads. Do not implement independent timers or a second table in consumers. The browser smoke test covers unchanged and changed snapshots, scroll anchors, cancellation, failure/recovery and permission withdrawal.

## Inline cell controls

Use the shared cell renderers for immediately editable values instead of writing another stepper or switch in a display:

```js
{
	key: 'priority', label: text.priority,
	render: (value, row) => createCellStepper(value, {
		min: 1, max: 10, label: text.priority,
		decrementLabel: text.decrease, incrementLabel: text.increase,
		focusKey: 'priority-' + row.id,
		onChange: next => savePriority(row, next)
	})
},
{
	key: 'active', label: text.active,
	render: (value, row) => createCellSwitch(value, {
		label: text.active, focusKey: 'active-' + row.id,
		onChange: next => saveActive(row, next)
	})
}
```

Both exports are controlled renderers: the integer or boolean comes from the current grid row. The asynchronous `onChange(nextValue)` requests a change, suppresses repeated activation of the same control while pending, and leaves the confirmed value visible until the consumer updates the grid state or reloads confirmed data. Domain callbacks must handle their own errors, authorization and persistence; the shared controls never send a request. `disabled: true` prevents edits; the stepper disables actions at its integer bounds. Supply localized accessible labels including row context and stable, selector-safe `focusKey` values. The stepper uses 28px native minus/plus buttons with the existing Bootstrap Icons, and the switch uses a native checkbox with `role="switch"`, a 44x24px track and visible keyboard focus. The browser smoke test verifies bounds, pending state and controlled values. The BASE3 Jobs display is the reference consumer.

### Local filters and switch colors

With the local data pipeline, configure a field's `match` as `equals` (exact scalar comparison), `includes` (exact array member), or `contains` (case-insensitive textual substring). Both existing filter plugins support these operators; omitted `match` leaves the existing state-only behavior unchanged. All configured filters combine with search, sort and paging through the core. Server mode is unaffected. Reset cancels pending filter changes. The view only appends rows when the entire retained prefix is unchanged. Switches use green `#167347` when on, neutral grey `#94949b` when off, and lighter grey `#d4d4d8` while a write is pending.

## Shared dropdowns

ModularGrid's `src/utils/dropdown.js` owns only the grid-specific reopening state.
Menu geometry, DOM mounting, keyboard interaction and common action styles are
provided by ClientStack's sibling `ModularDropdown` library. The public module
and stylesheet import it by relative URL; demos and the smoke test use the
published asset layout. Develop in `src/` and deploy unchanged to
`ClientStack/assets/modulargrid/`. Publish `assets/modulardropdown/` next to it.
Do not add a second menu implementation.
