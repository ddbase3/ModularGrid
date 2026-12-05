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

Use any static web server from the project root.

Example with Python:

```bash
python3 -m http.server 8000
```

Then open for example:

- `http://localhost:8000/demos/basic-array/`
- `http://localhost:8000/demos/card-view/`
- `http://localhost:8000/demos/extended-ajax/`
- `http://localhost:8000/demos/infinite-ajax/`
- `http://localhost:8000/demos/grouping-infinite-ajax/`
- `http://localhost:8000/tests/browser-smoke/`

## CSS isolation in host pages

ModularGrid applies its `border-box` sizing only to its generated layout nodes,
their descendants and its dropdown menus. This includes custom root layouts
without `mg-layout-root` and floating menus mounted directly under `body`.
The stylesheet must not reset the box model of unrelated host elements, such as
Base3Template header buttons. The scoped `:where()` selectors preserve the
original zero specificity so existing component-specific overrides still work.
The browser smoke test verifies host button geometry and grid sizing in both
stylesheet orders, including the detached dropdown sizing after opening.

## Table styling in host pages

ModularGrid owns its table and cell borders. The table has no outer border, and
header and body cells have only their existing bottom borders. The class-based
rules take precedence over ordinary host `table`, `th` and `td` element rules
regardless of stylesheet load order. This includes the Base3Template default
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

