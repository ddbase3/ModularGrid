import { addControlIcon } from '../utils/icons.js';
import { hasOpenGridDropdown } from '../utils/dropdown.js';

function resolveOptions(context) {
	return {
		zone: 'toolbar',
		order: 5,
		statusZone: 'footerInfo',
		statusOrder: 30,
		interval: 3000,
		autoStart: true,
		...context.getPluginOptions('autoRefresh')
	};
}

function createButton(focusKey) {
	const button = document.createElement('button');
	button.type = 'button';
	button.className = 'mg-button';
	button.dataset.mgFocusKey = focusKey;
	return button;
}

function canApply(context) {
	const { container } = context.grid;
	const active = document.activeElement;
	const editing = container.contains(active) && (active?.matches('input, textarea, [contenteditable="true"]')
		|| (active?.matches('select') && (!CSS.supports('selector(select:open)') || active.matches(':open'))));
	const selection = window.getSelection();
	const selecting = selection && !selection.isCollapsed && container.contains(selection.anchorNode);
	return container.isConnected && !document.hidden && !hasOpenGridDropdown(context.grid)
		&& !editing && !selecting && !container.querySelector('.mg-column-reordering')
		&& !document.body.classList.contains('mg-column-resizing');
}

function updatePresentation(context) {
	const state = context.autoRefresh;
	const seconds = state.interval / 1000;
	const label = context.getString(state.enabled ? 'autoRefreshPause' : 'autoRefreshResume');
	if (state.toggle.textContent !== label) {
		state.toggle.textContent = label;
		addControlIcon(state.toggle, state.enabled ? 'pause-circle-fill' : 'play');
	}
	const status = state.denied ? 'autoRefreshDenied' : state.failed ? 'autoRefreshFailed'
		: state.enabled && !document.hidden ? 'autoRefreshLive' : 'autoRefreshPaused';
	const statusText = context.getString(status, { seconds });
	if (state.status.textContent !== statusText) state.status.textContent = statusText;
	state.status.classList.toggle('mg-auto-refresh-failed', state.failed || state.denied);
	state.status.classList.toggle('mg-auto-refresh-live', status === 'autoRefreshLive');
	state.updated.textContent = state.lastUpdated
		? context.getString('autoRefreshUpdated', { time: state.lastUpdated.toLocaleTimeString() }) : '';
}

function stop(context) {
	const state = context.autoRefresh;
	state.generation += 1;
	window.clearTimeout(state.timer);
	state.timer = null;
	context.grid.cancelSilentReload();
}

function schedule(context, immediate = false) {
	const state = context.autoRefresh;
	window.clearTimeout(state.timer);
	state.timer = null;
	if (!state.enabled || state.destroyed || document.hidden || !context.grid.container.isConnected) return;
	const generation = state.generation;
	state.timer = window.setTimeout(async () => {
		state.timer = null;
		if (generation !== state.generation || state.destroyed || !state.enabled || document.hidden || !context.grid.container.isConnected) return;
		await context.requestReload({ silent: true, canApply: () => canApply(context) });
		if (generation === state.generation) schedule(context);
	}, immediate ? 0 : state.interval);
}

function setEnabled(context, enabled) {
	const state = context.autoRefresh;
	stop(context);
	state.enabled = enabled;
	updatePresentation(context);
	if (enabled) schedule(context, true);
	return context.grid;
}

/** Schedules the grid's existing reload operation; never owns rows or requests. */
export const AutoRefreshPlugin = {
	name: 'autoRefresh',

	install(context) {
		const options = resolveOptions(context);
		const toggle = createButton('auto-refresh-toggle');
		const reload = createButton('auto-refresh-reload');
		reload.textContent = context.getString('autoRefreshReload');
		addControlIcon(reload, 'arrow-clockwise');
		const status = document.createElement('span');
		status.className = 'mg-auto-refresh-status';
		status.setAttribute('role', 'status');
		const updated = document.createElement('span');
		updated.className = 'mg-info';
		const toolbar = document.createElement('div');
		toolbar.className = 'mg-inline-buttons';
		toolbar.append(toggle, reload);
		const footer = document.createElement('div');
		footer.className = 'mg-inline-buttons';
		footer.append(status, updated);

		const state = context.autoRefresh = {
			enabled: options.autoStart !== false,
			interval: Number.isFinite(Number(options.interval)) ? Math.max(1000, Number(options.interval) || 3000) : 3000,
			timer: null, generation: 0, destroyed: false, denied: false, failed: false,
			lastUpdated: null, toggle, reload, toolbar, footer, status, updated, unsubscribers: []
		};
		toggle.addEventListener('click', () => setEnabled(context, !state.enabled));
		reload.addEventListener('click', () => context.requestReload());
		state.onVisibility = () => {
			stop(context);
			updatePresentation(context);
			if (!document.hidden) schedule(context, true);
		};
		document.addEventListener('visibilitychange', state.onVisibility);
		state.unsubscribers.push(
			context.events.on('grid:init', () => schedule(context)),
			context.events.on('data:loaded', () => {
				state.lastUpdated = new Date();
				state.failed = false;
				state.denied = false;
				updatePresentation(context);
			}),
			context.events.on('data:error', ({ status: code }) => {
				state.failed = true;
				if (code === 401 || code === 403) {
					state.denied = true;
					state.lastUpdated = null;
					setEnabled(context, false);
				}
				updatePresentation(context);
			})
		);
		updatePresentation(context);
	},

	commands: {
		setAutoRefresh(context, enabled) {
			return setEnabled(context, enabled === true);
		}
	},

	layoutContributions(context) {
		const options = resolveOptions(context);
		return [
			{ zone: options.zone, order: options.order, render: () => context.autoRefresh.toolbar },
			{ zone: options.statusZone, order: options.statusOrder, render: () => context.autoRefresh.footer }
		];
	},

	destroy(context) {
		const state = context.autoRefresh;
		state.destroyed = true;
		stop(context);
		document.removeEventListener('visibilitychange', state.onVisibility);
		state.unsubscribers.forEach(unsubscribe => unsubscribe());
	}
};
