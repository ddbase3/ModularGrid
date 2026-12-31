import { appendContent, clearElement, createElement } from '../utils/dom.js';
import {
	createRowDetailContent,
	getActiveDetailStateSignature,
	getActiveDetailRowId,
	getRowDetailRowId,
	isDetailRowActive,
	resolveRowDetailOptions
} from '../utils/rowDetail.js';
import { computeSummaryMetric, formatSummaryMetric } from '../utils/summary.js';
import { wrapTextDisplayContent } from '../utils/textDisplay.js';
import { canReorderColumns, getAdjacentReorderTarget, isReorderableColumn, isUtilityColumn, resolveEffectivePinnedSide } from '../utils/columnPinning.js';

const tableViewStateMap = new WeakMap();

function isInteractiveTarget(target) {
	return target instanceof Element && !!target.closest('a, button, input, select, textarea, label, summary, details');
}

function resolveGroupingOptions(grid) {
	return {
		stateKey: 'grouping',
		label: grid.getString('group'),
		showCount: true,
		summary: {
			enabled: true,
			metrics: []
		},
		fields: [],
		...grid.options.pluginOptions?.grouping
	};
}

function resolveTableOptions(grid) {
	return {
		zebraRows: true,
		resizableColumns: true,
		reorderableColumns: true,
		columnResizeMinWidth: 80,
		...grid.options.table
	};
}

function getGroupingState(grid, options) {
	const state = grid.store.peek();
	return state[options.stateKey] || {
		key: ''
	};
}

function findGroupingField(options, key) {
	return (options.fields || []).find((field) => field?.key === key) || null;
}

function buildGroups(rows, key) {
	const groups = new Map();

	rows.forEach((row) => {
		const value = row?.[key] ?? null;
		const signature = `${typeof value}:${String(value)}`;

		if (!groups.has(signature)) {
			groups.set(signature, {
				value,
				rows: []
			});
		}

		groups.get(signature).rows.push(row);
	});

	return Array.from(groups.values());
}

function formatGroupValue(field, value, grid) {
	if (typeof field?.valueFormatter === 'function') {
		return field.valueFormatter(value);
	}

	if (value === null || value === undefined || value === '') {
		return '—';
	}

	if (value === true) {
		return grid.getString('yesLabel');
	}

	if (value === false) {
		return grid.getString('noLabel');
	}

	return String(value);
}

function createGroupHeaderRow(renderColumns, field, value, rowCount, options, grid) {
	const tr = createElement('tr', 'mg-group-row');
	const td = createElement('td', 'mg-group-cell');
	const content = createElement('div', 'mg-group-header');
	const main = createElement('div', 'mg-group-title');
	const meta = createElement('div', 'mg-group-meta');

	td.colSpan = Math.max(renderColumns.length, 1);

	main.textContent = `${field?.label || options.label}: ${formatGroupValue(field, value, grid)}`;

	if (options.showCount !== false) {
		meta.textContent = grid.getString(rowCount === 1 ? 'groupRowCount' : 'groupRowCountPlural', { count: rowCount });
		content.appendChild(main);
		content.appendChild(meta);
	}
	else {
		content.appendChild(main);
	}

	td.appendChild(content);
	tr.appendChild(td);

	return tr;
}

function createGroupSummaryRow(renderColumns, groupRows, groupingOptions, grid) {
	const metrics = groupingOptions.summary?.metrics || [];

	if (!Array.isArray(metrics) || metrics.length === 0 || groupingOptions.summary?.enabled === false) {
		return null;
	}

	const tr = createElement('tr', 'mg-group-summary-row');
	const td = createElement('td', 'mg-group-summary-cell');
	const content = createElement('div', 'mg-inline-buttons mg-group-summary');

	td.colSpan = Math.max(renderColumns.length, 1);

	metrics.forEach((metric, index) => {
		const item = createElement('div', 'mg-summary-item');
		const label = metric.label || metric.key || grid.getString('metric', { index: index + 1 });
		const value = computeSummaryMetric(metric, groupRows);
		const formattedValue = formatSummaryMetric(metric, value, groupRows);

		item.textContent = `${label}: ${formattedValue}`;
		content.appendChild(item);
	});

	td.appendChild(content);
	tr.appendChild(td);

	return tr;
}

function getZebraClassNames(rowNumber, tableOptions) {
	if (tableOptions.zebraRows === false) {
		return {
			rowClassName: '',
			detailRowClassName: ''
		};
	}

	const parity = rowNumber % 2 === 0 ? 'even' : 'odd';

	return {
		rowClassName: `mg-row-${parity}`,
		detailRowClassName: `mg-detail-row-${parity}`
	};
}

function getMeasuredWidth(cell) {
	if (!(cell instanceof HTMLElement)) {
		return 0;
	}

	return Math.ceil(cell.getBoundingClientRect().width || cell.offsetWidth || 0);
}

function formatCssSize(value) {
	if (value === null || value === undefined || value === '') {
		return '';
	}

	if (typeof value === 'number') {
		return `${value}px`;
	}

	return String(value).trim();
}

function applyColumnSizeStyles(element, column) {
	if (!(element instanceof HTMLElement) || !column) {
		return;
	}

	const width = formatCssSize(column.width);
	const minWidth = formatCssSize(column.minWidth);
	const maxWidth = formatCssSize(column.maxWidth);

	if (width) {
		element.style.width = width;

		if (!minWidth) {
			element.style.minWidth = width;
		}
	}

	if (minWidth) {
		element.style.minWidth = minWidth;
	}

	if (maxWidth) {
		element.style.maxWidth = maxWidth;
	}
}

function applyLiveColumnWidth(table, columnIndex, width) {
	table.querySelectorAll(`[data-mg-column-index="${columnIndex}"]`).forEach((cell) => {
		if (!(cell instanceof HTMLElement)) {
			return;
		}

		cell.style.width = `${width}px`;
		cell.style.minWidth = `${width}px`;
	});
}

function parsePixelValue(value, fallback = 0) {
	const normalized = String(value || '').trim();

	if (!normalized || normalized === 'none' || normalized === 'normal' || normalized === 'auto') {
		return fallback;
	}

	const parsed = Number.parseFloat(normalized);

	if (!Number.isFinite(parsed)) {
		return fallback;
	}

	return parsed;
}

function isResizableColumn(column, tableOptions) {
	if (tableOptions.resizableColumns === false) {
		return false;
	}

	if (!column || column.resizable === false) {
		return false;
	}

	if (isUtilityColumn(column)) {
		return false;
	}

	return true;
}

function hasExplicitCssSize(value) {
	return value !== null && value !== undefined && String(value).trim() !== '';
}

function resolveResizeMinWidth(column, tableOptions, computedStyle) {
	const fallbackMinWidth = Math.max(1, Number(tableOptions.columnResizeMinWidth) || 0);

	if (hasExplicitCssSize(column?.minWidth)) {
		return Math.max(
			fallbackMinWidth,
			parsePixelValue(computedStyle.minWidth, fallbackMinWidth)
		);
	}

	return fallbackMinWidth;
}

function resolveResizeMaxWidth(column, computedStyle) {
	if (hasExplicitCssSize(column?.maxWidth)) {
		return parsePixelValue(computedStyle.maxWidth, Infinity);
	}

	return Infinity;
}

function createResizeHandle(th, table, grid, column, columnIndex, renderColumns, tableOptions) {
	const handle = createElement('button', 'mg-column-resize-handle');
	handle.type = 'button';
	handle.setAttribute('aria-label', grid.getString('resizeColumn', { column: column.label || column.key }));

	handle.addEventListener('mousedown', (event) => {
		event.preventDefault();
		event.stopPropagation();

		const startX = event.clientX;
		const startWidth = getMeasuredWidth(th);
		const computedStyle = window.getComputedStyle(th);
		const minWidth = resolveResizeMinWidth(column, tableOptions, computedStyle);
		const maxWidth = resolveResizeMaxWidth(column, computedStyle);
		let currentWidth = startWidth;

		const onMouseMove = (moveEvent) => {
			const delta = moveEvent.clientX - startX;
			const unclampedWidth = startWidth + delta;
			const nextWidth = Math.max(minWidth, Math.min(unclampedWidth, maxWidth));

			currentWidth = Math.round(nextWidth);
			applyLiveColumnWidth(table, columnIndex, currentWidth);
			applyPinnedColumnStyles(table, renderColumns);
		};

		const onMouseUp = () => {
			window.removeEventListener('mousemove', onMouseMove);
			window.removeEventListener('mouseup', onMouseUp);
			document.body.classList.remove('mg-column-resizing');

			grid.execute('setColumnWidth', {
				key: column.key,
				width: currentWidth
			});
		};

		document.body.classList.add('mg-column-resizing');
		window.addEventListener('mousemove', onMouseMove);
		window.addEventListener('mouseup', onMouseUp);
	});

	return handle;
}

function applyPinnedColumnStyles(table, renderColumns) {
	const headerCells = Array.from(table.querySelectorAll('thead tr:first-child > [data-mg-column-index]'));

	if (headerCells.length === 0) {
		return;
	}

	const pinnedColumns = renderColumns
		.map((column, index) => {
			return {
				column,
				index,
				side: resolveEffectivePinnedSide(column),
				width: getMeasuredWidth(headerCells[index])
			};
		})
		.filter((entry) => entry.side !== '');

	const leftPinned = pinnedColumns.filter((entry) => entry.side === 'left');
	const rightPinned = pinnedColumns.filter((entry) => entry.side === 'right');

	let leftOffset = 0;
	leftPinned.forEach((entry) => {
		entry.offset = leftOffset;
		leftOffset += entry.width;
	});

	let rightOffset = 0;
	rightPinned.slice().reverse().forEach((entry) => {
		entry.offset = rightOffset;
		rightOffset += entry.width;
	});

	const lastLeftPinnedIndex = leftPinned.length > 0 ? leftPinned[leftPinned.length - 1].index : -1;
	const firstRightPinnedIndex = rightPinned.length > 0 ? rightPinned[0].index : -1;

	pinnedColumns.forEach((entry) => {
		const cells = table.querySelectorAll(`[data-mg-column-index="${entry.index}"]`);

		cells.forEach((cell) => {
			if (!(cell instanceof HTMLElement)) {
				return;
			}

			cell.classList.add('mg-cell-pinned', `mg-cell-pinned-${entry.side}`);

			if (entry.side === 'left') {
				cell.style.left = `${entry.offset}px`;
			}
			else {
				cell.style.right = `${entry.offset}px`;
			}

			if (entry.index === lastLeftPinnedIndex && entry.side === 'left') {
				cell.classList.add('mg-cell-pinned-shadow-right');
			}

			if (entry.index === firstRightPinnedIndex && entry.side === 'right') {
				cell.classList.add('mg-cell-pinned-shadow-left');
			}
		});
	});
}

function setColumnHoverState(table, columnIndex, isActive) {
	table.querySelectorAll(`[data-mg-column-index="${columnIndex}"]`).forEach((cell) => {
		if (!(cell instanceof HTMLElement)) {
			return;
		}

		cell.classList.toggle('mg-column-hover', isActive === true);
	});
}

function resolveRowIdentity(row, rowDetailOptions, index) {
	const explicitRowIdKey = rowDetailOptions?.rowIdKey;

	if (explicitRowIdKey && row && row[explicitRowIdKey] !== undefined && row[explicitRowIdKey] !== null) {
		return `${explicitRowIdKey}:${String(row[explicitRowIdKey])}`;
	}

	if (row && row.id !== undefined && row.id !== null) {
		return `id:${String(row.id)}`;
	}

	return `index:${index}`;
}

function buildRowIdentityList(rows, rowDetailOptions) {
	return rows.map((row, index) => {
		return resolveRowIdentity(row, rowDetailOptions, index);
	});
}

function buildActiveDetailIdentityList(rows, grid, rowDetailOptions) {
	return rows
		.map((row, index) => {
			if (!isDetailRowActive(row, grid, rowDetailOptions)) {
				return null;
			}

			return resolveRowIdentity(row, rowDetailOptions, index);
		})
		.filter(Boolean);
}

function buildHeaderStateSignature(viewModel) {
	return JSON.stringify({
		sortKey: viewModel.sortKey || '',
		sortDirection: viewModel.sortDirection || 'asc'
	});
}

function buildTextDisplaySignature(grid) {
	return JSON.stringify(grid.store.peek().textDisplay?.expanded || {});
}

function buildSelectionSignature(grid) {
	return JSON.stringify(grid.store.peek().selection?.selectedRowIds || []);
}

function haveEqualArrays(a, b) {
	if (!Array.isArray(a) || !Array.isArray(b)) {
		return false;
	}

	if (a.length !== b.length) {
		return false;
	}

	for (let index = 0; index < a.length; index += 1) {
		if (a[index] !== b[index]) {
			return false;
		}
	}

	return true;
}

function hasMatchingPrefix(previousValues, nextValues) {
	if (!Array.isArray(previousValues) || !Array.isArray(nextValues)) {
		return false;
	}

	if (previousValues.length > nextValues.length) {
		return false;
	}

	for (let index = 0; index < previousValues.length; index += 1) {
		if (previousValues[index] !== nextValues[index]) {
			return false;
		}
	}

	return true;
}

function buildRenderSignature(renderColumns, groupingKey, tableOptions) {
	return JSON.stringify({
		groupingKey: groupingKey || '',
		zebraRows: tableOptions.zebraRows !== false,
		columns: renderColumns.map((column) => {
			return {
				key: column.key,
				width: column.width ?? null,
				minWidth: column.minWidth ?? null,
				maxWidth: column.maxWidth ?? null,
				pinned: resolveEffectivePinnedSide(column),
				resizable: column.resizable !== false,
				reorderable: column.reorderable !== false,
				visible: column.visible !== false
			};
		})
	});
}

function isStateAttachedToContainer(state, container) {
	if (!state) {
		return false;
	}

	if (!(state.scroll instanceof HTMLElement)) {
		return false;
	}

	if (!container.contains(state.scroll)) {
		return false;
	}

	if (state.table instanceof HTMLElement && state.tbody instanceof HTMLElement) {
		return state.scroll.contains(state.table)
			&& state.table.contains(state.tbody);
	}

	return true;
}

function canReuseDuringLoadingMore(state, renderSignature, rowIdentities, groupingKey, viewModel, detailStateSignature, textDisplaySignature, selectionSignature) {
	if (!state || state.mode !== 'data') {
		return false;
	}

	if (groupingKey) {
		return false;
	}

	if (viewModel.loadingMore !== true) {
		return false;
	}

	if (state.renderSignature !== renderSignature) {
		return false;
	}

	if (state.detailStateSignature !== detailStateSignature) {
		return false;
	}

	if (state.textDisplaySignature !== textDisplaySignature) {
		return false;
	}

	if (state.selectionSignature !== selectionSignature) {
		return false;
	}

	if (state.rowIdentities.length !== rowIdentities.length) {
		return false;
	}

	return haveEqualArrays(state.rowIdentities, rowIdentities);
}

function canAppendRows(state, renderSignature, rowIdentities, activeDetailIdentities, groupingKey, viewModel, detailStateSignature, textDisplaySignature, selectionSignature) {
	if (!state || state.mode !== 'data') {
		return false;
	}

	if (groupingKey) {
		return false;
	}

	if (viewModel.loading || viewModel.error || viewModel.loadingMore === true) {
		return false;
	}

	if (state.renderSignature !== renderSignature) {
		return false;
	}

	if (state.detailStateSignature !== detailStateSignature) {
		return false;
	}

	if (state.textDisplaySignature !== textDisplaySignature) {
		return false;
	}

	if (state.selectionSignature !== selectionSignature) {
		return false;
	}

	if (!haveEqualArrays(state.activeDetailIdentities, activeDetailIdentities)) {
		return false;
	}

	if (rowIdentities.length <= state.rowIdentities.length) {
		return false;
	}

	return hasMatchingPrefix(state.rowIdentities, rowIdentities)
		&& state.rows?.length === state.rowIdentities.length
		&& state.rows.every((row, index) => JSON.stringify(row) === JSON.stringify(viewModel.rows[index]));
}

function canRefreshBodyOnly(state, renderSignature, rowIdentities, groupingKey, headerStateSignature, viewModel) {
	if (!state || state.mode !== 'data') {
		return false;
	}

	if (viewModel.loading || viewModel.error || viewModel.loadingMore === true) {
		return false;
	}

	if (state.renderSignature !== renderSignature) {
		return false;
	}

	if (state.groupingKey !== groupingKey) {
		return false;
	}

	if (state.headerStateSignature !== headerStateSignature) {
		return false;
	}

	return haveEqualArrays(state.rowIdentities, rowIdentities);
}

function shouldRefreshBodyOnly(previousState, activeDetailIdentities, detailStateSignature, textDisplaySignature, selectionSignature) {
	if (!previousState) {
		return false;
	}

	if (!haveEqualArrays(previousState.activeDetailIdentities, activeDetailIdentities)) {
		return true;
	}

	if (previousState.detailStateSignature !== detailStateSignature) {
		return true;
	}

	if (previousState.textDisplaySignature !== textDisplaySignature) {
		return true;
	}

	if (previousState.selectionSignature !== selectionSignature) {
		return true;
	}

	return false;
}

function applyRowDetailPresentationClasses(detailWrapper, presentation) {
	if (!(detailWrapper instanceof HTMLElement) || !presentation) {
		return;
	}

	const level = Math.max(1, Number(presentation.level) || 1);
	const status = presentation.status || 'loaded';

	detailWrapper.classList.add(`mg-row-detail-level-${level}`);
	detailWrapper.classList.add(`mg-row-detail-${status}`);
}

function appendDataRow(tbody, row, grid, viewModel, renderColumns, rowDetailOptions, tableOptions, rowNumber, retainedDetail = null) {
	const rowId = getRowDetailRowId(row, rowDetailOptions);
	const canToggleDetail = rowDetailOptions.enabled !== false && rowDetailOptions.renderInTable !== false && rowDetailOptions.toggleOnRowClick !== false && rowId !== null;
	const isActiveDetailRow = rowDetailOptions.enabled !== false && rowDetailOptions.renderInTable !== false && isDetailRowActive(row, grid, rowDetailOptions);
	const hasExternalRowClick = typeof grid.options.onRowClick === 'function';
	const zebraClassNames = getZebraClassNames(rowNumber, tableOptions);
	const detailTogglePayload = {
		rowId,
		row,
		viewModel,
		level: Number(rowDetailOptions.level) || 1
	};

	const tr = createElement('tr', 'mg-row');

	if (zebraClassNames.rowClassName) {
		tr.classList.add(zebraClassNames.rowClassName);
	}

	if (canToggleDetail || hasExternalRowClick) {
		tr.classList.add('mg-row-clickable');

		tr.addEventListener('click', (event) => {
			if (isInteractiveTarget(event.target)) {
				return;
			}

			if (canToggleDetail) {
				grid.execute('toggleDetailRow', detailTogglePayload);
			}

			if (hasExternalRowClick) {
				grid.options.onRowClick(row, grid);
			}
		});
	}

	if (canToggleDetail) {
		// The existing row-click action is also keyboard-operable; no extra expander.
		tr.tabIndex = 0;
		tr.dataset.mgFocusKey = 'row-detail-' + encodeURIComponent(String(rowId));
		tr.setAttribute('aria-expanded', String(isActiveDetailRow));
		tr.setAttribute('aria-keyshortcuts', 'Enter Space');
		tr.addEventListener('keydown', event => {
			if (event.target !== tr || !['Enter', ' '].includes(event.key)) return;
			event.preventDefault();
			tr.click();
		});
	}

	if (isActiveDetailRow) {
		tr.classList.add('mg-row-active');
	}

	renderColumns.forEach((column, index) => {
		const td = createElement('td', 'mg-cell');
		const content = grid.renderCellContent(row, column);
		const displayContent = wrapTextDisplayContent(content, grid, column, row, 'mg-cell-text-display');

		td.dataset.mgColumnIndex = String(index);
		td.dataset.mgColumnKey = column.key;
		applyColumnSizeStyles(td, column);
		appendContent(td, displayContent);
		tr.appendChild(td);
	});

	tbody.appendChild(tr);

	if (isActiveDetailRow) {
		const detailPresentation = createRowDetailContent(row, grid, viewModel, renderColumns, rowDetailOptions);

		if (detailPresentation?.content) {
			const retained = retainedDetail?.rowId === rowId ? retainedDetail : null;
			const detailRow = retained?.row || createElement('tr', 'mg-detail-row');
			const detailCell = retained?.wrapper.parentElement || createElement('td', 'mg-detail-cell');
			const detailWrapper = retained?.wrapper || createElement('div', 'mg-row-detail');

			detailRow.className = 'mg-detail-row';
			detailWrapper.className = 'mg-row-detail';
			detailWrapper.dataset.mgDetailRowId = String(rowId);
			if (zebraClassNames.detailRowClassName) {
				detailRow.classList.add(zebraClassNames.detailRowClassName);
			}

			detailCell.colSpan = Math.max(renderColumns.length, 1);
			applyRowDetailPresentationClasses(detailWrapper, detailPresentation);
			clearElement(detailWrapper);
			appendContent(detailWrapper, detailPresentation.content);
			if (retained) {
				// Removing or moving the actual fullscreen node would exit fullscreen.
				tbody.appendChild(retained.marker);
			}
			else {
				detailCell.appendChild(detailWrapper);
				detailRow.appendChild(detailCell);
				tbody.appendChild(detailRow);
			}
			if (rowDetailOptions.fullscreen) grid.execute('mountRowDetail', { row, rowId, wrapper: detailWrapper });
		}
	}
}

function getFullscreenDetail(tbody, grid, viewModel, options) {
	if (!options.fullscreen || !tbody) return null;
	const wrapper = document.fullscreenElement;
	const row = wrapper?.closest('.mg-detail-row');
	const rowId = getActiveDetailRowId(grid, options);
	if (!wrapper?.classList.contains('mg-row-detail') || row?.parentNode !== tbody
		|| rowId === null || wrapper.dataset.mgDetailRowId !== String(rowId)
		|| !viewModel.rows.some(item => getRowDetailRowId(item, options) === rowId)) return null;
	return { rowId, row, wrapper };
}

function renderBodyIntoTbody(tbody, grid, viewModel, renderColumns, rowDetailOptions, tableOptions, groupingOptions, groupingKey) {
	const retained = getFullscreenDetail(tbody, grid, viewModel, rowDetailOptions);
	const target = retained ? document.createDocumentFragment() : tbody;
	if (retained) {
		retained.marker = document.createComment('row detail');
		for (const node of Array.from(tbody.childNodes)) {
			if (node !== retained.row) node.remove();
		}
	}
	else {
		clearElement(tbody);
	}

	let visualRowNumber = 0;

	const appendNumberedDataRow = (row) => {
		visualRowNumber += 1;

		appendDataRow(
			target,
			row,
			grid,
			viewModel,
			renderColumns,
			rowDetailOptions,
			tableOptions,
			visualRowNumber,
			retained
		);
	};

	if (viewModel.rows.length === 0) {
		const emptyRow = createElement('tr', 'mg-empty-row');
		const emptyCell = createElement('td', 'mg-empty-cell');
		emptyCell.colSpan = Math.max(renderColumns.length, 1);
		emptyCell.textContent = grid.getString('noRows');
		emptyRow.appendChild(emptyCell);
		target.appendChild(emptyRow);

		return {
			visualRowNumber
		};
	}

	const groupingField = groupingKey ? findGroupingField(groupingOptions, groupingKey) : null;

	if (groupingKey && groupingField) {
		const groups = buildGroups(viewModel.rows, groupingKey);

		groups.forEach((group) => {
			target.appendChild(
				createGroupHeaderRow(
					renderColumns,
					groupingField,
					group.value,
					group.rows.length,
					groupingOptions,
					grid
				)
			);

			group.rows.forEach((row) => {
				appendNumberedDataRow(row);
			});

			const summaryRow = createGroupSummaryRow(renderColumns, group.rows, groupingOptions, grid);

			if (summaryRow) {
				target.appendChild(summaryRow);
			}
		});
	}
	else {
		viewModel.rows.forEach((row) => {
			appendNumberedDataRow(row);
		});
	}

	if (retained) {
		// Same normal row renderer, same detail element; replace only its siblings.
		if (!target.contains(retained.marker)) retained.row.remove();
		let beforeDetail = retained.row.parentNode === tbody;
		for (const node of Array.from(target.childNodes)) {
			if (node === retained.marker) {
				beforeDetail = false;
				continue;
			}
			tbody.insertBefore(node, beforeDetail ? retained.row : null);
		}
	}

	return {
		visualRowNumber
	};
}

// Reconcile a bounded refreshed snapshot using the already rendered row nodes.
// A stable, unique domain identity is mandatory for node reuse.
function reconcileRefreshedBody(state, grid, viewModel, renderColumns, rowDetailOptions, tableOptions, groupingOptions) {
	const rows = viewModel.rows;
	const previousRows = state.rows || [];
	const previousNodes = Array.from(state.tbody.querySelectorAll(':scope > .mg-row'));
	const oldIds = state.rowIdentities;
	const newIds = buildRowIdentityList(rows, rowDetailOptions);
	const stable = previousRows.length === previousNodes.length
		&& oldIds.length === previousRows.length
		&& new Set(oldIds).size === oldIds.length && new Set(newIds).size === newIds.length
		&& [...oldIds, ...newIds].every(id => !id.startsWith('index:'));
	const scroll = state.scroll;
	const scrollTop = scroll.scrollTop;
	const overflowAnchor = scroll.style.overflowAnchor;
	scroll.style.overflowAnchor = 'none';
	let anchor = null;
	let anchorTop = 0;
	let bodyState;
	try {
		if (!stable || rows.length === 0) {
			// The ordinary body renderer remains authoritative for unkeyed rows and empty lists.
			bodyState = renderBodyIntoTbody(state.tbody, grid, viewModel, renderColumns, rowDetailOptions, tableOptions, groupingOptions, '');
		} else {
			const retained = new Set(newIds);
			const old = new Map(oldIds.map((id, index) => [id, { row: previousRows[index], node: previousNodes[index] }]));
			if (scrollTop > 0) {
				const top = scroll.getBoundingClientRect().top + (state.table.tHead?.getBoundingClientRect().height || 0);
				const index = previousNodes.findIndex((node, i) => retained.has(oldIds[i]) && node.getBoundingClientRect().bottom > top);
				if (index !== -1) {
					anchor = previousNodes[index];
					anchorTop = anchor.getBoundingClientRect().top;
				}
			}
			state.tbody.querySelectorAll(':scope > .mg-empty-row').forEach(node => node.remove());
			old.forEach(({ node }, id) => { if (!retained.has(id)) node.remove(); });
			rows.forEach((row, index) => {
				const prior = old.get(newIds[index]);
				let node = prior?.node;
				if (!prior || JSON.stringify(prior.row) !== JSON.stringify(row)) {
					appendDataRow(state.tbody, row, grid, viewModel, renderColumns, rowDetailOptions, tableOptions, index + 1);
					const replacement = state.tbody.lastElementChild;
					if (anchor === node) anchor = replacement;
					node?.remove();
					node = replacement;
				}
				node.classList.remove('mg-row-even', 'mg-row-odd');
				const zebra = getZebraClassNames(index + 1, tableOptions).rowClassName;
				if (zebra) node.classList.add(zebra);
				const current = state.tbody.children[index];
				if (current !== node) state.tbody.insertBefore(node, current || null);
			});
			bodyState = { visualRowNumber: rows.length };
		}
		if (scrollTop === 0) {
			scroll.scrollTop = 0;
		} else if (anchor?.isConnected) {
			scroll.scrollTop += anchor.getBoundingClientRect().top - anchorTop;
		} else {
			scroll.scrollTop = scrollTop;
		}
	} finally {
		scroll.style.overflowAnchor = overflowAnchor;
	}
	return bodyState;
}

function createLoadingOverlay(grid) {
	const overlay = createElement('div', 'mg-state mg-state-loading mg-table-loading-overlay');
	overlay.textContent = grid.getString('loading');
	overlay.style.position = 'absolute';
	overlay.style.inset = '0';
	overlay.style.display = 'flex';
	overlay.style.alignItems = 'center';
	overlay.style.justifyContent = 'center';
	overlay.style.pointerEvents = 'none';
	overlay.style.background = 'rgba(255, 255, 255, 0.72)';
	overlay.style.backdropFilter = 'blur(1px)';
	overlay.style.zIndex = '40';

	return overlay;
}

function getMountedTableState(container) {
	if (!(container instanceof HTMLElement)) {
		return null;
	}

	const scroll = container.querySelector('.mg-table-scroll');

	if (!(scroll instanceof HTMLElement)) {
		return null;
	}

	const table = scroll.querySelector('.mg-table');
	const tbody = table instanceof HTMLTableElement
		? table.querySelector('tbody')
		: null;
	const overlay = scroll.querySelector('.mg-table-loading-overlay');

	return {
		scroll,
		table: table instanceof HTMLTableElement ? table : null,
		tbody: tbody instanceof HTMLElement ? tbody : null,
		loadingOverlay: overlay instanceof HTMLElement ? overlay : null
	};
}

function clearLoadingPresentation(state) {
	if (!(state?.scroll instanceof HTMLElement)) {
		return;
	}

	if (state.loadingOverlay instanceof HTMLElement && state.loadingOverlay.parentNode) {
		state.loadingOverlay.parentNode.removeChild(state.loadingOverlay);
	}
}

function renderStableLoadingState(container, previousState, preservedDimensions = {}, grid) {
	const mountedState = getMountedTableState(container);
	const activeState = mountedState || previousState || null;
	const height = Math.max(0, Number(preservedDimensions.height) || 0);
	const minHeight = Math.max(0, Number(preservedDimensions.minHeight) || 0);

	if (activeState?.scroll instanceof HTMLElement) {
		const scroll = activeState.scroll;
		let overlay = activeState.loadingOverlay;

		scroll.style.position = 'relative';

		if (!(overlay instanceof HTMLElement) || !scroll.contains(overlay)) {
			overlay = createLoadingOverlay(grid);
			scroll.appendChild(overlay);
		}

		return {
			...(previousState || {}),
			...activeState,
			mode: 'loading',
			loadingOverlay: overlay,
			preservedDimensions: {
				height,
				minHeight
			}
		};
	}

	clearElement(container);

	const scroll = createElement('div', 'mg-table-scroll');
	const scrollInner = createElement('div', 'mg-table-scroll-inner');
	const loadingBox = createElement('div', 'mg-state mg-state-loading');

	if (height > 0) {
		scroll.style.height = `${height}px`;
		scroll.style.minHeight = `${height}px`;
		scroll.style.maxHeight = `${height}px`;
	}

	if (minHeight > 0) {
		scrollInner.style.minHeight = `${minHeight}px`;
	}

	loadingBox.textContent = grid.getString('loading');
	loadingBox.style.width = '100%';
	loadingBox.style.minHeight = minHeight > 0 ? `${minHeight}px` : '100%';
	loadingBox.style.height = minHeight > 0 ? `${minHeight}px` : '100%';
	loadingBox.style.display = 'flex';
	loadingBox.style.alignItems = 'center';
	loadingBox.style.justifyContent = 'center';

	scrollInner.appendChild(loadingBox);
	scroll.appendChild(scrollInner);
	container.appendChild(scroll);

	return {
		mode: 'loading',
		scroll,
		preservedDimensions: {
			height,
			minHeight
		}
	};
}

function getPreservedScrollDimensions(previousState, container) {
	const mountedState = getMountedTableState(container);
	const scroll = mountedState?.scroll instanceof HTMLElement
		? mountedState.scroll
		: previousState?.scroll instanceof HTMLElement
			? previousState.scroll
			: null;

	if (!(scroll instanceof HTMLElement)) {
		return {
			height: 0,
			minHeight: 0
		};
	}

	const rect = scroll.getBoundingClientRect();
	const height = Math.round(scroll.clientHeight || rect.height || scroll.offsetHeight || 0);
	const minHeight = Math.max(
		height,
		Math.round(scroll.scrollHeight || 0),
		Math.round(scroll.firstElementChild?.getBoundingClientRect?.().height || 0),
		Math.round(scroll.firstElementChild?.scrollHeight || 0)
	);

	return {
		height,
		minHeight
	};
}

function storeTableViewState(container, state) {
	tableViewStateMap.set(container, state);
}

function clearTableViewState(container) {
	tableViewStateMap.delete(container);
}

export class TableView {
	render(container, grid, viewModel) {
		let previousState = tableViewStateMap.get(container) || null;

		if (previousState && !isStateAttachedToContainer(previousState, container)) {
			clearTableViewState(container);
			previousState = null;
		}

		const renderColumns = (viewModel.renderColumns || viewModel.columns || []).filter((column) => column.visible !== false);
		const rowDetailOptions = resolveRowDetailOptions(grid);
		const tableOptions = resolveTableOptions(grid);
		const groupingOptions = resolveGroupingOptions(grid);
		const groupingState = getGroupingState(grid, groupingOptions);
		const groupingKey = groupingState.key || '';
		const renderSignature = buildRenderSignature(renderColumns, groupingKey, tableOptions);
		const headerStateSignature = buildHeaderStateSignature(viewModel);
		const rowIdentities = buildRowIdentityList(viewModel.rows || [], rowDetailOptions);
		const activeDetailIdentities = buildActiveDetailIdentityList(viewModel.rows || [], grid, rowDetailOptions);
		const detailStateSignature = getActiveDetailStateSignature(grid, viewModel.rows || [], rowDetailOptions);
		const textDisplaySignature = buildTextDisplaySignature(grid);
		const selectionSignature = buildSelectionSignature(grid);

		if (viewModel.error) {
			clearTableViewState(container);
			clearElement(container);

			const errorBox = createElement('div', 'mg-state mg-state-error');
			errorBox.textContent = viewModel.error;
			container.appendChild(errorBox);
			return;
		}

		if (viewModel.loading) {
			const preservedDimensions = getPreservedScrollDimensions(previousState, container);
			const loadingState = renderStableLoadingState(container, previousState, preservedDimensions, grid);
			storeTableViewState(container, loadingState);
			return;
		}

		if (previousState) {
			clearLoadingPresentation(previousState);
		}

		if (renderColumns.length === 0) {
			clearTableViewState(container);
			clearElement(container);

			const emptyColumnsBox = createElement('div', 'mg-state');
			emptyColumnsBox.textContent = grid.getString('noVisibleColumns');
			container.appendChild(emptyColumnsBox);
			return;
		}

		if (viewModel.reconcileRows && previousState?.mode === 'data'
			&& !groupingKey && !previousState.groupingKey
			&& !rowDetailOptions.enabled && !viewModel.loading && !viewModel.loadingMore
			&& previousState.renderSignature === renderSignature
			&& previousState.headerStateSignature === headerStateSignature
			&& previousState.selectionSignature === selectionSignature
			&& previousState.textDisplaySignature === textDisplaySignature) {
			const bodyState = reconcileRefreshedBody(previousState, grid, viewModel, renderColumns, rowDetailOptions, tableOptions, groupingOptions);
			applyPinnedColumnStyles(previousState.table, renderColumns);
			storeTableViewState(container, {
				...previousState,
				rows: viewModel.rows,
				rowIdentities,
				activeDetailIdentities,
				detailStateSignature,
				visualRowNumber: bodyState.visualRowNumber,
				loadingOverlay: null
			});
			return;
		}

		if (canReuseDuringLoadingMore(previousState, renderSignature, rowIdentities, groupingKey, viewModel, detailStateSignature, textDisplaySignature, selectionSignature)) {
			return;
		}

		if (canAppendRows(previousState, renderSignature, rowIdentities, activeDetailIdentities, groupingKey, viewModel, detailStateSignature, textDisplaySignature, selectionSignature)) {
			for (let index = previousState.rowIdentities.length; index < viewModel.rows.length; index += 1) {
				previousState.visualRowNumber += 1;

				appendDataRow(
					previousState.tbody,
					viewModel.rows[index],
					grid,
					viewModel,
					renderColumns,
					rowDetailOptions,
					tableOptions,
					previousState.visualRowNumber
				);
			}

			applyPinnedColumnStyles(previousState.table, renderColumns);

			storeTableViewState(container, {
				...previousState,
				mode: 'data',
				renderSignature,
				headerStateSignature,
				groupingKey,
				rows: viewModel.rows,
				rowIdentities,
				activeDetailIdentities,
				detailStateSignature,
				textDisplaySignature,
				selectionSignature,
				loadingOverlay: null
			});

			return;
		}

		// A native fullscreen detail must not be detached during section/child
		// updates or concurrent append. Structural changes still use the normal
		// full table rebuild, which exits native fullscreen.
		const retainsFullscreen = previousState?.mode === 'data'
			&& previousState.renderSignature === renderSignature
			&& previousState.headerStateSignature === headerStateSignature
			&& getFullscreenDetail(previousState.tbody, grid, viewModel, rowDetailOptions);
		if (
			retainsFullscreen || (
				canRefreshBodyOnly(previousState, renderSignature, rowIdentities, groupingKey, headerStateSignature, viewModel)
				&& shouldRefreshBodyOnly(previousState, activeDetailIdentities, detailStateSignature, textDisplaySignature, selectionSignature)
			)
		) {
			const preservedScrollTop = previousState.scroll.scrollTop;

			const bodyState = renderBodyIntoTbody(
				previousState.tbody,
				grid,
				viewModel,
				renderColumns,
				rowDetailOptions,
				tableOptions,
				groupingOptions,
				groupingKey
			);

			previousState.scroll.scrollTop = preservedScrollTop;

			window.requestAnimationFrame(() => {
				if (previousState.scroll instanceof HTMLElement) {
					previousState.scroll.scrollTop = preservedScrollTop;
				}
			});

			applyPinnedColumnStyles(previousState.table, renderColumns);

			storeTableViewState(container, {
				...previousState,
				mode: 'data',
				renderSignature,
				headerStateSignature,
				groupingKey,
				rows: viewModel.rows,
				rowIdentities,
				activeDetailIdentities,
				detailStateSignature,
				visualRowNumber: bodyState.visualRowNumber,
				textDisplaySignature,
				selectionSignature,
				loadingOverlay: null
			});

			return;
		}

		clearElement(container);

		const scroll = createElement('div', 'mg-table-scroll');
		const scrollInner = createElement('div', 'mg-table-scroll-inner');
		const table = createElement('table', 'mg-table');
		const thead = createElement('thead', 'mg-table-head');
		const tbody = createElement('tbody', 'mg-table-body');
		const headerRow = createElement('tr', 'mg-header-row');
		const renderColumnMap = new Map(
			renderColumns.map((column) => {
				return [column.key, column];
			})
		);

		let activeDropCell = null;
		let activeDropPosition = '';
		let dragSourceKey = '';
		let dragSourceSide = '';

		const clearDropIndicator = () => {
			if (!(activeDropCell instanceof HTMLElement)) {
				return;
			}

			activeDropCell.classList.remove('mg-column-drop-before', 'mg-column-drop-after');
			activeDropCell = null;
			activeDropPosition = '';
		};

		const setDropIndicator = (cell, position) => {
			if (!(cell instanceof HTMLElement)) {
				return;
			}

			if (activeDropCell !== cell || activeDropPosition !== position) {
				clearDropIndicator();
			}

			activeDropCell = cell;
			activeDropPosition = position;
			cell.classList.toggle('mg-column-drop-before', position === 'before');
			cell.classList.toggle('mg-column-drop-after', position === 'after');
		};

		const isCompatibleReorderTarget = (sourceKey, targetKey) => {
			if (!sourceKey || !targetKey || sourceKey === targetKey) {
				return false;
			}

			const sourceColumn = renderColumnMap.get(sourceKey);
			const targetColumn = renderColumnMap.get(targetKey);

			if (!sourceColumn || !targetColumn) {
				return false;
			}

			return canReorderColumns(sourceColumn, targetColumn, tableOptions);
		};

		const resolveDropPosition = (event, cell) => {
			const rect = cell.getBoundingClientRect();
			const relativeX = event.clientX - rect.left;

			return relativeX <= rect.width / 2 ? 'before' : 'after';
		};

		const clearReorderState = () => {
			dragSourceKey = '';
			dragSourceSide = '';
			delete table.dataset.mgDraggedColumnKey;
			table.classList.remove('mg-column-reordering');
			clearDropIndicator();
		};

		const bindColumnReordering = (th, column) => {
			th.classList.add('mg-header-cell-reorderable');
			th.tabIndex = 0;
			th.setAttribute('aria-description', grid.getString('moveColumn', { column: column.label || column.key }));
			th.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight');
			th.dataset.mgFocusKey = `column-reorder-${encodeURIComponent(column.key)}`;

			th.addEventListener('pointerdown', (event) => {
				// Native dragging belongs to the header background, not to its controls.
				th.draggable = event.button === 0 && !isInteractiveTarget(event.target)
					&& !(event.target instanceof Element && event.target.closest('[contenteditable="true"], [role="button"], [role="link"]'));
			}, true);

			th.addEventListener('pointerup', () => {
				th.draggable = false;
			}, true);

			th.addEventListener('dragstart', (event) => {
				if (event.target !== th) {
					return;
				}

				if (!th.draggable) {
					event.preventDefault();
					return;
				}

				dragSourceKey = column.key;
				dragSourceSide = resolveEffectivePinnedSide(column);
				table.dataset.mgDraggedColumnKey = column.key;
				table.classList.add('mg-column-reordering');

				if (event.dataTransfer) {
					event.dataTransfer.effectAllowed = 'move';
					event.dataTransfer.setData('text/plain', column.key);
				}
			});

			th.addEventListener('dragend', (event) => {
				if (event.target === th) {
					th.draggable = false;
					clearReorderState();
				}
			});

			th.addEventListener('keydown', (event) => {
				if (event.target !== th || !['ArrowLeft', 'ArrowRight'].includes(event.key)
					|| event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
					return;
				}

				const step = event.key === 'ArrowLeft' ? -1 : 1;
				const target = getAdjacentReorderTarget(renderColumns, column, step, tableOptions);

				event.preventDefault();

				if (target) {
					grid.execute('moveColumn', {
						fromKey: column.key,
						toKey: target.key,
						position: step === -1 ? 'before' : 'after'
					});
				}
			});
		};

		renderColumns.forEach((column, index) => {
			const th = createElement('th', 'mg-header-cell');

			th.dataset.mgColumnIndex = String(index);
			th.dataset.mgColumnKey = column.key;
			applyColumnSizeStyles(th, column);

			if (isReorderableColumn(column, tableOptions)) {
				bindColumnReordering(th, column);
			}

			th.addEventListener('mouseenter', () => {
				setColumnHoverState(table, index, true);
			});

			th.addEventListener('mouseleave', () => {
				setColumnHoverState(table, index, false);
			});

			th.addEventListener('dragover', (event) => {
				const sourceKey = dragSourceKey || table.dataset.mgDraggedColumnKey || '';

				if (!isCompatibleReorderTarget(sourceKey, column.key)) {
					return;
				}

				if (resolveEffectivePinnedSide(column) !== dragSourceSide) {
					return;
				}

				event.preventDefault();
				event.dataTransfer.dropEffect = 'move';

				setDropIndicator(th, resolveDropPosition(event, th));
			});

			th.addEventListener('drop', (event) => {
				const sourceKey = dragSourceKey || table.dataset.mgDraggedColumnKey || '';
				const position = activeDropCell === th ? activeDropPosition : resolveDropPosition(event, th);

				if (!isCompatibleReorderTarget(sourceKey, column.key)) {
					return;
				}

				event.preventDefault();
				clearReorderState();

				grid.execute('moveColumn', {
					fromKey: sourceKey,
					toKey: column.key,
					position
				});
			});

			const renderedHeaderContent = grid.renderHeaderContent(column);
			const headerCellContent = createElement('div', 'mg-header-cell-content');
			const headerCellTopline = createElement('div', 'mg-header-cell-topline');
			const headerCellContentMain = createElement('div', 'mg-header-cell-content-main');

			headerCellContentMain.style.flex = '1 1 auto';

			if (column.sortable === false) {
				appendContent(headerCellContentMain, renderedHeaderContent);
			}
			else {
				const button = createElement('button', 'mg-sort-button');
				button.type = 'button';
				button.dataset.mgFocusKey = `column-sort-${encodeURIComponent(column.key)}`;

				appendContent(button, renderedHeaderContent);

				if (viewModel.sortKey === column.key) {
					const indicator = createElement('span', 'mg-sort-indicator');
					indicator.textContent = viewModel.sortDirection === 'asc' ? '▲' : '▼';
					button.appendChild(indicator);
				}

				button.addEventListener('click', () => {
					grid.toggleSort(column.key);
				});

				headerCellContentMain.appendChild(button);
			}

			headerCellTopline.appendChild(headerCellContentMain);
			headerCellContent.appendChild(headerCellTopline);
			th.appendChild(headerCellContent);

			if (isResizableColumn(column, tableOptions)) {
				th.classList.add('mg-header-cell-resizable');
				th.appendChild(
					createResizeHandle(
						th,
						table,
						grid,
						column,
						index,
						renderColumns,
						tableOptions
					)
				);
			}

			headerRow.appendChild(th);
		});

		thead.appendChild(headerRow);
		table.appendChild(thead);

		const bodyState = renderBodyIntoTbody(
			tbody,
			grid,
			viewModel,
			renderColumns,
			rowDetailOptions,
			tableOptions,
			groupingOptions,
			groupingKey
		);

		table.appendChild(tbody);
		scrollInner.appendChild(table);
		scroll.appendChild(scrollInner);
		const syncScrolled = () => scroll.classList.toggle('mg-table-scrolled', scroll.scrollTop > 0);
		scroll.addEventListener('scroll', syncScrolled, { passive: true });
		syncScrolled();
		container.appendChild(scroll);

		applyPinnedColumnStyles(table, renderColumns);

		storeTableViewState(container, {
			mode: 'data',
			scroll,
			table,
			tbody,
			renderSignature,
			headerStateSignature,
			groupingKey,
			rows: viewModel.rows,
			rowIdentities,
			activeDetailIdentities,
			detailStateSignature,
			visualRowNumber: bodyState.visualRowNumber,
			textDisplaySignature,
			selectionSignature,
			loadingOverlay: null
		});
	}
}

