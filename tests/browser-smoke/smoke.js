import {
	ActionStatusPlugin,
	AutoRefreshPlugin,
	BulkActionsPlugin,
	CardViewPlugin,
	ColumnVisibilityPlugin,
	CompactFiltersPlugin,
	ExportPlugin,
	FiltersPlugin,
	GroupingPlugin,
	HeaderMenuPlugin,
	InfoPlugin,
	InfiniteScrollPlugin,
	ModularGrid,
	PageSizePlugin,
	PagingPlugin,
	ResetPlugin,
	ResponsiveViewPlugin,
	RowActionsPlugin,
	RowDetailPlugin,
	SearchPlugin,
	SelectionPlugin,
	SessionStoragePlugin,
	SplitDetailViewPlugin,
	SummaryPlugin,
	ViewSwitcherPlugin,
	createClassicLayout,
	createCellLabel,
	createCellPill,
	createCellPills,
	createStatusPill,
	createCellStepper,
	createCellSwitch
} from '../../../../assets/modulargrid/index.js';

const logElement = document.querySelector('#log');

function log(message, className = '') {
	const line = document.createElement('div');

	if (className) {
		line.className = className;
	}

	line.textContent = message;
	logElement.appendChild(line);
}

function assert(condition, message) {
	if (!condition) {
		throw new Error(message);
	}

	log(`PASS: ${message}`, 'pass');
}

function assertTableBordersWithHostStyles(container, context) {
	const gridStyles = document.querySelector('link[rel="stylesheet"]');
	const hostStyles = document.createElement('style');
	hostStyles.textContent = 'table { border-collapse: collapse; } table, th, td { border: 1px solid black; } td, th { padding: .1em .5em; text-align: left; } th { background: #eee; } thead, tbody, tfoot, tr { border: 2px solid black; }';
	const plainTable = document.createElement('table');
	plainTable.innerHTML = '<thead><tr><th></th></tr></thead><tbody><tr><td></td></tr></tbody>';
	document.body.appendChild(plainTable);

	try {
		const table = container.querySelector('.mg-table');
		const cells = Array.from(table.querySelectorAll('th, td'));
		const sectionsAndRows = Array.from(table.querySelectorAll(':scope > :is(thead, tbody, tfoot), :scope > :is(thead, tbody, tfoot) > tr'));

		for (const hostFirst of [true, false]) {
			if (hostFirst) {
				gridStyles.before(hostStyles);
			}
			else {
				gridStyles.after(hostStyles);
			}

			const order = hostFirst ? 'host CSS first' : 'host CSS last';
			const tableStyle = getComputedStyle(table);
			assert(
				['Top', 'Right', 'Bottom', 'Left'].every((side) => tableStyle[`border${side}Width`] === '0px'),
				`${context}: grid table has no outer border (${order})`
			);
			assert(sectionsAndRows.length > 0 && sectionsAndRows.every((element) => {
				const style = getComputedStyle(element);
				return ['Top', 'Right', 'Bottom', 'Left'].every((side) => style[`border${side}Width`] === '0px');
			}), `${context}: row groups and rows do not add a second border (${order})`);
			assert(cells.length > 0 && cells.every((cell) => {
				const style = getComputedStyle(cell);
				const bottomColor = 'rgb(226, 226, 226)';

				return ['Top', 'Right', 'Left'].every((side) => style[`border${side}Width`] === '0px')
					&& style.borderBottomWidth === '1px'
					&& style.borderBottomStyle === 'solid'
					&& style.borderBottomColor === bottomColor;
			}), `${context}: grid cells keep only their own bottom border (${order})`);
			assert([plainTable, ...plainTable.querySelectorAll('th, td')].every((element) => {
				const style = getComputedStyle(element);

				return ['Top', 'Right', 'Bottom', 'Left'].every((side) => style[`border${side}Width`] === '1px'
					&& style[`border${side}Color`] === 'rgb(0, 0, 0)');
			}), `${context}: ordinary table keeps the host borders (${order})`);
			assert(Array.from(plainTable.querySelectorAll('thead, tbody, tr')).every((element) => {
				return getComputedStyle(element).borderTopWidth === '2px';
			}), `${context}: ordinary table keeps the host row-group borders (${order})`);
		}
	}
	finally {
		hostStyles.remove();
		plainTable.remove();
	}
}

function assertBoxSizingIsolation(container) {
	const gridStyles = document.querySelector('link[rel="stylesheet"]');
	const hostStyles = document.createElement('style');
	hostStyles.textContent = 'header ul a.headbtn { display: inline-block; height: 1.5em; padding: .5em 1em .5em 2em; line-height: 1.5em; }';
	const header = document.createElement('header');
	header.innerHTML = '<ul><li><a class="headbtn" href="#"><span>Host action</span></a></li></ul>';
	document.body.appendChild(header);
	const button = header.querySelector('.headbtn');
	const snapshot = () => ({
		boxSizing: getComputedStyle(button).boxSizing,
		height: button.getBoundingClientRect().height
	});

	try {
		gridStyles.before(hostStyles);
		gridStyles.disabled = true;
		const baseline = snapshot();
		gridStyles.disabled = false;

		for (const hostFirst of [true, false]) {
			if (hostFirst) {
				gridStyles.before(hostStyles);
			}
			else {
				gridStyles.after(hostStyles);
			}

			const order = hostFirst ? 'host CSS first' : 'host CSS last';
			const actual = snapshot();
			assert(actual.boxSizing === baseline.boxSizing && actual.height === baseline.height,
				`Host header button retains its box sizing and height (${order})`);
			assert(['.mg-layout-stack', '.mg-table', '.mg-table td'].every((selector) => {
				return getComputedStyle(container.querySelector(selector)).boxSizing === 'border-box';
			}), `Grid layout and cells retain border-box sizing (${order})`);
		}
	}
	finally {
		gridStyles.disabled = false;
		hostStyles.remove();
		header.remove();
	}
}

function nextFrame() {
	return new Promise((resolve) => {
		requestAnimationFrame(() => {
			resolve();
		});
	});
}

function waitTwoFrames() {
	return new Promise((resolve) => {
		requestAnimationFrame(() => {
			requestAnimationFrame(() => {
				resolve();
			});
		});
	});
}

async function settleFrames(count = 1) {
	for (let index = 0; index < count; index += 1) {
		await nextFrame();
	}
}

async function waitFor(getValue, frames = 6) {
	let value = null;

	for (let index = 0; index < frames; index += 1) {
		value = getValue();

		if (value) {
			return value;
		}

		await settleFrames(1);
	}

	return getValue();
}

function dispatchClick(element) {
	element.dispatchEvent(new MouseEvent('click', {
		bubbles: true,
		cancelable: true,
		view: window
	}));
}

function dispatchMouseEvent(target, type, clientX = 0, clientY = 0) {
	target.dispatchEvent(new MouseEvent(type, {
		bubbles: true,
		cancelable: true,
		view: window,
		clientX,
		clientY
	}));
}

function createDataTransferStub() {
	const data = new Map();

	return {
		effectAllowed: 'all',
		dropEffect: 'move',
		setData(type, value) {
			data.set(type, String(value));
		},
		getData(type) {
			return data.get(type) || '';
		},
		clearData(type) {
			if (!type) {
				data.clear();
				return;
			}

			data.delete(type);
		}
	};
}

function dispatchDragEvent(target, type, {
	dataTransfer = null,
	clientX = 0,
	clientY = 0
} = {}) {
	const event = new Event(type, {
		bubbles: true,
		cancelable: true
	});

	Object.defineProperty(event, 'dataTransfer', {
		value: dataTransfer || createDataTransferStub()
	});

	Object.defineProperty(event, 'clientX', {
		value: clientX
	});

	Object.defineProperty(event, 'clientY', {
		value: clientY
	});

	target.dispatchEvent(event);

	return event;
}

function closeOpenDetails(exceptDetails = null) {
	Array.from(document.querySelectorAll('details[open]')).forEach((details) => {
		if (details !== exceptDetails) {
			details.open = false;
		}
	});
}

function getFloatingMenuOwnerDetails(element) {
	if (!(element instanceof HTMLElement)) {
		return null;
	}

	const directDetails = element.closest('details');

	if (directDetails instanceof HTMLDetailsElement) {
		return directDetails;
	}

	const originalMountParent = element._mgOriginalMount?.parent || null;

	if (originalMountParent instanceof HTMLDetailsElement) {
		return originalMountParent;
	}

	if (originalMountParent instanceof HTMLElement) {
		const nestedDetails = originalMountParent.closest('details');

		if (nestedDetails instanceof HTMLDetailsElement) {
			return nestedDetails;
		}
	}

	return null;
}

function getOpenFloatingMenu(selector = '.mg-dropdown-menu-floating') {
	const matches = Array.from(document.querySelectorAll(selector)).filter((element) => {
		if (!(element instanceof HTMLElement)) {
			return false;
		}

		if (!element.isConnected) {
			return false;
		}

		if (window.getComputedStyle(element).position !== 'fixed') {
			return false;
		}

		const ownerDetails = getFloatingMenuOwnerDetails(element);

		return ownerDetails instanceof HTMLDetailsElement && ownerDetails.open === true;
	});

	return matches[matches.length - 1] || null;
}

function getOpenHeaderMenuDropdown() {
	return getOpenFloatingMenu('.mg-header-menu-dropdown.mg-dropdown-menu-floating');
}

function getOpenGenericDropdown() {
	return getOpenFloatingMenu('.mg-dropdown-menu-floating');
}

async function openDetailsMenu(summaryElement, settleCount = 2) {
	if (!(summaryElement instanceof HTMLElement)) {
		return null;
	}

	const details = summaryElement.closest('details');

	if (!(details instanceof HTMLDetailsElement)) {
		return null;
	}

	closeOpenDetails(details);
	await settleFrames(1);

	if (!details.open) {
		summaryElement.click();
		await settleFrames(settleCount);
	}

	if (!details.open) {
		dispatchClick(summaryElement);
		await settleFrames(settleCount);
	}

	return details;
}

async function openHeaderMenuForColumn(columnKey, settleCount = 2) {
	const headerCell = getHeaderCell(columnKey);

	if (!(headerCell instanceof HTMLElement)) {
		return {
			headerCell: null,
			details: null,
			menu: null
		};
	}

	const trigger = headerCell.querySelector('.mg-header-menu-trigger');
	const details = await openDetailsMenu(trigger, settleCount);
	const menu = await waitFor(() => {
		return getOpenHeaderMenuDropdown();
	}, Math.max(4, settleCount + 2));

	return {
		headerCell,
		details,
		menu
	};
}

async function openRowActionsHeaderMenu(settleCount = 2) {
	const trigger = document.querySelector('#test-grid thead .mg-row-actions .mg-row-actions-trigger');
	const details = await openDetailsMenu(trigger, settleCount);
	const menu = await waitFor(() => {
		return getOpenGenericDropdown();
	}, Math.max(4, settleCount + 2));

	return {
		trigger,
		details,
		menu
	};
}

async function openToolbarColumnVisibilityMenu(settleCount = 2) {
	const trigger = document.querySelector('#test-grid .mg-column-visibility summary');
	const details = await openDetailsMenu(trigger, settleCount);
	const menu = await waitFor(() => {
		return getOpenGenericDropdown();
	}, Math.max(4, settleCount + 2));

	return {
		trigger,
		details,
		menu
	};
}

function findActionByKey(container, key) {
	return container?.querySelector(`[data-mg-header-menu-action="${key}"]`) || null;
}

function findRowActionsHeaderActionByKey(container, key) {
	return container?.querySelector(`[data-mg-row-actions-header-action="${key}"]`) || null;
}

function findCheckboxRowByText(container, text) {
	return Array.from(container?.querySelectorAll('.mg-checkbox-row') || []).find((row) => {
		return row.textContent.includes(text);
	}) || null;
}

function getHeaderCell(columnKey) {
	const gridRoot = document.querySelector('#test-grid');
	return gridRoot.querySelector(`thead [data-mg-column-key="${columnKey}"]`) || null;
}

function getVisibleHeaderColumnKeys() {
	return Array.from(document.querySelectorAll('#test-grid thead [data-mg-column-key]')).map((cell) => {
		return cell.dataset.mgColumnKey;
	});
}

function hasVisiblePlaceholderContent(element) {
	if (!(element instanceof HTMLElement)) {
		return false;
	}

	if ((element.textContent || '').trim().length > 0) {
		return true;
	}

	return element.children.length > 0;
}

const data = [
	{
		id: 1,
		firstname: 'Alice',
		lastname: 'Alpha',
		email: 'alice@example.com',
		age: 31,
		city: 'Berlin',
		status: 'active',
		amount: 1200,
		notes: 'Alice note content that is intentionally very long so the ellipsis strategy can be verified in the browser smoke test.',
		description: 'Alice description content that is intentionally long enough to verify the clamp strategy and the expand collapse behaviour in the browser smoke test.',
		trailing_note: 'Alice trailing note is initially hidden and later revealed to verify automatic right-side repinning.'
	},
	{
		id: 2,
		firstname: 'Bob',
		lastname: 'Bravo',
		email: 'bob@example.com',
		age: 28,
		city: 'Hamburg',
		status: 'pending',
		amount: 850,
		notes: 'Bob note content that is also intentionally long to keep the configured text display strategy consistent across views.',
		description: 'Bob description content is also long enough to verify multi line clamp rendering and state driven expansion in different views.',
		trailing_note: 'Bob trailing note stays hidden first so the visibility selector can reveal it after right-side pinning already exists.'
	},
	{
		id: 3,
		firstname: 'Charlie',
		lastname: 'Charlie',
		email: 'charlie@example.com',
		age: 35,
		city: 'Berlin',
		status: 'active',
		amount: 930,
		notes: 'Charlie note content used for grouped rendering coverage with ellipsis and wrapping behaviour checks.',
		description: 'Charlie description text is present to keep grouped view behaviour stable while clamp and expand remain available.',
		trailing_note: 'Charlie trailing note helps keep the hidden column data shape stable across the smoke test.'
	},
	{
		id: 4,
		firstname: 'Diana',
		lastname: 'Delta',
		email: 'diana@example.com',
		age: 22,
		city: 'Cologne',
		status: 'new',
		amount: 410,
		notes: 'Diana note content for additional long-text display coverage in alternate layouts.',
		description: 'Diana description is available to verify the same text display contract in card and split rendering.',
		trailing_note: 'Diana trailing note exists for the same reason and stays optional.'
	},
	{
		id: 5,
		firstname: 'Eli',
		lastname: 'Echo',
		email: 'eli@example.com',
		age: 29,
		city: 'Bremen',
		status: 'pending',
		amount: 760,
		notes: 'Eli note content with a long value to exercise table, card and split preview rendering.',
		description: 'Eli description remains long enough for clamp and expand checks across multiple rendered views.',
		trailing_note: 'Eli trailing note keeps the hidden trailing column populated.'
	}
];

async function assertInlineCellControls() {
	const root = document.createElement('div');
	document.body.appendChild(root);
	let changes = [];
	let complete;
	let wait = new Promise(resolve => { complete = resolve; });
	const request = async value => { changes.push(value); await wait; };
	try {
		const stepper = createCellStepper(4, {
			min: 1, max: 10, label: 'Priority', decrementLabel: 'Decrease', incrementLabel: 'Increase', onChange: request
		});
		root.appendChild(stepper);
		const [minus, plus] = stepper.querySelectorAll('button');
		plus.click();
		minus.click();
		assert(changes.length === 1 && changes[0] === 5 && stepper.getAttribute('aria-busy') === 'true', 'Inline stepper requests one bounded change while pending');
		assert(stepper.querySelector('.mg-cell-stepper-value').textContent === '4', 'Inline stepper retains confirmed value');
		complete();
		await wait;
		await Promise.resolve();
		assert(!stepper.hasAttribute('aria-busy'), 'Inline stepper releases pending state');
		const atMin = createCellStepper(1, { min: 1, max: 10, label: 'Priority', decrementLabel: 'Decrease', incrementLabel: 'Increase', onChange: request });
		const atMax = createCellStepper(10, { min: 1, max: 10, label: 'Priority', decrementLabel: 'Decrease', incrementLabel: 'Increase', onChange: request });
		assert(atMin.querySelector('button').disabled && atMax.querySelector('button:last-child').disabled, 'Inline stepper enforces both bounds');
		wait = new Promise(resolve => { complete = resolve; });
		const control = createCellSwitch(true, { label: 'Active', onChange: request });
		root.appendChild(control);
		const input = control.querySelector('input');
		const slider = control.querySelector('.mg-cell-switch-slider');
		const off = createCellSwitch(false, { label: 'Inactive', onChange: request });
		root.appendChild(off);
		assert(getComputedStyle(slider).backgroundColor === 'rgb(22, 115, 71)' && getComputedStyle(off.querySelector('.mg-cell-switch-slider')).backgroundColor === 'rgb(148, 148, 155)', 'Inline switch distinguishes green on and grey off');
		input.click();
		assert(getComputedStyle(slider).backgroundColor === 'rgb(212, 212, 216)', 'Pending switch uses lighter grey');
		input.click();
		assert(input.checked && input.getAttribute('role') === 'switch' && input.getAttribute('aria-label') === 'Active' && changes.length === 2 && changes[1] === false, 'Inline switch requests one change and retains the confirmed boolean');
		complete();
		await wait;
		await Promise.resolve();
		assert(!control.hasAttribute('aria-busy'), 'Inline switch releases pending state');
	} finally {
		root.remove();
	}
}

async function assertLocalFilterRows() {
	for (const [plugin, optionKey] of [[FiltersPlugin, 'filters'], [CompactFiltersPlugin, 'compactFilters']]) {
		const root = document.createElement('div');
		document.body.appendChild(root);
		const grid = new ModularGrid(root, {
			data: [
				{ name: 'Alpha', state: '1', groups: ['writers'] },
				{ name: 'Beta', state: '0', groups: ['readers'] },
				{ name: 'Gamma', state: '0', groups: ['writers'] }
			],
			features: { paging: false },
			columns: [{ key: 'name', label: 'Name' }],
			layout: { type: 'stack', children: [{ type: 'zone', key: 'toolbar' }, { type: 'zone', key: 'filters' }, { type: 'view', key: 'main' }] },
			plugins: [SearchPlugin, plugin, ResetPlugin],
			pluginOptions: { search: { zone: 'toolbar' }, reset: { zone: 'toolbar', sections: ['query', 'filters'] }, [optionKey]: { zone: 'filters', debounceMs: 30, fields: [
				{ key: 'state', label: 'State', type: 'select', match: 'equals', options: [{ value: '', label: 'All' }, { value: '0', label: 'Inactive' }] },
				{ key: 'groups', label: 'Group', type: 'select', match: 'includes', options: [{ value: '', label: 'All' }, { value: 'writers', label: 'Writers' }] },
				{ key: 'name', label: 'Name', type: 'text', match: 'contains' }
			] } }
		});
		try {
			await grid.init();
			const names = () => Array.from(root.querySelectorAll('tbody .mg-row')).map(row => row.textContent).join(',');
			assert(names() === 'Alpha,Beta,Gamma', `${optionKey}: initial local rows`);
			const select = (key, value) => { const field = root.querySelector(`select[data-filter-key="${key}"]`); field.value = value; field.dispatchEvent(new Event('change', { bubbles: true })); };
			select('state', '0'); await settleFrames(2);
			assert(names() === 'Beta,Gamma', `${optionKey}: exact zero filter`);
			select('groups', 'writers'); await settleFrames(2);
			assert(names() === 'Gamma', `${optionKey}: membership filter combines with zero`);
			select('groups', ''); await settleFrames(2);
			select('state', ''); await settleFrames(2);
			assert(names() === 'Alpha,Beta,Gamma', `${optionKey}: clearing local filters never retains obsolete rows`);
			const field = root.querySelector('input[data-filter-key="name"]');
			field.value = 'BETA'; field.dispatchEvent(new Event('input', { bubbles: true }));
			await new Promise(resolve => setTimeout(resolve, 100));
			await settleFrames(2);
			assert(names() === 'Beta', `${optionKey}: case-insensitive text filter`);
			const input = root.querySelector('input[data-filter-key="name"]');
			input.value = 'gamma'; input.dispatchEvent(new Event('input', { bubbles: true }));
			grid.execute('resetGridState');
			await new Promise(resolve => setTimeout(resolve, 100));
			await settleFrames(2);
			assert(names() === 'Alpha,Beta,Gamma', `${optionKey}: reset cancels pending local filter`);
		} finally {
			grid.destroy();
			root.remove();
		}
	}
}

async function assertAutoRefresh() {
	const root = document.createElement('div');
	document.body.appendChild(root);
	let rows = Array.from({ length: 40 }, (_, index) => ({ id: 40 - index, name: 'Log ' + (40 - index) }));
	let pending = null;
	let calls = 0;
	let hold = false;
	const adapter = {
		async load(request, grid, { signal }) {
			calls += 1;
			if (hold) return new Promise((resolve, reject) => { pending = { resolve, reject, signal }; });
			return { rows, total: rows.length };
		}
	};
	const grid = new ModularGrid(root, {
		adapter, features: { paging: false },
		columns: [{ key: 'name', label: 'Name' }],
		layout: { type: 'stack', children: [{ type: 'zone', key: 'toolbar' }, { type: 'view', key: 'main', className: 'mg-admin-table-view' }, { type: 'zone', key: 'footerInfo' }] },
		plugins: [AutoRefreshPlugin, SearchPlugin, HeaderMenuPlugin, InfoPlugin],
		pluginOptions: { autoRefresh: { autoStart: false, interval: 1000 }, search: { zone: 'toolbar' }, info: { zone: 'footerInfo' } }
	});
	const wait = async predicate => {
		for (let index = 0; index < 100; index += 1) {
			if (predicate()) return;
			await new Promise(resolve => setTimeout(resolve, 20));
		}
		throw new Error('Auto refresh wait timed out');
	};
	const reply = () => ({ rows, total: rows.length });
	try {
		await grid.init();
		const scroll = root.querySelector('.mg-table-scroll');
		const head = root.querySelector('thead');
		const body = root.querySelector('tbody');
		const first = body.querySelector('.mg-row');
		await grid.reload({ silent: true });
		assert(body === root.querySelector('tbody') && first === body.querySelector('.mg-row'), 'Auto refresh: identical snapshot does not render again');
		scroll.scrollTop = 250;
		await settleFrames(2);
		const anchor = body.children[15];
		const before = anchor.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
		rows = [{ id: 41, name: 'New entry' }, ...rows.slice(0, -1)];
		rows[2] = { ...rows[2], name: 'Changed entry' };
		const changed = body.children[1];
		const dropped = body.lastElementChild;
		await grid.reload({ silent: true });
		assert(root.querySelector('thead') === head && body.firstElementChild.textContent.includes('New entry') && first === body.children[1], 'Auto refresh: prepend retains existing header and unchanged row');
		assert(!changed.isConnected && !dropped.isConnected && body.children[2].textContent.includes('Changed entry'), 'Auto refresh: changed and removed rows alone are replaced or removed');
		assert(Math.abs(anchor.getBoundingClientRect().top - scroll.getBoundingClientRect().top - before) < 2, 'Auto refresh: scroll anchor is retained');
		scroll.scrollTop = 0;
		rows = [{ id: 42, name: 'Newest entry' }, ...rows.slice(0, -1)];
		await grid.reload({ silent: true });
		assert(scroll.scrollTop === 0 && body.firstElementChild.textContent.includes('Newest entry'), 'Auto refresh: top follows newest entry');
		hold = true;
		grid.execute('setAutoRefresh', true);
		await wait(() => pending !== null);
		const started = calls;
		assert(!grid.getState().data.loading && !root.querySelector('.mg-table-loading-overlay'), 'Auto refresh: pending request never enters grid loading state');
		await new Promise(resolve => setTimeout(resolve, 1100));
		assert(calls === started, 'Auto refresh: no overlapping timed requests');
		const cancelled = pending;
		pending = null;
		grid.execute('setAutoRefresh', false);
		assert(cancelled.signal.aborted, 'Auto refresh: pausing aborts the pending request');
		cancelled.resolve({ rows: [{ id: 999, name: 'Obsolete response' }], total: 1 });
		await settleFrames(2);
		assert(!body.textContent.includes('Obsolete response') && calls === started, 'Auto refresh: obsolete paused response is ignored');
		grid.execute('setAutoRefresh', true);
		await wait(() => pending !== null);
		const failed = pending;
		pending = null;
		failed.reject(new Error('Temporary failure'));
		await wait(() => root.querySelector('.mg-auto-refresh-failed'));
		assert(body.isConnected && body.children.length === 40, 'Auto refresh: transient error retains the last snapshot');
		await wait(() => pending !== null);
		const recovered = pending;
		pending = null;
		recovered.resolve(reply());
		await wait(() => !root.querySelector('.mg-auto-refresh-failed'));
		assert(body.isConnected && body.children.length === 40, 'Auto refresh: success clears the failure status without resetting unchanged rows');
		await wait(() => pending !== null);
		const forbidden = pending;
		pending = null;
		forbidden.reject(Object.assign(new Error('Denied'), { status: 403 }));
		await wait(() => grid.getState().data.rows.length === 0);
		assert(!root.querySelector('tbody .mg-row') && root.querySelector('.mg-auto-refresh-failed'), 'Auto refresh: authorization withdrawal clears the rows');
		const deniedCalls = calls;
		await new Promise(resolve => setTimeout(resolve, 1100));
		assert(calls === deniedCalls, 'Auto refresh: authorization withdrawal stops polling');
		grid.execute('setAutoRefresh', true);
		await wait(() => pending !== null);
		const closing = pending;
		pending = null;
		grid.destroy();
		closing.resolve(reply());
		await settleFrames(2);
		assert(closing.signal.aborted && !root.querySelector('.mg-table'), 'Auto refresh: destroy cancels the request and discards its response');
	} finally {
		grid.destroy();
		root.remove();
	}
}

async function assertIconFiltersAndStableView() {
	for (const [plugin, optionKey] of [[FiltersPlugin, 'filters'], [CompactFiltersPlugin, 'compactFilters']]) {
		const root = document.createElement('div');
		document.body.appendChild(root);
		const grid = new ModularGrid(root, {
			data: Array.from({ length: 100 }, (_, i) => ({ id: i + 1, name: 'Name ' + (i + 1), code: 'Code', state: '0' })),
			features: { paging: false },
			columns: [{ key: 'name', label: 'Name' }, { key: 'state', label: 'State' }],
			layout: { type: 'stack', children: [{ type: 'zone', key: 'toolbar' }, { type: 'zone', key: 'filters' }, { type: 'view', key: 'main', className: 'mg-admin-table-view' }] },
			plugins: [SearchPlugin, plugin, ResetPlugin],
			pluginOptions: { search: { zone: 'toolbar' }, reset: { zone: 'toolbar' }, [optionKey]: { zone: 'filters', debounceMs: 80, fields: [
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'code', label: 'Code', type: 'search' },
				{ key: 'state', label: 'State', type: 'select', options: [{ value: '', label: 'All states' }, { value: '0', label: 'Inactive' }] }
			] } }
		});
		try {
			await grid.init();
			const view = root.querySelector('.mg-admin-table-view');
			const scroll = view.querySelector('.mg-table-scroll');
			const maximum = window.innerWidth <= 900 ? 420 : 540;
			assert(getComputedStyle(view).borderTopWidth === '0px' && scroll.getBoundingClientRect().height === maximum && scroll.scrollHeight > scroll.clientHeight, `${optionKey}: long table scrolls within the shared fixed height`);
			const heading = scroll.querySelector('thead th');
			assert(getComputedStyle(heading).boxShadow === 'none', `${optionKey}: unscrolled header has no shadow`);
			scroll.scrollTop = 90;
			await settleFrames(3);
			assert(scroll.classList.contains('mg-table-scrolled') && getComputedStyle(heading).boxShadow !== 'none', `${optionKey}: scrolled header has a separator shadow`);
			scroll.scrollTop = 0;
			await settleFrames(3);
			assert(!scroll.classList.contains('mg-table-scrolled') && getComputedStyle(heading).boxShadow === 'none', `${optionKey}: returning to top removes the shadow`);
			const findInput = key => root.querySelector(`input[data-filter-key="${key}"]`);
			const search = () => root.querySelector('input[data-mg-focus-key="search-input"]');
			const clear = input => input.closest('.mg-clearable-text').querySelector('.mg-clear-text-button');
			const input = (element, value) => { element.value = value; element.dispatchEvent(new Event('input', { bubbles: true })); };
			assert([search(), findInput('name'), findInput('code'), root.querySelector('select[data-filter-key="state"]')].every(element => element.closest('.mg-icon-control')?.querySelector('svg.mg-control-leading-icon[aria-hidden="true"] path') && element.getAttribute('aria-label')), `${optionKey}: standard controls have a decorative Bootstrap icon and an accessible name`);
			input(findInput('name'), 'Name 1');
			clear(findInput('name')).click();
			await new Promise(resolve => setTimeout(resolve, 120));
			assert(grid.getState().filters.name === '' && findInput('name').value === '', `${optionKey}: individual clear cancels pending text filter debounce`);
			grid.execute('setFilterValue', { key: 'state', value: '0' });
			grid.execute('setFilterValue', { key: 'name', value: 'Name 100' });
			clear(findInput('name')).click();
			assert(grid.getState().filters.name === '' && grid.getState().filters.state === '0', `${optionKey}: text clear preserves other filter values`);
			input(search(), 'Name 100');
			await settleFrames(2);
			assert(root.querySelector('.mg-table-scroll').getBoundingClientRect().height === maximum, `${optionKey}: short result retains the stable viewport height`);
			clear(search()).click();
			assert(grid.getState().query.search === '' && search().value === '' && grid.getState().filters.state === '0', `${optionKey}: search clear preserves field filters`);
		} finally {
			grid.destroy();
			root.remove();
		}
	}
}

async function assertRowActionsAlignment(root) {
	const gridStyles = document.querySelector('link[rel="stylesheet"]');
	const dropdownStyles = document.createElement('link');
	dropdownStyles.rel = 'stylesheet';
	dropdownStyles.href = new URL('../../modulardropdown/styles/modulardropdown.css', gridStyles.href).href;
	const hostStyles = document.createElement('style');
	hostStyles.textContent = 'table td, table th { text-align: left; } table td details { display: block; margin: 0 4px; padding: 0 2px; } table td summary { margin: 0 3px; }';
	const loaded = new Promise((resolve, reject) => {
		dropdownStyles.addEventListener('load', resolve, { once: true });
		dropdownStyles.addEventListener('error', reject, { once: true });
	});
	gridStyles.after(dropdownStyles);
	try {
		await loaded;
		const triggers = Array.from(root.querySelectorAll('.mg-table .mg-row-actions-trigger'));
		assert(triggers.some(trigger => trigger.closest('th')) && triggers.some(trigger => trigger.closest('td')), 'Row-actions alignment test includes header and data cells');
		const assertAlignment = (context) => {
			assert(triggers.every(trigger => {
				const cell = trigger.closest('th, td');
				const cellStyle = getComputedStyle(cell);
				const right = cell.getBoundingClientRect().right - parseFloat(cellStyle.paddingRight) - parseFloat(cellStyle.borderRightWidth);
				const rect = trigger.getBoundingClientRect();
				return Math.abs(rect.right - right) <= 1;
			}), `Row-action triggers stay right-aligned (${context})`);
			assert(triggers.every(trigger => Math.abs(trigger.getBoundingClientRect().width - 14) <= 1
				&& getComputedStyle(trigger, '::after').content === 'none'), `Row-action triggers stay compact (${context})`);
		};
		assertAlignment('shared dropdown CSS last');
		for (const hostFirst of [true, false]) {
			if (hostFirst) {
				gridStyles.before(dropdownStyles, hostStyles);
			}
			else {
				gridStyles.after(dropdownStyles, hostStyles);
			}
			await settleFrames(2);
			assertAlignment(hostFirst ? 'shared and host CSS first' : 'shared and host CSS last');
		}
	}
	finally {
		dropdownStyles.remove();
		hostStyles.remove();
	}
}

async function assertCompactFloatingMenus() {
	const root = document.createElement('div');
	root.style.setProperty('--mg-table-max-height', '104px');
	root.style.setProperty('--mg-table-max-height-narrow', '104px');
	document.body.prepend(root);
	let invoked = false;
	const grid = new ModularGrid(root, {
		data: Array.from({ length: 12 }, (_, index) => ({ id: index + 1, name: 'Entry ' + index })),
		features: { paging: false },
		layout: { type: 'stack', children: [{ type: 'view', key: 'main', className: 'mg-admin-table-view' }] },
		columns: [{ key: 'name', label: 'Name', headerMenu: { sortOptions: [{ key: 'name', label: 'Name' }] } }],
		plugins: [HeaderMenuPlugin, RowActionsPlugin],
		pluginOptions: {
			headerMenu: { showSortActions: true, showClearSortAction: true, showHideColumnAction: true },
			rowActions: {
				headerMenu: { enabled: true, items: [{ key: 'reload', label: 'Reload' }] },
				items: ['edit', 'copy', 'delete', 'run', 'open', 'reload', 'enable', 'disable'].map(key => ({ key, label: key, onClick() { invoked = true; } }))
			}
		}
	});
	try {
		await grid.init();
		await assertRowActionsAlignment(root);
		const scroll = root.querySelector('.mg-table-scroll');
		const headerTrigger = root.querySelector('thead .mg-header-menu-trigger');
		headerTrigger.click();
		await settleFrames(3);
		const header = document.querySelector('body > .mg-header-menu-dropdown.mg-dropdown-menu-floating');
		assert(header && header.getBoundingClientRect().height > 104 && header.getBoundingClientRect().bottom <= window.innerHeight, 'Floating header menu is not bounded by the short table viewport');
		const headerAction = header.querySelector('.mg-menu-action');
		const actionHeight = headerAction.getBoundingClientRect().height;
		headerTrigger.click();
		await settleFrames(2);
		const rowTrigger = root.querySelector('tbody .mg-row-actions-trigger');
		rowTrigger.click();
		await settleFrames(3);
		const menu = document.querySelector('body > .mg-dropdown-menu.mg-dropdown-menu-floating');
		const action = menu?.querySelector('.mg-menu-action');
		assert(menu && menu.getBoundingClientRect().height > scroll.clientHeight && menu.getBoundingClientRect().bottom <= window.innerHeight, 'Floating row menu is not clipped to the table viewport');
		assert(action && action.getBoundingClientRect().height === actionHeight && action.querySelector('svg[aria-hidden="true"] path'), 'Row and header menu actions have identical heights and decorative icons');
		action.click();
		assert(invoked, 'Floating row menu still invokes the configured action');
	} finally {
		grid.destroy();
		root.remove();
	}
}

async function assertInlineFilterCaptions() {
	const root = document.createElement('div');
	document.body.appendChild(root);
	const grid = new ModularGrid(root, {
		data: [{ date: '2026-01-01' }],
		layout: { type: 'stack', children: [{ type: 'zone', key: 'toolbar' }, { type: 'view', key: 'main' }] },
		plugins: [CompactFiltersPlugin],
		pluginOptions: { compactFilters: { fields: [
			{ key: 'date', label: 'From', type: 'date', visibility: 'always' },
			{ key: 'datetime', label: 'Until', type: 'datetime', visibility: 'always' },
			{ key: 'state', label: 'State', type: 'select', placeholder: 'All states', options: [{ value: '', label: '' }, { value: '0', label: 'Inactive' }], visibility: 'always' }
		] } }
	});
	try {
		await grid.init();
		const date = root.querySelector('input[type="date"]');
		const frame = date.closest('.mg-filter-captioned-input');
		assert(frame && frame.querySelector('.mg-filter-caption').textContent === 'From' && date.getAttribute('aria-label') === 'From' && getComputedStyle(date).borderTopWidth === '0px', 'Native date filter has a caption and input in a single frame');
		assert(root.querySelector('input[type="datetime-local"]').closest('.mg-filter-captioned-input').querySelector('.mg-filter-caption').textContent === 'Until', 'Native datetime has the same captioned frame');
		date.value = '2026-03-15';
		date.dispatchEvent(new Event('change', { bubbles: true }));
		assert(grid.getState().filters.date === '2026-03-15', 'Captioned date filter preserves its native value');
		const select = root.querySelector('select[data-filter-key="state"]');
		assert(select.options[0].textContent === 'All states' && select.getAttribute('aria-label') === 'State', 'Select has a meaningful empty option and accessible name');
		select.value = '0';
		select.dispatchEvent(new Event('change', { bubbles: true }));
		assert(grid.getState().filters.state === '0', 'Select preserves zero-valued options');
	} finally {
		grid.destroy();
		root.remove();
	}
}

async function assertStandardZones() {
	const host = document.createElement('div');
	const root = document.createElement('div');
	const status = document.createElement('span');
	const marker = document.createElement('span');
	status.textContent = 'Action complete';
	host.append(root, status, marker);
	document.body.appendChild(host);
	const grid = new ModularGrid(root, {
		layout: {
			type: 'stack',
			children: [
				{ type: 'zone', key: 'toolbar' },
				{ type: 'zone', key: 'filters' },
				{ type: 'view', key: 'main' },
				{ type: 'zone', key: 'footerInfo' },
				{ type: 'zone', key: 'empty' }
			]
		},
		data: [{ name: 'One' }, { name: 'Two' }, { name: 'Three' }],
		pageSize: 1,
		plugins: [SearchPlugin, FiltersPlugin, InfoPlugin, ActionStatusPlugin, PagingPlugin],
		pluginOptions: {
			filters: { zone: 'filters', fields: [{ key: 'name', label: 'Name', type: 'text' }] },
			actionStatus: { element: status },
			paging: { zone: 'footerInfo', order: 30 }
		}
	});
	try {
		await grid.init();
		const zone = key => root.querySelector(`[data-zone="${key}"]`);
		const footer = zone('footerInfo');
		assert(footer.children.length === 3 && footer.children[0].matches('.mg-info') && footer.children[1] === status && footer.children[2].matches('.mg-pager'), 'Info, action status and paging share one ordered footer');
		assert(status.getAttribute('role') === 'status', 'Action status has a polite live region');
		assert(getComputedStyle(zone('empty')).display === 'none', 'Empty layout zones remain hidden');
		assert([...root.querySelectorAll('.mg-zone:not(:empty)')].every(element => {
			const style = getComputedStyle(element);
			return style.flexDirection === 'row' && style.alignItems === 'center' && style.gap === '8px' && ['Top', 'Right', 'Bottom', 'Left'].every(side => style[`padding${side}`] === '0px' && style[`border${side}Width`] === '0px');
		}), 'All zones are horizontal and frameless without extra padding');
		const rect = element => element.getBoundingClientRect();
		assert(Math.abs(rect(zone('filters')).top - rect(zone('toolbar')).bottom - 10) < 0.1 && Math.abs(rect(root.querySelector('.mg-view')).top - rect(zone('filters')).bottom - 10) < 0.1 && Math.abs(rect(footer).top - rect(root.querySelector('.mg-view')).bottom - 10) < 0.1, 'Vertical zone-to-zone and zone-to-view gaps are all ten pixels');
		const hostStyle = document.createElement('style');
		hostStyle.textContent = 'input[type="text"], select, button { margin: .2em 0; }';
		document.head.appendChild(hostStyle);
		try {
			const controlBounds = zoneName => [...zone(zoneName).querySelectorAll('input, select, button')].map(rect);
			const toolbar = controlBounds('toolbar');
			const filters = controlBounds('filters');
			assert(Math.abs(Math.min(...filters.map(r => r.top)) - Math.max(...toolbar.map(r => r.bottom)) - 10) < 0.1 && Math.abs(rect(root.querySelector('.mg-table')).top - Math.max(...filters.map(r => r.bottom)) - 10) < 0.1, 'Visible vertical control-to-control and control-to-table gaps stay ten pixels under host form margins');
			assert(root.querySelector('.mg-label') === null && zone('filters').querySelector('input').placeholder === 'Name' && zone('filters').querySelector('input').getAttribute('aria-label') === 'Name', 'Text filter caption is inside the field and accessible');
		} finally {
			hostStyle.remove();
		}
		assert([...root.querySelectorAll('.mg-control-group')].every(element => getComputedStyle(element).flexDirection === 'row' && getComputedStyle(element).flexWrap === 'nowrap'), 'Labels stay next to their controls');
		status.textContent = 'Updated';
		await grid.execute('setPage', 2);
		assert(footer.children[1] === status && status.textContent === 'Updated', 'Action output identity and content survive a paging render');
		status.textContent = '';
		assert(getComputedStyle(status).display === 'none', 'Empty action output takes no space');
		status.textContent = 'Updated';
	}
	finally {
		grid.destroy();
	}
	assert(status.parentNode === host && status.nextSibling === marker && !status.hasAttribute('role') && !status.classList.contains('mg-action-status'), 'Destroy restores the original action output and its attributes');
	host.remove();
}

// Host CSS can override the native hidden presentation, but not the grid's
// selection state. Exercise the actual plugin DOM in both stylesheet orders.
async function assertHostVisibilityIsolation() {
	const host = document.createElement('div');
	host.className = 'mg-test-embedded-host';
	const root = document.createElement('div');
	const status = document.createElement('span');
	const outside = document.createElement('button');
	outside.type = 'button';
	outside.textContent = 'Host control';
	outside.hidden = true;
	host.append(root, status, outside);
	document.body.appendChild(host);
	const gridStyles = document.querySelector('link[rel="stylesheet"]');
	const hostStyles = document.createElement('style');
	hostStyles.textContent = `
		[hidden] { display: block !important; }
		.mg-test-embedded-host :is(div, span):empty { display: block !important; }
		.mg-test-embedded-host .mg-infinite-loader { display: flex !important; }
		.mg-test-embedded-host button { display: inline-flex; }
	`;
	const rows = Array.from({ length: 51 }, (_, index) => ({ id: index + 1, name: `Record ${index + 1}` }));
	let copies = 0;
	let exports = 0;
	let releasePage = null;
	const grid = new ModularGrid(root, {
		layout: { type: 'stack', children: [
			{ type: 'zone', key: 'toolbar' }, { type: 'zone', key: 'empty' },
			{ type: 'view', key: 'main', className: 'mg-admin-table-view' },
			{ type: 'zone', key: 'footerInfo' }
		] },
		dataMode: 'server',
		features: { paging: false },
		pageSize: 50,
		adapter: { async load({ page, pageSize }) {
			if (page === 2) await new Promise(resolve => { releasePage = resolve; });
			return { rows: rows.slice((page - 1) * pageSize, page * pageSize), total: rows.length };
		} },
		columns: [{ key: 'name', label: 'Name' }],
		plugins: [SelectionPlugin, BulkActionsPlugin, ExportPlugin, ActionStatusPlugin, InfiniteScrollPlugin],
		pluginOptions: {
			selection: { showSummary: false },
			bulkActions: { zone: 'toolbar', order: 30, items: [
				{ key: 'copy', label: 'Copy selection', icon: 'copy', successLabel: 'Copied', requiresLoadedRows: false, onClick() { copies += 1; return true; } },
				{ key: 'clear', label: 'Clear selection', command: 'clearSelection' },
				{ key: 'temporarily-disabled', label: 'Unavailable action', disabled: true }
			] },
			export: { zone: 'toolbar', order: 100, exporters: [{ name: 'json', label: 'JSON' }], scopes: [{ key: 'selected', label: 'Selection' }], fields: [{ key: 'name', label: 'Name' }], defaultFields: ['name'], defaultScope: 'selected', onExport() { exports += 1; } },
			actionStatus: { element: status },
			infiniteScroll: { pageSize: 50, autoFill: false }
		}
	});
	const hidden = element => element && getComputedStyle(element).display === 'none' && element.getClientRects().length === 0;
	const frame = () => root.querySelector('.mg-bulk-actions');
	const copyButton = () => frame().querySelector('[data-mg-focus-key="bulk-action-copy"]');
	const emptySelection = () => grid.getState().selection.selectedRowIds.length === 0 && frame().querySelector('button') === null && frame().querySelector('[role="status"]').textContent === 'No selection';
	try {
		await grid.init();
		await settleFrames(3);
		for (const hostFirst of [true, false]) {
			if (hostFirst) gridStyles.before(hostStyles);
			else gridStyles.after(hostStyles);
			const order = hostFirst ? 'host CSS first' : 'host CSS last';
			assert(emptySelection(), `Empty selection contains no action DOM nodes (${order})`);
			assert(hidden(root.querySelector('[data-zone="empty"]')) && hidden(status), `Empty zones and action status stay hidden (${order})`);
			assert(hidden(root.querySelector('.mg-infinite-loader')), `Idle infinite-scroll indicator stays hidden (${order})`);
			assert(!hidden(outside), `Grid visibility styles do not change host controls outside the grid (${order})`);
			root.querySelector('tbody .mg-selection-toggle input').click();
			await settleFrames(2);
			assert(frame().querySelectorAll('button').length === 3 && !hidden(copyButton()), `Selected rows expose the applicable actions (${order})`);
			assert(frame().querySelector('button:disabled') && !hidden(frame().querySelector('button:disabled')), `A temporarily disabled action is not mistaken for an absent selection (${order})`);
			const button = copyButton();
			button.hidden = true;
			assert(hidden(button), `An explicitly hidden grid action cannot be resurrected by host display styles (${order})`);
			button.hidden = false;
			assert(!hidden(button) && button.querySelector('svg[aria-hidden="true"]').getClientRects().length > 0, `Unhiding restores the action and decorative icon (${order})`);
			button.focus();
			button.click();
			await settleFrames(2);
			assert(copyButton().textContent === 'Copied' && document.activeElement === copyButton(), `Copy confirmation and focus remain intact (${order})`);
			await openDetailsMenu(root.querySelector('.mg-export-button'));
			const menu = getOpenGenericDropdown();
			const panels = [...menu.querySelectorAll('.mg-export-panel')];
			assert(panels.length === 3 && panels.filter(panel => !hidden(panel)).length === 1 && panels.filter(panel => panel.hidden).every(hidden), `Inactive body-mounted Export panels remain hidden (${order})`);
			assert(hidden(menu.querySelector('.mg-export-status')), `Empty Export status stays hidden (${order})`);
			for (const tab of menu.querySelectorAll('.mg-export-tab')) {
				tab.click();
				assert(panels.filter(panel => !hidden(panel)).length === 1 && panels.filter(panel => panel.hidden).every(hidden), `Export tab switching reveals only the active panel (${order})`);
			}
			menu.querySelector('.mg-export-run-button').click();
			await settleFrames(2);
			frame().querySelector('[data-mg-focus-key="bulk-action-clear"]').click();
			await settleFrames(2);
			assert(emptySelection(), `Clear selection removes all action nodes again (${order})`);
			assert(root.querySelector('thead .mg-selection-toggle input').getAttribute('aria-checked') === 'false', `Header checkbox is clear (${order})`);
			status.textContent = 'Updated';
			assert(!hidden(status), `A nonempty action status remains visible (${order})`);
			status.textContent = '';
			assert(hidden(status), `Clearing action status removes its layout box (${order})`);
		}
		assert(copies === 2 && exports === 2, 'Host style hardening preserves copy and file export callbacks');
		const scroll = root.querySelector('.mg-table-scroll');
		scroll.scrollTop = scroll.scrollHeight;
		scroll.dispatchEvent(new Event('scroll'));
		await waitFor(() => releasePage, 8);
		assert(typeof releasePage === 'function' && !hidden(root.querySelector('.mg-infinite-loader')), 'The real pending infinite-scroll indicator remains visible');
		releasePage();
		await settleFrames(5);
		assert(grid.getState().data.rows.length === rows.length && hidden(root.querySelector('.mg-infinite-loader')), 'Completed append hides the loading indicator again');
	} finally {
		releasePage?.();
		grid.destroy();
		hostStyles.remove();
		host.remove();
	}
}

async function assertStoredColumnPreferences() {
	const root = document.createElement('div');
	document.body.appendChild(root);
	let stored = { columns: [
		{ key: 'second', width: 160, visible: false, pinned: null, label: 'Old label' },
		{ key: 'first', width: 180, visible: true, pinned: 'left', headerMenu: { sortOptions: [{ key: 'unrelated' }] } }
	] };
	const adapter = { read: () => stored, write: (key, state) => { stored = state; }, remove: () => { stored = null; } };
	const grid = new ModularGrid(root, {
		data: [{ first: 'A', second: 'B' }],
		columns: [
			{ key: 'first', label: 'First', headerMenu: { sortOptions: [{ key: 'first', label: 'First' }] } },
			{ key: 'second', label: 'Second' }
		],
		plugins: [HeaderMenuPlugin, SessionStoragePlugin],
		pluginOptions: { sessionStorage: { adapter, key: 'smoke-column-preferences', sections: ['columns'] } }
	});
	try {
		await grid.init();
		const columns = grid.getState().columns;
		assert(columns.map(column => column.key).join('|') === 'second|first' && columns[0].visible === false && columns[1].width === 180 && columns[1].pinned === 'left', 'Restore preserves stored column order, visibility, width and pinning');
		assert(columns[0].label === 'Second' && columns[1].headerMenu.sortOptions[0].key === 'first', 'Restore cannot replace current column labels or sort configuration');
		assert(stored.columns.every(column => Object.keys(column).every(key => ['key', 'visible', 'width', 'pinned'].includes(key))), 'Storage writes only user-editable column preferences');
	} finally {
		grid.destroy();
		root.remove();
	}
}

try {
	await assertInlineCellControls();
	await assertLocalFilterRows();
	await assertAutoRefresh();
	await assertStoredColumnPreferences();
	await assertStandardZones();
	await assertHostVisibilityIsolation();
	await assertIconFiltersAndStableView();
	await assertCompactFloatingMenus();
	await assertInlineFilterCaptions();
	const actionCalls = [];
	const bulkActionCalls = [];
	const exportEvents = [];
	const infiniteRequests = [];
	const detailLoadCalls = [];
	const infiniteDetailLoadCalls = [];
	let holdInfiniteResponses = false;
	let releaseInfiniteResponse = null;

	const layout = createClassicLayout({
		top: ['toolbar', 'filtersZone', 'bulkZone', 'viewZone', 'actions'],
		bottom: ['footerInfo', 'footerPaging']
	});

	document.querySelector('#test-grid').style.width = '760px';
	document.querySelector('#test-grid').style.maxWidth = '760px';

	const grid = new ModularGrid('#test-grid', {
		layout,
		data,
		pageSize: 2,
		view: {
			mode: 'table'
		},
		plugins: [
			SearchPlugin,
			FiltersPlugin,
			GroupingPlugin,
			HeaderMenuPlugin,
			PageSizePlugin,
			InfoPlugin,
			PagingPlugin,
			SelectionPlugin,
			RowActionsPlugin,
			BulkActionsPlugin,
			ExportPlugin,
			SummaryPlugin,
			ColumnVisibilityPlugin,
			CompactFiltersPlugin,
			ResetPlugin,
			CardViewPlugin,
			SplitDetailViewPlugin,
			ViewSwitcherPlugin,
			ResponsiveViewPlugin,
			RowDetailPlugin
		],
		pluginOptions: {
			search: {
				zone: 'toolbar'
			},
			filters: {
				zone: 'filtersZone',
				stateKey: 'filters',
				fields: [
					{
						key: 'status',
						label: 'Status',
						type: 'select',
						options: [
							{ value: '', label: 'All' },
							{ value: 'active', label: 'Active' },
							{ value: 'pending', label: 'Pending' }
						]
					}
				]
			},
			grouping: {
				zone: 'filtersZone',
				fields: [
					{ key: 'city', label: 'City' },
					{ key: 'status', label: 'Status' }
				],
				summary: {
					enabled: true,
					metrics: [
						{
							type: 'count',
							label: 'Rows'
						},
						{
							key: 'amount',
							type: 'sum',
							label: 'Amount sum'
						}
					]
				}
			},
			viewSwitcher: {
				zone: 'viewZone',
				include: ['table', 'cards', 'split']
			},
			rowActions: {
				headerMenu: {
					enabled: true,
					items: [
						{
							type: 'columnVisibility',
							label: 'Columns',
							showReset: true
						}
					]
				},
				items: [
					{
						key: 'inspect',
						label: 'Inspect',
						onClick({ row }) {
							actionCalls.push(row.id);
						}
					}
				]
			},
			bulkActions: {
				zone: 'bulkZone',
				items: [
					{
						key: 'bulk-inspect',
						label: 'Bulk inspect',
						onClick({ selectedRowIds }) {
							bulkActionCalls.push(selectedRowIds.slice());
						}
					}
				]
			},
			export: {
				zone: 'actions',
				exporters: [
					{ name: 'jsonreportexporter', label: 'JSON' }
				],
				scopes: [
					{ key: 'selected', label: 'Selection' },
					{ key: 'filtered', label: 'Current filtering' },
					{ key: 'all', label: 'All data' }
				],
				fields: [
					{ key: 'firstname', label: 'First name' },
					{ key: 'lastname', label: 'Last name' },
					{ key: 'email', label: 'Email' }
				],
				defaultFields: ['firstname', 'lastname'],
				onExport(request) {
					exportEvents.push(request);
				}
			},
			summary: {
				zone: 'footerInfo',
				scope: 'page',
				metrics: [
					{
						type: 'count',
						label: 'Rows'
					},
					{
						key: 'amount',
						type: 'sum',
						label: 'Amount sum'
					}
				]
			},
			rowDetail: {
				rowIdKey: 'id',
				asyncDetail: {
					load({ row }) {
						detailLoadCalls.push(row.id);

						return waitTwoFrames().then(() => {
							return {
								text: `Async detail for ${row.firstname}`
							};
						});
					},
					render({ payload }) {
						const detail = document.createElement('div');
						detail.textContent = payload.text;
						return detail;
					},
					renderLoading({ row }) {
						const detail = document.createElement('div');
						detail.textContent = `Loading detail for ${row.firstname}...`;
						return detail;
					}
				}
			},
			splitDetailView: {
				rowIdKey: 'id',
				titleKey: 'person',
				subtitleKey: 'city',
				previewKeys: ['notes', 'description']
			},
			responsiveView: {
				breakpoint: 10,
				narrowMode: 'cards',
				wideModeFallback: 'table'
			}
		},
		columns: [
			{
				key: 'person',
				label: 'Person',
				width: 240,
				headerMenu: {
					defaultSortKey: 'lastname',
					defaultSortDirection: 'asc',
					sortOptions: [
						{ key: 'lastname', label: 'Last name' },
						{ key: 'firstname', label: 'First name' },
						{ key: 'email', label: 'Email' }
					]
				},
				render(value, row) {
					const wrapper = document.createElement('div');
					wrapper.textContent = `${row.firstname} ${row.lastname}`;
					return wrapper;
				}
			},
			{
				key: 'city',
				label: 'City',
				width: '12rem',
				headerMenu: {
					defaultSortKey: 'city',
					sortOptions: [
						{ key: 'city', label: 'City' }
					]
				}
			},
			{
				key: 'status_display',
				label: 'Status',
				width: 170,
				headerMenu: {
					defaultSortKey: 'status',
					sortOptions: [
						{ key: 'status', label: 'Status' }
					]
				},
				render(value, row) {
					const wrapper = document.createElement('div');
					wrapper.textContent = row.status;
					return wrapper;
				}
			},
			{
				key: 'amount_display',
				label: 'Amount',
				width: 150,
				headerMenu: {
					defaultSortKey: 'amount',
					sortOptions: [
						{ key: 'amount', label: 'Amount' }
					]
				},
				render(value, row) {
					const wrapper = document.createElement('div');
					wrapper.textContent = String(row.amount);
					return wrapper;
				}
			},
			{
				key: 'notes',
				label: 'Notes',
				minWidth: 280,
				maxWidth: 320,
				textDisplay: 'ellipsis',
				headerMenu: {
					defaultSortKey: 'notes',
					sortOptions: [
						{ key: 'notes', label: 'Notes' }
					]
				}
			},
			{
				key: 'description',
				label: 'Description',
				width: 320,
				textDisplay: {
					strategy: 'clamp',
					lines: 2,
					expandable: true
				},
				headerMenu: {
					defaultSortKey: 'description',
					sortOptions: [
						{ key: 'description', label: 'Description' }
					]
				}
			},
			{
				key: 'trailing_note',
				label: 'Trailing note',
				width: '18rem',
				visible: false,
				textDisplay: 'ellipsis',
				headerMenu: {
					defaultSortKey: 'trailing_note',
					sortOptions: [
						{ key: 'trailing_note', label: 'Trailing note' }
					]
				}
			}
		]
	});


	await grid.init();
	await settleFrames(2);

	const tableScroll = document.querySelector('#test-grid .mg-table-scroll');
	const initialRows = Array.from(document.querySelectorAll('#test-grid tbody tr.mg-row'));
	const selectionHeaderCell = document.querySelector('#test-grid thead .mg-selection-toggle')?.closest('th');
	const rowActionsHeaderCellInitial = document.querySelector('#test-grid thead .mg-row-actions .mg-row-actions-trigger')?.closest('th');
	const personHeaderCellInitial = getHeaderCell('person');
	const cityHeaderCellInitial = getHeaderCell('city');
	const amountHeaderCellInitial = getHeaderCell('amount_display');
	const notesHeaderCellInitial = getHeaderCell('notes');
	const firstPersonBodyCell = document.querySelector('#test-grid tbody [data-mg-column-key="person"]');
	const firstNotesBodyCell = document.querySelector('#test-grid tbody [data-mg-column-key="notes"]');
	const selectionResizeHandle = selectionHeaderCell?.querySelector('.mg-column-resize-handle');
	const rowActionsResizeHandle = rowActionsHeaderCellInitial?.querySelector('.mg-column-resize-handle');
	const personResizeHandle = personHeaderCellInitial?.querySelector('.mg-column-resize-handle');
	const amountReorderSurfaceInitial = amountHeaderCellInitial;
	const personWidthBeforeResize = personHeaderCellInitial?.getBoundingClientRect().width || 0;

	const layoutRoot = document.querySelector('#test-grid .mg-layout-root');
	const visibleZones = Array.from(layoutRoot.querySelectorAll('.mg-zone')).filter((zone) => zone.getBoundingClientRect().height > 0);
	assert(visibleZones.length > 0 && visibleZones.every((zone) => {
		const style = getComputedStyle(zone);
		return style.paddingLeft === '0px' && style.paddingRight === '0px'
			&& style.paddingTop === '0px' && style.paddingBottom === '0px' && style.flexDirection === 'row' && style.alignItems === 'center'
			&& ['Top', 'Right', 'Bottom', 'Left'].every((side) => style[`border${side}Width`] === '0px');
	}), 'Grid zones are horizontal with no padding or frame');
	assert(getComputedStyle(layoutRoot).rowGap === '10px', 'Grid stack uses a 10px vertical gap between zones and view');
	assert(visibleZones.every(zone => getComputedStyle(zone).columnGap === '8px'), 'Grid controls retain the 8px horizontal gap');
	const visibleLayoutChildren = Array.from(layoutRoot.children).filter(node => node.getBoundingClientRect().height > 0);
	assert(visibleLayoutChildren.slice(1).every((node, i) => Math.abs(node.getBoundingClientRect().top - visibleLayoutChildren[i].getBoundingClientRect().bottom - 10) < 1), 'Actual visible layout children are vertically separated by 10px');
	const emptyZone = document.createElement('div');
	emptyZone.className = 'mg-zone smoke-empty-zone';
	emptyZone.dataset.zone = 'smokeEmpty';
	const zoneStyles = document.createElement('style');
	zoneStyles.textContent = '.mg-layout-root .smoke-empty-zone { display: flex; }';
	layoutRoot.appendChild(emptyZone);
	document.head.appendChild(zoneStyles);
	try {
		assert(getComputedStyle(emptyZone).display === 'none', 'Empty zone remains hidden with consuming panel flex styling');
	}
	finally {
		emptyZone.remove();
		zoneStyles.remove();
	}

	assertBoxSizingIsolation(document.querySelector('#test-grid'));
	assertTableBordersWithHostStyles(document.querySelector('#test-grid'), 'Initial table');
	assert(!!tableScroll, 'Table view renders a horizontal scroll container');
	assert(tableScroll.scrollWidth > tableScroll.clientWidth, 'Wide table content can overflow horizontally inside the scroll container');
	assert(selectionHeaderCell?.classList.contains('mg-cell-pinned-left') === true, 'Selection header column is pinned left by default');
	assert(rowActionsHeaderCellInitial?.classList.contains('mg-cell-pinned-right') === true, 'Row actions header column is pinned right by default');

	const pinnedLeftHeaderRectBeforeScroll = selectionHeaderCell?.getBoundingClientRect();
	const pinnedRightHeaderRectBeforeScroll = rowActionsHeaderCellInitial?.getBoundingClientRect();
	const unpinnedHeaderRectBeforeScroll = cityHeaderCellInitial?.getBoundingClientRect();

	tableScroll.scrollLeft = 180;
	await settleFrames(2);

	const pinnedLeftHeaderRectAfterScroll = selectionHeaderCell?.getBoundingClientRect();
	const pinnedRightHeaderRectAfterScroll = rowActionsHeaderCellInitial?.getBoundingClientRect();
	const unpinnedHeaderRectAfterScroll = cityHeaderCellInitial?.getBoundingClientRect();

	assert(
		Math.abs((pinnedLeftHeaderRectAfterScroll?.left || 0) - (pinnedLeftHeaderRectBeforeScroll?.left || 0)) < 2,
		'Pinned left header cell stays fixed during horizontal scroll'
	);
	assert(
		Math.abs((pinnedRightHeaderRectAfterScroll?.right || 0) - (pinnedRightHeaderRectBeforeScroll?.right || 0)) < 2,
		'Pinned right header cell stays fixed during horizontal scroll'
	);
	assert(
		(unpinnedHeaderRectAfterScroll?.left || 0) < (unpinnedHeaderRectBeforeScroll?.left || 0) - 40,
		'Unpinned header cells continue to scroll horizontally'
	);

	tableScroll.scrollLeft = 0;
	await settleFrames(2);

	assert(personHeaderCellInitial?.style.width === '240px', 'Numeric column width configuration is applied to the header cell');
	assert(personHeaderCellInitial?.style.minWidth === '240px', 'Numeric column width configuration also applies a matching header min-width');
	assert(cityHeaderCellInitial?.style.width === '12rem', 'String based column width configuration is applied to the header cell');
	assert(notesHeaderCellInitial?.style.minWidth === '280px', 'Column minWidth configuration is applied to the header cell');
	assert(notesHeaderCellInitial?.style.maxWidth === '320px', 'Column maxWidth configuration is applied to the header cell');
	assert(firstPersonBodyCell?.style.width === '240px', 'Numeric column width configuration is also applied to body cells');
	assert(firstNotesBodyCell?.style.minWidth === '280px', 'Column minWidth configuration is also applied to body cells');
	assert(firstNotesBodyCell?.style.maxWidth === '320px', 'Column maxWidth configuration is also applied to body cells');
	assert(!selectionResizeHandle, 'Selection utility column does not render a resize handle');
	assert(!rowActionsResizeHandle, 'Row actions utility column does not render a resize handle');
	assert(!!personResizeHandle, 'Regular data columns render a resize handle');
	assert(amountReorderSurfaceInitial?.classList.contains('mg-header-cell-reorderable'), 'Regular data column header is a reorder surface');
	assert(!document.querySelector('#test-grid .mg-column-reorder-handle'), 'Column headers do not render separate reorder handles');
	assert(!selectionHeaderCell.classList.contains('mg-header-cell-reorderable') && !rowActionsHeaderCellInitial.classList.contains('mg-header-cell-reorderable'), 'Utility column headers cannot be reordered');
	assert(getComputedStyle(amountReorderSurfaceInitial).cursor === 'grab', 'Free header area displays the grab cursor');
	assert(getComputedStyle(amountReorderSurfaceInitial.querySelector('.mg-header-label-button')).cursor === 'pointer', 'Header label displays the sort cursor');
	assert(getComputedStyle(amountReorderSurfaceInitial.querySelector('.mg-header-menu-trigger')).cursor === 'pointer', 'Header menu retains the pointer cursor');
	assert(getComputedStyle(personResizeHandle).cursor === 'col-resize', 'Resize area retains the resize cursor');

	for (const control of amountReorderSurfaceInitial.querySelectorAll('button, summary')) {
		control.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
		assert(!amountReorderSurfaceInitial.draggable, 'Interactive header controls do not arm column dragging');
	}

	dispatchMouseEvent(personResizeHandle, 'mousedown', 400, 10);
	dispatchMouseEvent(window, 'mousemove', 460, 10);
	dispatchMouseEvent(window, 'mouseup', 460, 10);
	await settleFrames(2);

	const resizedPersonWidth = grid.getState().columns.find((column) => column.key === 'person').width;
	assert(resizedPersonWidth > personWidthBeforeResize, 'Dragging the resize handle updates the stored column width');
	assert(getHeaderCell('person')?.style.width === `${resizedPersonWidth}px`, 'Resized column width is applied again after rerender');

	const reorderDataTransfer = createDataTransferStub();
	const currentPersonHeaderCell = getHeaderCell('person');
	const personHeaderRect = currentPersonHeaderCell.getBoundingClientRect();
	const amountReorderSurface = getHeaderCell('amount_display');

	assert(amountReorderSurface.classList.contains('mg-header-cell-reorderable'), 'Reorder surface is still available after rerender');
	amountReorderSurface.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
	assert(amountReorderSurface.draggable, 'Pointer down in free header area arms native dragging');

	dispatchDragEvent(amountReorderSurface, 'dragstart', {
		dataTransfer: reorderDataTransfer,
		clientX: 0,
		clientY: 0
	});
	dispatchDragEvent(currentPersonHeaderCell, 'dragover', {
		dataTransfer: reorderDataTransfer,
		clientX: personHeaderRect.left + 4,
		clientY: personHeaderRect.top + 4
	});
	dispatchDragEvent(currentPersonHeaderCell, 'drop', {
		dataTransfer: reorderDataTransfer,
		clientX: personHeaderRect.left + 4,
		clientY: personHeaderRect.top + 4
	});
	await settleFrames(2);

	const visibleHeaderOrderAfterReorder = getVisibleHeaderColumnKeys();

	assert(
		visibleHeaderOrderAfterReorder.indexOf('amount_display') < visibleHeaderOrderAfterReorder.indexOf('person'),
		'Drag and drop can move a visible data column before another visible data column'
	);
	assert(
		grid.getState().columns.findIndex((column) => column.key === 'amount_display') < grid.getState().columns.findIndex((column) => column.key === 'person'),
		'Column reorder updates the shared column state order'
	);

	const rowActionsOrderState = await openRowActionsHeaderMenu(2);

	assert(rowActionsOrderState.details?.open === true, 'Row-actions header column selector opens after reorder');
	assert(!!rowActionsOrderState.menu, 'Row-actions header column selector menu is available after reorder');

	const selectorLabelsAfterReorder = Array.from(
		rowActionsOrderState.menu?.querySelectorAll('.mg-checkbox-row span') || []
	).map((node) => {
		return node.textContent.trim();
	});

	assert(selectorLabelsAfterReorder.length > 0, 'Row-actions header column selector renders checkbox entries');
	assert(
		selectorLabelsAfterReorder.indexOf('Amount') < selectorLabelsAfterReorder.indexOf('Person'),
		'Column selector order stays synchronized with the reordered columns'
	);

	grid.execute('moveColumn', {
		fromKey: 'amount_display',
		toKey: 'person',
		position: 'after'
	});
	await settleFrames(2);

	const visibleHeaderOrderAfterRestore = getVisibleHeaderColumnKeys();

	assert(
		visibleHeaderOrderAfterRestore.indexOf('person') < visibleHeaderOrderAfterRestore.indexOf('amount_display'),
		'Column order can be restored for the remaining smoke assertions'
	);

	const keyboardOrder = getVisibleHeaderColumnKeys();
	const keyboardHeader = getHeaderCell('amount_display');
	keyboardHeader.focus();
	keyboardHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
	await settleFrames(2);
	assert(getVisibleHeaderColumnKeys().indexOf('amount_display') === keyboardOrder.indexOf('amount_display') - 1, 'Focused header moves left with ArrowLeft');
	assert(document.activeElement === getHeaderCell('amount_display'), 'Keyboard reordering retains focus on the moved column');
	getHeaderCell('amount_display').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
	await settleFrames(2);
	assert(getVisibleHeaderColumnKeys().join('|') === keyboardOrder.join('|'), 'ArrowRight restores the original column order');

	const moveMenu = await openHeaderMenuForColumn('amount_display', 2);
	const moveBefore = findActionByKey(moveMenu.menu, 'move-column-before');
	assert(!!moveBefore, 'Existing header menu offers a single-click column move');
	dispatchClick(moveBefore);
	await settleFrames(2);
	assert(getVisibleHeaderColumnKeys().indexOf('amount_display') === keyboardOrder.indexOf('amount_display') - 1, 'Header menu can move a column without dragging');
	const restoreMenu = await openHeaderMenuForColumn('amount_display', 2);
	const moveAfter = findActionByKey(restoreMenu.menu, 'move-column-after');
	assert(!!moveAfter, 'Header menu offers the opposite move after rerender');
	dispatchClick(moveAfter);
	await settleFrames(2);
	assert(getVisibleHeaderColumnKeys().join('|') === keyboardOrder.join('|'), 'Header menu restores column order');

	assert(document.querySelectorAll('#test-grid tbody tr.mg-row').length === 2, 'First grid renders first page with 2 data rows');
	assert(initialRows[0]?.classList.contains('mg-row-odd') === true, 'First visible table row gets the odd zebra class');
	assert(initialRows[1]?.classList.contains('mg-row-even') === true, 'Second visible table row gets the even zebra class');
	assert(document.querySelectorAll('#test-grid input[type="search"]').length === 1, 'Search plugin renders into the layout');
	assert(document.querySelectorAll('#test-grid thead .mg-selection-toggle input[type="checkbox"]').length === 1, 'Selection plugin renders a header checkbox');
	assert(document.querySelectorAll('#test-grid .mg-row-actions').length > 0, 'Row actions plugin renders action menus');
	assert(document.querySelectorAll('#test-grid .mg-view-switcher button').length >= 3, 'View switcher renders available views');
	assert(document.querySelectorAll('#test-grid .mg-summary-item').length === 2, 'Summary plugin renders configured metrics');
	assert(document.querySelectorAll('#test-grid .mg-export-button').length === 1, 'Export plugin renders configured export button');
	const paletteRoot = document.querySelector('#test-grid');
	const paletteSearch = paletteRoot.querySelector('input[type="search"].mg-input');
	const paletteSelect = paletteRoot.querySelector('.mg-filter-group select.mg-select');
	const paletteButton = paletteRoot.querySelector('.mg-view-switcher button.mg-button');
	const paletteExport = paletteRoot.querySelector('.mg-export-button');
	const paletteGridStyles = document.querySelector('link[rel="stylesheet"]');
	const paletteHostStyle = document.createElement('style');
	paletteHostStyle.textContent = 'button, select, option { background: #dce5ec; }';
	const paletteHostButton = document.createElement('button');
	const paletteHostSelect = document.createElement('select');
	paletteHostSelect.append(new Option('Host option', 'host'));
	document.body.append(paletteHostButton, paletteHostSelect);
	try {
		for (const hostFirst of [true, false]) {
			if (hostFirst) paletteGridStyles.before(paletteHostStyle);
			else paletteGridStyles.after(paletteHostStyle);
			const order = hostFirst ? 'host CSS first' : 'host CSS last';
			assert(getComputedStyle(paletteSearch).backgroundColor === 'rgb(255, 255, 255)', `Search stays white (${order})`);
			assert(getComputedStyle(paletteSelect).backgroundColor === 'rgb(248, 249, 250)' && getComputedStyle(paletteButton).backgroundColor === 'rgb(248, 249, 250)', `Neutral selects and ordinary buttons share the selection palette (${order})`);
			assert(Array.from(paletteSelect.options).every(option => getComputedStyle(option).backgroundColor === 'rgb(255, 255, 255)' && getComputedStyle(option).color === 'rgb(34, 34, 34)'), `Native option backgrounds remain white (${order})`);
			assert(getComputedStyle(paletteExport).backgroundColor === 'rgb(25, 135, 84)' && getComputedStyle(paletteExport.closest('details')).marginInlineStart === '0px', `Export stays green and follows normal toolbar flow (${order})`);
			assert([paletteHostButton, paletteHostSelect, paletteHostSelect.options[0]].every(element => getComputedStyle(element).backgroundColor === 'rgb(220, 229, 236)'), `Unrelated host controls keep their own surface (${order})`);
		}
	} finally {
		paletteHostStyle.remove();
		paletteHostButton.remove();
		paletteHostSelect.remove();
	}
	assert(document.querySelectorAll('#test-grid .mg-header-menu-trigger').length >= 1, 'Header menu renders in data headers');
	assert(document.querySelectorAll('#test-grid .mg-filter-group').length === 1, 'Filters plugin renders configured filter control');

	const firstEllipsisCell = document.querySelector('#test-grid tbody tr.mg-row .mg-text-display-ellipsis');
	assert(!!firstEllipsisCell, 'Table view renders ellipsis wrapper for configured long-text columns');
	assert(firstEllipsisCell.title.includes('Alice note content'), 'Ellipsis wrapper exposes the full value as title text');

	const firstClampCell = document.querySelector('#test-grid tbody tr.mg-row .mg-text-display-clamp');
	assert(!!firstClampCell, 'Table view renders clamp wrapper for configured long-text columns');

	const firstClampToggle = document.querySelector('#test-grid tbody tr.mg-row .mg-text-display-toggle');
	assert(!!firstClampToggle, 'Clamp strategy renders an expand toggle button when configured');
	assert(firstClampToggle.textContent === 'More', 'Clamp strategy starts in collapsed mode');

	const clampStateKey = firstClampToggle.dataset.mgTextDisplayToggleKey;
	dispatchClick(firstClampToggle);
	await settleFrames(2);

	assert(grid.getState().textDisplay.expanded[clampStateKey] === true, 'Clamp toggle stores expanded state in the grid state');
	assert(document.querySelector(`#test-grid [data-mg-text-display-key="${clampStateKey}"]`)?.classList.contains('mg-text-display-expanded') === true, 'Expanded clamp cell receives the expanded class');
	assert(document.querySelector(`#test-grid [data-mg-text-display-toggle-key="${clampStateKey}"]`)?.textContent === 'Less', 'Clamp toggle button switches to collapse label');

	dispatchClick(document.querySelector(`#test-grid [data-mg-text-display-toggle-key="${clampStateKey}"]`));
	await settleFrames(2);

	assert(grid.getState().textDisplay.expanded[clampStateKey] === false, 'Clamp toggle can collapse the state again');

	const firstRowActionMenuButton = document.querySelector('#test-grid tbody tr.mg-row .mg-row-action-button');
	assert(
		firstRowActionMenuButton
		&& firstRowActionMenuButton.classList.contains('mg-menu-action')
		&& !firstRowActionMenuButton.classList.contains('mg-button'),
		'Row action menu items use the unified lightweight menu style'
	);

	grid.setState({
		query: {
			sortKey: '',
			sortDirection: 'asc',
			page: 1
		}
	});
	await settleFrames(2);

	assert(grid.getState().query.sortKey === '', 'Sort baseline is reset before header-label sorting test');

	let personHeaderCell = getHeaderCell('person');
	assert(!!personHeaderCell, 'Person header cell exists');

	const personHeaderButton = personHeaderCell.querySelector('.mg-header-label-button');
	assert(!!personHeaderButton, 'Person header label button exists');

	dispatchClick(personHeaderButton);
	await settleFrames(2);

	assert(grid.getState().query.sortKey === 'lastname' && grid.getState().query.sortDirection === 'asc', 'Header label click sorts by configured default field');
	assert(document.querySelectorAll('#test-grid .mg-header-menu-label-sub').length === 1, 'Only the active sorted header shows a sort hint');
	assert(document.querySelector('#test-grid .mg-header-menu-label-sub').textContent.includes('Last name'), 'Active header sort hint shows the configured database field');
	const sortedHeader = getHeaderCell('person');
	const labelRect = sortedHeader.querySelector('.mg-header-label-button').getBoundingClientRect();
	const hintRect = sortedHeader.querySelector('.mg-header-menu-label-sub').getBoundingClientRect();
	assert(Math.abs(labelRect.left - hintRect.left) < 1, 'Column label and sort hint have the same left edge');
	assert(hintRect.width < sortedHeader.getBoundingClientRect().width, 'Sort hint does not cover the free reorder area');
	assert(getComputedStyle(sortedHeader.querySelector('.mg-header-menu-label-sub')).cursor === 'pointer', 'Sort hint is an interactive sort target');

	personHeaderCell = getHeaderCell('person');
	const personHeaderMenuTrigger = personHeaderCell.querySelector('.mg-header-menu-trigger');
	assert(!!personHeaderMenuTrigger, 'Person header menu trigger exists');

	let headerMenuState = await openHeaderMenuForColumn('person', 2);
	let personHeaderMenu = headerMenuState.menu;
	const personHeaderMenuRect = personHeaderMenu?.getBoundingClientRect();

	assert(personHeaderMenu?.classList.contains('mg-dropdown-menu-floating') === true, 'Header dropdown is promoted to floating positioning');
	assert(window.getComputedStyle(personHeaderMenu).position === 'fixed', 'Header dropdown uses fixed positioning to escape clipping containers');
	assert(personHeaderMenu.parentElement === document.body && [personHeaderMenu, ...personHeaderMenu.querySelectorAll('*')].every((element) => {
		return getComputedStyle(element).boxSizing === 'border-box';
	}), 'Body-mounted header dropdown and descendants retain border-box sizing');
	assert((personHeaderMenuRect?.left || 0) >= 0 && (personHeaderMenuRect?.right || 0) <= window.innerWidth, 'Header dropdown stays inside the viewport horizontally');
	assert((personHeaderMenuRect?.bottom || 0) <= window.innerHeight, 'Header dropdown stays inside the viewport vertically');

	const personSortActions = Array.from(personHeaderMenu?.querySelectorAll('[data-mg-header-menu-action^="sort-"]') || []);
	assert(personSortActions.length === 6, 'Person header menu exposes 6 sort actions for lastname, firstname and email');
	assert(
		personSortActions.every((button) => {
			return button.classList.contains('mg-menu-action') && !button.classList.contains('mg-button');
		}),
		'Header menu sort actions use the unified lightweight menu style'
	);

	const headerActionKeys = Array.from(personHeaderMenu.querySelectorAll('[data-mg-header-menu-action]'), button => button.dataset.mgHeaderMenuAction);
	const clearSortIndex = headerActionKeys.indexOf('clear-sort');
	assert(clearSortIndex === personSortActions.length, 'Clear sort immediately follows all data sort actions');
	assert(headerActionKeys.slice(clearSortIndex + 1).every(key => !key.startsWith('sort-')), 'Column arrangement follows the entire data sort section');
	assert(!personHeaderMenu.querySelector('.mg-header-menu-title') && personHeaderMenuTrigger.getAttribute('aria-label')?.startsWith('Column menu:'), 'Header menu has no redundant title and retains its accessible trigger name');
	assert(personHeaderMenu.querySelector('[data-mg-menu-group="sort"] .mg-header-menu-section-title')?.textContent === 'Data sorting' && personHeaderMenu.querySelector('[data-mg-menu-group="arrangement"] .mg-header-menu-section-title')?.textContent === 'Column arrangement', 'Header menu has visible sorting and arrangement section headings');
	assert([...personHeaderMenu.querySelectorAll('.mg-header-menu-action')].every(button => button.querySelector('svg.mg-icon[aria-hidden="true"] path') && getComputedStyle(button).marginTop === '0px' && button.getBoundingClientRect().height >= 24 && button.getBoundingClientRect().height <= 32), 'Standard header actions have Bootstrap icons and compact independent button geometry');
	const menuTriggers = [personHeaderMenuTrigger, document.querySelector('#test-grid thead .mg-row-actions-trigger'), document.querySelector('#test-grid tbody .mg-row-actions-trigger')];
	const menuStyleProperties = ['fontSize', 'fontWeight', 'color', 'lineHeight', 'width', 'height'];
	assert(menuTriggers.every(trigger => menuStyleProperties.every(property => getComputedStyle(trigger)[property] === getComputedStyle(menuTriggers[0])[property])), 'Column header, visibility and row menus share the same icon style');
	const standardView = document.querySelector('#test-grid .mg-view');
	standardView.classList.add('mg-admin-table-view');
	const adminScroll = standardView.querySelector('.mg-table-scroll');
	assert(getComputedStyle(standardView).borderTopWidth === '0px' && Math.abs(adminScroll.getBoundingClientRect().height - (window.innerWidth <= 900 ? 420 : 540)) < 1, 'Standard admin view is borderless with a stable scroll height');
	const label = createCellLabel('Example', { icon: 'robot' });
	const enabledPill = createStatusPill('Aktiv', 'enabled');
	const disabledPill = createStatusPill('Inaktiv', 'disabled');
	assert(label.textContent === 'Example' && label.querySelector('svg.mg-icon[aria-hidden="true"] path'), 'Cell label has a decorative Bootstrap type icon and preserves the value');
	assert(enabledPill.classList.contains('mg-pill-success') && disabledPill.classList.contains('mg-pill-neutral') && enabledPill.textContent === 'Aktiv', 'Status tone is based on the technical status, not the translated label');
	assert(createCellPills('a,b,c', { limit: 2 }).textContent === 'ab+1' && createCellPill('<data>').textContent === '<data>', 'Shared pill renderers preserve data as text and support limited lists');
	standardView.classList.remove('mg-admin-table-view');

	const pinLeftAction = findActionByKey(personHeaderMenu, 'pin-left');
	assert(!!pinLeftAction, 'Leftmost unpinned visible column exposes the pin-left action');
	assert(!findActionByKey(personHeaderMenu, 'pin-right'), 'Non-rightmost visible column does not expose the pin-right action');

	const emailDescAction = findActionByKey(personHeaderMenu, 'sort-email-desc');
	assert(!!emailDescAction, 'Configured email descending sort action exists');

	dispatchClick(emailDescAction);
	await settleFrames(2);

	assert(grid.getState().query.sortKey === 'email' && grid.getState().query.sortDirection === 'desc', 'Header menu can sort by configured secondary field');
	assert(document.querySelector('#test-grid .mg-header-menu-label-sub').textContent.includes('Email'), 'Active header sort hint switches to the selected database field');
	let activeSortHint = getHeaderCell('person').querySelector('.mg-header-menu-label-sub');
	activeSortHint.focus();
	dispatchClick(activeSortHint);
	await settleFrames(2);
	assert(grid.getState().query.sortKey === 'email' && grid.getState().query.sortDirection === 'asc', 'Sort hint click reverses the active secondary field, not the default field');
	activeSortHint = getHeaderCell('person').querySelector('.mg-header-menu-label-sub');
	assert(document.activeElement === activeSortHint, 'Sort hint retains keyboard focus after reversing direction');
	dispatchClick(activeSortHint);
	await settleFrames(2);
	assert(grid.getState().query.sortKey === 'email' && grid.getState().query.sortDirection === 'desc', 'Second sort hint click restores the active sort direction');

	headerMenuState = await openHeaderMenuForColumn('person', 1);
	personHeaderMenu = headerMenuState.menu;
	const personPinLeftAction = findActionByKey(personHeaderMenu, 'pin-left');

	assert(!!personPinLeftAction, 'Pin-left action is available after reopening the person header menu');

	dispatchClick(personPinLeftAction);
	await settleFrames(2);

	assert(grid.getState().columns.find((column) => column.key === 'person').pinned === 'left', 'Header menu can pin the current left boundary column to the left side');
	assert(document.querySelector('#test-grid thead [data-mg-column-key="person"]')?.classList.contains('mg-cell-pinned-left') === true, 'Pinned left header cell receives the sticky left class');
	assert(document.querySelector('#test-grid tbody [data-mg-column-key="person"]')?.classList.contains('mg-cell-pinned-left') === true, 'Pinned left body cells receive the sticky left class');

	let descriptionHeaderCell = getHeaderCell('description');
	let descriptionMenuState = await openHeaderMenuForColumn('description', 1);
	let descriptionHeaderMenu = descriptionMenuState.menu;
	const pinRightAction = findActionByKey(descriptionHeaderMenu, 'pin-right');

	assert(!!pinRightAction, 'Rightmost unpinned visible column exposes the pin-right action');

	dispatchClick(pinRightAction);
	await settleFrames(2);

	assert(grid.getState().columns.find((column) => column.key === 'description').pinned === 'right', 'Header menu can pin the current right boundary column to the right side');
	assert(document.querySelector('#test-grid thead [data-mg-column-key="description"]')?.classList.contains('mg-cell-pinned-right') === true, 'Pinned right header cell receives the sticky right class');
	assert(document.querySelector('#test-grid tbody [data-mg-column-key="description"]')?.classList.contains('mg-cell-pinned-right') === true, 'Pinned right body cells receive the sticky right class');

	headerMenuState = await openHeaderMenuForColumn('person', 1);
	personHeaderMenu = headerMenuState.menu;

	assert(!!findActionByKey(personHeaderMenu, 'unpin-left'), 'The outermost pinned-left column exposes the unpin-left action');

	descriptionHeaderCell = getHeaderCell('description');
	descriptionMenuState = await openHeaderMenuForColumn('description', 1);
	descriptionHeaderMenu = descriptionMenuState.menu;

	assert(!!findActionByKey(descriptionHeaderMenu, 'unpin-right'), 'The outermost pinned-right column exposes the unpin-right action');

	let rowActionsHeaderState = await openRowActionsHeaderMenu(2);
	let rowActionsHeaderMenu = rowActionsHeaderState.details;
	let rowActionsDropdown = rowActionsHeaderState.menu;
	const rowActionsDropdownRect = rowActionsDropdown?.getBoundingClientRect();

	assert(rowActionsHeaderMenu?.open === true, 'Row-actions header menu opens successfully');
	assert(rowActionsDropdown?.classList.contains('mg-dropdown-menu-floating') === true, 'Row-actions header menu also uses floating positioning');
	assert(window.getComputedStyle(rowActionsDropdown).position === 'fixed', 'Row-actions header menu uses fixed positioning');
	assert(window.getComputedStyle(rowActionsDropdown).overflowY === 'auto', 'Floating row-actions dropdown is vertically scrollable');
	assert(parseFloat(rowActionsDropdown?.style.maxHeight || '0') > 0, 'Floating row-actions dropdown receives a computed max height');
	assert((rowActionsDropdownRect?.right || 0) <= window.innerWidth, 'Row-actions dropdown stays inside the viewport horizontally');

	const trailingNoteVisibilityRow = findCheckboxRowByText(rowActionsDropdown, 'Trailing note');
	assert(!!trailingNoteVisibilityRow, 'Hidden trailing column exists in the row-actions header column selector');

	const trailingNoteCheckbox = trailingNoteVisibilityRow.querySelector('input');
	dispatchClick(trailingNoteCheckbox);
	await settleFrames(2);

	rowActionsHeaderMenu = document.querySelector('#test-grid thead details.mg-row-actions');
	assert(rowActionsHeaderMenu?.open === true, 'Row-actions header menu stays open after toggling a column checkbox');

	assert(grid.getState().columns.find((column) => column.key === 'trailing_note').visible === true, 'Row-actions header menu can reveal a hidden trailing column');
	assert(grid.getState().columns.find((column) => column.key === 'trailing_note').pinned === 'right', 'A newly visible column further right than the current pinned-right boundary is auto-pinned right');
	assert(document.querySelector('#test-grid thead [data-mg-column-key="trailing_note"]')?.classList.contains('mg-cell-pinned-right') === true, 'Auto-pinned trailing header cell receives the sticky right class');
	assert(getHeaderCell('trailing_note')?.style.width === '18rem', 'String based width configuration also works for newly shown columns');

	rowActionsHeaderState = await openRowActionsHeaderMenu(1);
	rowActionsDropdown = rowActionsHeaderState.menu;

	const unpinAllAction = findRowActionsHeaderActionByKey(rowActionsDropdown, 'unpin-all');
	assert(!!unpinAllAction, 'Row-actions header menu exposes the unpin-all action when pinned data columns exist');

	dispatchClick(unpinAllAction);
	await settleFrames(2);

	assert(!grid.getState().columns.find((column) => column.key === 'person').pinned, 'Unpin all clears left-side data pinning');
	assert(!grid.getState().columns.find((column) => column.key === 'description').pinned, 'Unpin all clears right-side data pinning');
	assert(!grid.getState().columns.find((column) => column.key === 'trailing_note').pinned, 'Unpin all also clears auto-added right-side pinning');
	assert(document.querySelector('#test-grid thead .mg-selection-toggle')?.closest('th')?.classList.contains('mg-cell-pinned-left') === true, 'Unpin all does not remove the default pinned selection column');
	assert(document.querySelector('#test-grid thead .mg-row-actions .mg-row-actions-trigger')?.closest('th')?.classList.contains('mg-cell-pinned-right') === true, 'Unpin all does not remove the default pinned row-actions column');

	rowActionsHeaderState = await openRowActionsHeaderMenu(1);
	rowActionsDropdown = rowActionsHeaderState.menu;

	const cityVisibilityRow = findCheckboxRowByText(rowActionsDropdown, 'City');
	assert(!!cityVisibilityRow, 'City visibility row exists in row-actions header menu');

	const cityVisibilityCheckbox = cityVisibilityRow.querySelector('input');
	dispatchClick(cityVisibilityCheckbox);
	await settleFrames(2);

	assert(document.querySelector('#test-grid thead details.mg-row-actions')?.open === true, 'Row-actions header menu also stays open after toggling another visible column');
	assert(grid.getState().columns.find((column) => column.key === 'city').visible === false, 'Row actions header menu can toggle column visibility');

	const toolbarColumnVisibilityState = await openToolbarColumnVisibilityMenu(2);
	const toolbarColumnVisibilityMenu = toolbarColumnVisibilityState.details;
	const toolbarColumnVisibilityDropdown = toolbarColumnVisibilityState.menu;

	assert(toolbarColumnVisibilityMenu?.open === true, 'Toolbar column-visibility menu opens successfully');
	assert(toolbarColumnVisibilityDropdown?.classList.contains('mg-dropdown-menu-floating') === true, 'Toolbar column-visibility menu also uses floating positioning');

	const toolbarCityRow = findCheckboxRowByText(toolbarColumnVisibilityDropdown, 'City');
	dispatchClick(toolbarCityRow.querySelector('input'));
	await settleFrames(2);

	assert(document.querySelector('#test-grid details.mg-column-visibility')?.open === true, 'Toolbar column-visibility menu stays open after toggling a checkbox');

	const hoveredStatusHeader = getHeaderCell('status_display');
	dispatchMouseEvent(hoveredStatusHeader, 'mouseenter', 0, 0);
	await settleFrames(1);

	assert(hoveredStatusHeader?.classList.contains('mg-column-hover') === true, 'Hovered header cell receives the column-hover class');
	assert(document.querySelector('#test-grid tbody [data-mg-column-key="status_display"]')?.classList.contains('mg-column-hover') === true, 'Hovered header also highlights body cells in the same column');

	dispatchMouseEvent(hoveredStatusHeader, 'mouseleave', 0, 0);
	await settleFrames(1);

	const firstDataRow = document.querySelector('#test-grid tbody tr.mg-row');
	dispatchClick(firstDataRow);
	await settleFrames(1);

	const firstAsyncDetail = document.querySelector('#test-grid .mg-row-detail');

	assert(document.querySelectorAll('#test-grid .mg-row-detail').length === 1, 'Row detail renders inline in table view');
	assert(document.querySelector('#test-grid tbody tr.mg-detail-row')?.classList.contains('mg-detail-row-odd') === true, 'Detail row keeps the zebra parity class of its owning row');
	assert(firstAsyncDetail?.classList.contains('mg-row-detail-loading') === true, 'Async row detail starts in the loading state');
	assert(firstAsyncDetail?.classList.contains('mg-row-detail-level-1') === true, 'Async row detail receives the configured level class');
	assert(hasVisiblePlaceholderContent(firstAsyncDetail) === true, 'Async row detail renders a loading placeholder');

	const expectedAsyncDetailText = (() => {
		const loadedRowId = detailLoadCalls[0] ?? null;
		const loadedRow = data.find((row) => row.id === loadedRowId) || null;

		if (!loadedRow) {
			return '';
		}

		return `Async detail for ${loadedRow.firstname}`;
	})();

	const loadedAsyncDetail = await waitFor(() => {
		const element = document.querySelector('#test-grid .mg-row-detail');

		if (!(element instanceof HTMLElement)) {
			return null;
		}

		if (!expectedAsyncDetailText || !element.textContent.includes(expectedAsyncDetailText)) {
			return null;
		}

		return element;
	}, 12);

	assert(!!loadedAsyncDetail, 'Async row detail switches to the loaded state');
	assert(loadedAsyncDetail?.classList.contains('mg-row-detail-loading') === false, 'Async row detail leaves the loading state after the async request resolves');
	assert(loadedAsyncDetail?.textContent.includes(expectedAsyncDetailText) === true, 'Async row detail renders the loaded content');
	assert(detailLoadCalls.length === 1, 'Async row detail loader runs once for the first opened row');
	assertTableBordersWithHostStyles(document.querySelector('#test-grid'), 'Inline detail table');

	dispatchClick(firstDataRow);
	await settleFrames(2);

	assert(document.querySelectorAll('#test-grid .mg-row-detail').length === 0, 'Row detail can be toggled closed again');

	dispatchClick(firstDataRow);
	await settleFrames(1);

	assert(document.querySelector('#test-grid .mg-row-detail')?.textContent.includes(expectedAsyncDetailText) === true, 'Reopening the same async row detail reuses cached content');
	assert(detailLoadCalls.length === 1, 'Reopening the same async row detail does not trigger a second load');

	dispatchClick(firstDataRow);
	await settleFrames(2);

	const searchInput = document.querySelector('#test-grid input[type="search"]');
	searchInput.focus();
	searchInput.value = 'Berlin';
	searchInput.dispatchEvent(new Event('input', { bubbles: true }));
	await settleFrames(2);

	assert(document.activeElement === document.querySelector('#test-grid input[type="search"]'), 'Search input keeps focus after rerender');

	grid.clearSearch();
	await settleFrames(2);

	const filterSelect = document.querySelector('#test-grid .mg-filter-group .mg-select');
	filterSelect.value = 'active';
	filterSelect.dispatchEvent(new Event('change', { bubbles: true }));
	await settleFrames(2);

	assert(grid.getState().filters.status === 'active', 'Filters plugin updates configured filter state');

	const groupingSelects = document.querySelectorAll('#test-grid .mg-grouping-control .mg-select');
	const groupingSelect = groupingSelects[groupingSelects.length - 1];
	groupingSelect.value = 'city';
	groupingSelect.dispatchEvent(new Event('change', { bubbles: true }));
	await settleFrames(2);

	assert(grid.getState().grouping.key === 'city', 'Grouping plugin updates grouping state');
	assert(document.querySelectorAll('#test-grid .mg-group-row').length >= 1, 'Table view renders group header rows');
	assert(document.querySelectorAll('#test-grid .mg-group-summary-row').length >= 1, 'Table view renders group summary rows');
	assertTableBordersWithHostStyles(document.querySelector('#test-grid'), 'Grouped table');

	const groupedRows = Array.from(document.querySelectorAll('#test-grid tbody tr.mg-row'));
	assert(groupedRows[0]?.classList.contains('mg-row-odd') === true, 'Grouped table rows keep zebra classes on the first visible data row');
	assert(groupedRows[1]?.classList.contains('mg-row-even') === true, 'Grouped table rows keep zebra classes on the second visible data row');

	const firstRowCheckbox = document.querySelector('#test-grid tbody tr.mg-row td:first-child input[type="checkbox"]');
	dispatchClick(firstRowCheckbox);
	await settleFrames(2);

	const selectedLabel = document.querySelector('#test-grid .mg-selection-label');
	assert(selectedLabel && selectedLabel.textContent.includes('1'), 'Selection summary updates after selecting a row');

	const bulkActionButton = document.querySelector('#test-grid .mg-bulk-action-button');
	dispatchClick(bulkActionButton);
	await settleFrames(2);

	assert(bulkActionCalls.length === 1 && bulkActionCalls[0].length === 1, 'Bulk action plugin runs configured action for selected rows');

	const exportButton = document.querySelector('#test-grid .mg-export-button');
	dispatchClick(exportButton);
	await settleFrames(2);

	const exportRunButton = getOpenGenericDropdown()?.querySelector('.mg-export-run-button');
	assert(!!exportRunButton, 'Export actions are accessible in the floating menu');
	const exportMenu = exportRunButton.closest('.mg-export-menu');
	const exportTriggerRect = exportButton.getBoundingClientRect();
	const exportMenuRect = exportMenu.getBoundingClientRect();
	const exportStartSpace = window.innerWidth - 8 - exportTriggerRect.left;
	const exportEndSpace = exportTriggerRect.right - 8;
	const exportAlign = exportMenuRect.width > exportStartSpace && exportEndSpace > exportStartSpace ? 'end' : 'start';
	assert(exportMenu.dataset.mgDropdownAlign === exportAlign, 'Export prefers start alignment and flips only for available viewport space');
	dispatchClick(exportRunButton);
	await settleFrames(2);

	assert(
		exportEvents.length === 1
			&& exportEvents[0].exporter === 'jsonreportexporter'
			&& exportEvents[0].scope === 'filtered'
			&& exportEvents[0].fields.includes('firstname'),
		'Export plugin delegates the configured export request'
	);

	await openDetailsMenu(document.querySelector('#test-grid tbody tr.mg-row .mg-row-actions-trigger'));
	const firstActionButton = getOpenGenericDropdown()?.querySelector('.mg-row-action-button');
	assert(!!firstActionButton, 'Row action is accessible in the floating menu');
	dispatchClick(firstActionButton);
	await settleFrames(2);

	assert(actionCalls.length === 1, 'Row action callback runs for the visible first row');

	grid.execute('setViewMode', 'cards');
	await settleFrames(2);

	assert(document.querySelectorAll('#test-grid .mg-card').length >= 1, 'Card view renders card items after manual view switch');
	assert(grid.getState().view.mode === 'cards', 'Manual card view remains active on wide layout with responsive plugin enabled');
	assert(document.querySelector('#test-grid .mg-card .mg-text-display-ellipsis'), 'Card view reuses the configured ellipsis strategy for long-text columns');
	assert(document.querySelector('#test-grid .mg-card .mg-text-display-clamp'), 'Card view reuses the configured clamp strategy for long-text columns');
	assert(document.querySelector('#test-grid .mg-card .mg-text-display-toggle'), 'Card view renders the clamp toggle button');

	const firstCard = document.querySelector('#test-grid .mg-card');
	dispatchClick(firstCard);
	await settleFrames(2);

	assert(document.querySelectorAll('#test-grid .mg-card-detail').length === 1, 'Row detail renders inside card view');

	grid.execute('setViewMode', 'split');
	await settleFrames(2);

	assert(document.querySelectorAll('#test-grid .mg-split-view').length === 1, 'Split view renders after view switch');
	assert(document.querySelector('#test-grid .mg-split-item .mg-text-display-ellipsis'), 'Split view reuses the configured ellipsis strategy in preview content');
	assert(document.querySelector('#test-grid .mg-split-item .mg-text-display-clamp'), 'Split view reuses the configured clamp strategy in preview content');
	assert(document.querySelector('#test-grid .mg-split-item .mg-text-display-toggle'), 'Split view renders the clamp toggle button');

	const firstSplitItem = document.querySelector('#test-grid .mg-split-item');
	dispatchClick(firstSplitItem);
	await settleFrames(2);

	assert(document.querySelectorAll('#test-grid .mg-split-detail').length === 1, 'Split detail pane renders detail content');

	grid.execute('setViewMode', 'table');
	await settleFrames(2);

	assert(document.querySelectorAll('#test-grid tbody tr.mg-row').length >= 1, 'Switching back to table view works');
	assert(document.querySelectorAll('#test-grid .mg-table-scroll').length === 1, 'Switching back to table view keeps the horizontal scroll wrapper');

	const secondGrid = new ModularGrid('#second-grid', {
		layout: createClassicLayout({
			top: ['secondFilters'],
			bottom: []
		}),
		data: [
			{ id: 10, title: 'Project A' },
			{ id: 11, title: 'Project B' }
		],
		pageSize: 1,
		table: {
			zebraRows: false
		},
		columns: [
			{ key: 'id', label: 'ID', width: 80 },
			{ key: 'title', label: 'Title', minWidth: 180 }
		],
		plugins: [
			CompactFiltersPlugin
		],
		pluginOptions: {
			compactFilters: {
				zone: 'secondFilters',
				stateKey: 'filters',
				visibilityStateKey: 'filterVisibility',
				initialValues: {
					title: 'Project A',
					level: 1
				},
				fields: [
					{ key: 'id', label: 'ID', type: 'number', visibility: 'always', width: 80 },
					{ key: 'level', label: 'Level', type: 'slider', visibility: 'always', defaultValue: '', min: 1, max: 7, step: 1, width: 120 },
					{ key: 'title', label: 'Title', type: 'text', visibility: 'optional', defaultValue: '', width: 160 },
					{ key: 'owner', label: 'Owner', type: 'text', visibility: 'optional', defaultValue: '', width: 140 }
				]
			}
		}
	});

	await secondGrid.init();
	await settleFrames(2);

	const secondGridRow = document.querySelector('#second-grid tbody tr.mg-row');
	const secondGridIdHeaderCell = document.querySelector('#second-grid thead [data-mg-column-key="id"]');
	const secondGridTitleHeaderCell = document.querySelector('#second-grid thead [data-mg-column-key="title"]');
	const secondGridIdResizeHandle = secondGridIdHeaderCell?.querySelector('.mg-column-resize-handle');

	assert(document.querySelectorAll('.mg-table').length >= 2, 'Two independent grid instances can exist on one page');
	assert(secondGridIdHeaderCell?.style.width === '80px', 'Column width configuration also works on a second independent grid instance');
	assert(secondGridTitleHeaderCell?.style.minWidth === '180px', 'Column minWidth configuration also works on a second independent grid instance');
	assert(!!secondGridIdResizeHandle, 'Resize handles also render on a second independent grid instance');
	assert(
		secondGridRow
		&& !secondGridRow.classList.contains('mg-row-odd')
		&& !secondGridRow.classList.contains('mg-row-even'),
		'Table zebra rows can be disabled per grid instance'
	);

	const compactTitleFilter = document.querySelector('#second-grid .mg-compact-filter-group[data-filter-key="title"]');
	const compactOwnerFilterBeforeAdd = document.querySelector('#second-grid .mg-compact-filter-group[data-filter-key="owner"]');
	const compactFilterPicker = document.querySelector('#second-grid .mg-compact-filter-picker .mg-select');

	assert(!!compactTitleFilter, 'Compact filters show optional filters with non-default initial values');
	assert(!compactOwnerFilterBeforeAdd, 'Compact filters keep default optional filters hidden initially');
	assert(secondGrid.getState().filterVisibility.visibleKeys.includes('title'), 'Compact filters persist initial optional visibility in state');

	const compactLevelFilter = document.querySelector('#second-grid .mg-compact-filter-group[data-filter-key="level"]');
	const compactLevelSlider = compactLevelFilter?.querySelector('input[type="range"]');
	assert(!!compactLevelSlider, 'Compact filters can render slider controls');
	assert(compactLevelSlider.min === '1' && compactLevelSlider.max === '7', 'Compact slider controls apply min and max bounds');
	compactLevelSlider.value = '4';
	compactLevelSlider.dispatchEvent(new Event('input', { bubbles: true }));
	compactLevelSlider.dispatchEvent(new Event('change', { bubbles: true }));
	await settleFrames(2);
	assert(secondGrid.getState().filters.level === 4, 'Compact slider controls update numeric filter state');

	compactFilterPicker.value = 'owner';
	compactFilterPicker.dispatchEvent(new Event('change', { bubbles: true }));
	await settleFrames(2);

	const compactOwnerFilter = document.querySelector('#second-grid .mg-compact-filter-group[data-filter-key="owner"]');
	assert(!!compactOwnerFilter, 'Compact filters can show optional filters through the picker');

	const compactOwnerInput = compactOwnerFilter.querySelector('input');
	compactOwnerInput.value = 'Ada';
	compactOwnerInput.dispatchEvent(new Event('input', { bubbles: true }));
	await settleFrames(20);

	assert(secondGrid.getState().filters.owner === 'Ada', 'Compact filters update filter state for optional controls');

	const compactOwnerRemove = compactOwnerFilter.querySelector('.mg-compact-filter-remove');
	dispatchClick(compactOwnerRemove);
	await settleFrames(2);

	assert(!document.querySelector('#second-grid .mg-compact-filter-group[data-filter-key="owner"]'), 'Compact filters hide optional filters after removing them');
	assert(secondGrid.getState().filters.owner === '', 'Compact filters reset removed optional filters to their default value');

	const infiniteGrid = new ModularGrid('#infinite-grid', {
		layout: createClassicLayout({
			top: [],
			bottom: ['footerInfo']
		}),
		adapter: {
			async load(request) {
				infiniteRequests.push({
					...request
				});

				if (holdInfiniteResponses) {
					await new Promise((resolve) => {
						releaseInfiniteResponse = resolve;
					});
					releaseInfiniteResponse = null;
				}

				await nextFrame();

				const allRows = [
					{ id: 101, title: 'Server row 1', text: 'Lorem ipsum 1' },
					{ id: 102, title: 'Server row 2', text: 'Lorem ipsum 2' },
					{ id: 103, title: 'Server row 3', text: 'Lorem ipsum 3' },
					{ id: 104, title: 'Server row 4', text: 'Lorem ipsum 4' },
					{ id: 105, title: 'Server row 5', text: 'Lorem ipsum 5' },
					{ id: 106, title: 'Server row 6', text: 'Lorem ipsum 6' },
					{ id: 107, title: 'Server row 7', text: 'Lorem ipsum 7' },
					{ id: 108, title: 'Server row 8', text: 'Lorem ipsum 8' },
					{ id: 109, title: 'Server row 9', text: 'Lorem ipsum 9' },
					{ id: 110, title: 'Server row 10', text: 'Lorem ipsum 10' },
					{ id: 111, title: 'Server row 11', text: 'Lorem ipsum 11' },
					{ id: 112, title: 'Server row 12', text: 'Lorem ipsum 12' },
					{ id: 113, title: 'Server row 13', text: 'Lorem ipsum 13' },
					{ id: 114, title: 'Server row 14', text: 'Lorem ipsum 14' },
					{ id: 115, title: 'Server row 15', text: 'Lorem ipsum 15' }
				];

				const page = Math.max(1, Number(request.page) || 1);
				const pageSize = Math.max(1, Number(request.pageSize) || 5);
				const startIndex = (page - 1) * pageSize;
				const rows = allRows.slice(startIndex, startIndex + pageSize);

				return {
					rows,
					total: allRows.length
				};
			}
		},
		dataMode: 'server',
		features: {
			paging: false
		},
		pageSize: 5,
		plugins: [
			InfoPlugin,
			InfiniteScrollPlugin,
			SelectionPlugin,
			RowDetailPlugin
		],
		pluginOptions: {
			info: {
				zone: 'footerInfo'
			},
			infiniteScroll: {
				threshold: 16,
				pageSize: 5,
				autoFill: false
			},
			selection: {
				rowIdKey: 'id',
				showSummary: false
			},
			rowDetail: {
				rowIdKey: 'id',
				asyncDetail: {
					load({ row }) {
						infiniteDetailLoadCalls.push(row.id);

						return waitTwoFrames().then(() => {
							return {
								text: `Async detail for ${row.title}`
							};
						});
					},
					render({ payload }) {
						const detail = document.createElement('div');
						detail.textContent = payload.text;
						return detail;
					},
					renderLoading({ row }) {
						const detail = document.createElement('div');
						detail.textContent = `Loading detail for ${row.title}...`;
						return detail;
					}
				}
			}
		},
		columns: [
			{
				key: 'id',
				label: 'ID',
				width: 80
			},
			{
				key: 'title',
				label: 'Title',
				width: 180
			},
			{
				key: 'text',
				label: 'Text',
				width: 260
			}
		]
	});

	await infiniteGrid.init();
	await settleFrames(4);

	let infiniteScrollContainer = document.querySelector('#infinite-grid .mg-table-scroll');
	assert(!!infiniteScrollContainer, 'Infinite scroll grid renders a scrollable table container');
	assert(infiniteScrollContainer.classList.contains('mg-infinite-scroll-container') === true, 'Infinite scroll plugin marks the active scroll container');
	assert(infiniteRequests.length === 1 && infiniteRequests[0].page === 1, 'Infinite scroll grid starts with the first server page');

	const infiniteFirstSelectionCheckbox = document.querySelector('#infinite-grid tbody tr.mg-row input[type="checkbox"]');
	dispatchClick(infiniteFirstSelectionCheckbox);
	await settleFrames(2);

	assert(infiniteGrid.getState().selection.selectedRowIds.length === 1, 'Infinite scroll selection stores the selected row before loading more');
	const partialSelectionHeader = document.querySelector('#infinite-grid thead .mg-selection-toggle input');
	assert(partialSelectionHeader?.indeterminate === true && partialSelectionHeader?.getAttribute('aria-checked') === 'mixed', 'Selecting one row synchronizes the retained header checkbox');

	infiniteGrid.execute('moveColumn', {
		fromKey: 'text',
		toKey: 'id',
		position: 'before'
	});
	await settleFrames(3);

	holdInfiniteResponses = true;
	infiniteScrollContainer = document.querySelector('#infinite-grid .mg-table-scroll');
	infiniteScrollContainer.scrollTop = Math.max(0, infiniteScrollContainer.scrollHeight - infiniteScrollContainer.clientHeight - 2);
	infiniteScrollContainer.dispatchEvent(new Event('scroll', { bubbles: true }));
	await settleFrames(2);

	const selectedCheckboxWhileLoadingMore = document.querySelector('#infinite-grid tbody tr.mg-row input[type="checkbox"]');
	assert(selectedCheckboxWhileLoadingMore?.checked === true, 'Infinite scroll keeps the selected checkbox while the next page is loading');

	infiniteGrid.execute('clearSelection');
	await settleFrames(2);

	const clearedCheckboxWhileLoadingMore = document.querySelector('#infinite-grid tbody tr.mg-row input[type="checkbox"]');
	assert(infiniteGrid.getState().selection.selectedRowIds.length === 0, 'Clear selection resets infinite scroll selection state while loading more');
	assert(clearedCheckboxWhileLoadingMore?.checked === false, 'Clear selection rerenders infinite scroll checkboxes while loading more');
	const headerCheckboxWhileLoadingMore = document.querySelector('#infinite-grid thead .mg-selection-toggle input');
	assert(headerCheckboxWhileLoadingMore?.checked === false && headerCheckboxWhileLoadingMore?.indeterminate === false && headerCheckboxWhileLoadingMore?.getAttribute('aria-checked') === 'false', 'Clear selection synchronizes retained header checkbox while loading more');

	if (typeof releaseInfiniteResponse === 'function') {
		releaseInfiniteResponse();
	}

	holdInfiniteResponses = false;
	await settleFrames(6);

	assert(infiniteRequests.length === 2 && infiniteRequests[1].page === 2, 'Infinite scroll still loads more records after column reorder');
	assert(infiniteGrid.getState().data.rows.length === 10, 'Infinite scroll appends the second batch after reorder');

	infiniteGrid.setState({
		columns: infiniteGrid.getState().columns.map((column) => {
			if (column.key === 'text') {
				return {
					...column,
					visible: false
				};
			}

			return column;
		})
	});
	await settleFrames(3);

	infiniteScrollContainer = document.querySelector('#infinite-grid .mg-table-scroll');
	infiniteScrollContainer.scrollTop = Math.max(0, infiniteScrollContainer.scrollHeight - infiniteScrollContainer.clientHeight - 2);
	infiniteScrollContainer.dispatchEvent(new Event('scroll', { bubbles: true }));
	await settleFrames(6);

	assert(infiniteRequests.length === 3 && infiniteRequests[2].page === 3, 'Infinite scroll still loads more records after column visibility changes');
	assert(infiniteGrid.getState().data.rows.length === 15, 'Infinite scroll appends the third batch after a visibility rerender');

	const scrollTopBeforeDetailToggle = infiniteScrollContainer.scrollTop;
	const infiniteFirstDataRow = document.querySelector('#infinite-grid tbody tr.mg-row');

	dispatchClick(infiniteFirstDataRow);
	await settleFrames(1);

	const infiniteAsyncDetail = document.querySelector('#infinite-grid .mg-row-detail');

	assert(document.querySelectorAll('#infinite-grid .mg-row-detail').length === 1, 'Infinite scroll grid renders row detail inline');
	assert(infiniteAsyncDetail?.classList.contains('mg-row-detail-loading') === true, 'Infinite scroll async detail starts in the loading state');
	assert(hasVisiblePlaceholderContent(infiniteAsyncDetail) === true, 'Infinite scroll async detail renders a loading placeholder');
	assert(Math.abs(infiniteScrollContainer.scrollTop - scrollTopBeforeDetailToggle) <= 2, 'Toggling row detail keeps the internal scroll position instead of jumping to the top');

	const expectedInfiniteAsyncDetailText = (() => {
		const loadedRowId = infiniteDetailLoadCalls[0] ?? null;
		const loadedRowNumber = loadedRowId !== null ? loadedRowId - 100 : null;

		if (!loadedRowNumber) {
			return '';
		}

		return `Async detail for Server row ${loadedRowNumber}`;
	})();

	const loadedInfiniteAsyncDetail = await waitFor(() => {
		const element = document.querySelector('#infinite-grid .mg-row-detail');

		if (!(element instanceof HTMLElement)) {
			return null;
		}

		if (!expectedInfiniteAsyncDetailText || !element.textContent.includes(expectedInfiniteAsyncDetailText)) {
			return null;
		}

		return element;
	}, 12);

	assert(!!loadedInfiniteAsyncDetail, 'Infinite scroll async detail switches to the loaded state');
	assert(loadedInfiniteAsyncDetail?.classList.contains('mg-row-detail-loading') === false, 'Infinite scroll async detail leaves the loading state after the async request resolves');
	assert(loadedInfiniteAsyncDetail?.textContent.includes(expectedInfiniteAsyncDetailText) === true, 'Infinite scroll async detail renders the loaded content');

	holdInfiniteResponses = true;
	const stableHeightBeforeReload = infiniteScrollContainer.clientHeight;
	const reloadPromise = infiniteGrid.reload();
	await settleFrames(2);

	const loadingScrollContainer = document.querySelector('#infinite-grid .mg-table-scroll');
	assert(!!loadingScrollContainer, 'A full reload keeps the table scroll container mounted during loading');
	assert(Math.abs((loadingScrollContainer?.clientHeight || 0) - stableHeightBeforeReload) <= 2, 'A full reload keeps the table zone height stable during loading');

	if (typeof releaseInfiniteResponse === 'function') {
		releaseInfiniteResponse();
	}

	holdInfiniteResponses = false;
	await reloadPromise;
	await settleFrames(4);

	log('Smoke test completed successfully.', 'pass');
}
catch (error) {
	log(`FAIL: ${error.message}`, 'fail');
	throw error;
}
