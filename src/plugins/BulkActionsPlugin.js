import { addControlIcon } from '../utils/icons.js';
function resolveOptions(context) {
	return {
		zone: 'actions',
		order: 5,
		rowIdKey: 'id',
		showSelectedCount: true,
		selectedLabel: context.getString('selected'),
		emptyText: context.getString('noSelection'),
		items: [],
		...context.getPluginOptions('bulkActions')
	};
}

function getSelectionState(context) {
	const state = context.peekState();

	if (!state.selection) {
		return {
			selectedRowIds: []
		};
	}

	return {
		selectedRowIds: Array.isArray(state.selection.selectedRowIds) ? state.selection.selectedRowIds : []
	};
}

function getLoadedRows(context) {
	return Array.isArray(context.peekState().data?.rows) ? context.peekState().data.rows : [];
}

function getSelectedRows(context, options) {
	const selectedRowIds = getSelectionState(context).selectedRowIds;
	const selectedIdSet = new Set(selectedRowIds);

	return getLoadedRows(context).filter((row) => {
		return selectedIdSet.has(row?.[options.rowIdKey]);
	});
}

function buildActionContext(context, action, options) {
	const selectedRowIds = getSelectionState(context).selectedRowIds;
	const selectedRows = getSelectedRows(context, options);

	return {
		grid: context.grid,
		context,
		action,
		selectedRowIds,
		selectedRows
	};
}

function resolveItems(context, options) {
	const source = typeof options.items === 'function'
		? options.items({
			grid: context.grid,
			context,
			selectedRowIds: getSelectionState(context).selectedRowIds,
			selectedRows: getSelectedRows(context, options)
		})
		: options.items;

	if (!Array.isArray(source)) {
		return [];
	}

	return source
		.map((item) => {
			if (!item || typeof item !== 'object') {
				return null;
			}

			const actionContext = buildActionContext(context, item, options);

			if (typeof item.isVisible === 'function' && item.isVisible(actionContext) === false) {
				return null;
			}

			if (item.visible === false) {
				return null;
			}

			const disabled = typeof item.isDisabled === 'function'
				? item.isDisabled(actionContext) === true
				: item.disabled === true;

			return {
				...item,
				key: item.key || item.label || 'bulk-action',
				label: item.label || item.key || context.getString('action'),
				disabled
			};
		})
		.filter(Boolean);
}

// Feedback belongs to this instance and never alters the selection or the data.
function clearFeedback(context) {
	for (const state of context.bulkFeedback.items.values()) window.clearTimeout(state.timer);
	context.bulkFeedback.items.clear();
}

function paintFeedback(state) {
	const button = state.button;
	if (!button?.isConnected) return;
	const action = state.action;
	button.textContent = state.confirmed ? action.successLabel : action.label;
	if (action.icon) addControlIcon(button, state.confirmed ? 'check-lg' : action.icon);
	button.style.minWidth = state.width ? `${state.width}px` : '';
	button.setAttribute('aria-disabled', String(state.pending));
	button.classList.toggle('mg-bulk-action-confirmed', state.confirmed);
}

export const BulkActionsPlugin = {
	name: 'bulkActions',

	install(context) {
		context.bulkFeedback = { items: new Map(), selection: '', destroyed: false };
	},

	destroy(context) {
		context.bulkFeedback.destroyed = true;
		clearFeedback(context);
	},

	commands: {
		runBulkAction(context, payload = {}) {
			const options = resolveOptions(context);
			const action = payload.action;

			if (!action) {
				return context.grid;
			}

			const actionContext = buildActionContext(context, action, options);

			if (typeof action.onClick === 'function') {
				if (typeof payload.onResult === 'function') {
					try {
						Promise.resolve(action.onClick(actionContext)).then(
							result => payload.onResult(result === true),
							() => payload.onResult(false)
						);
					} catch (error) {
						payload.onResult(false);
					}
				} else {
					action.onClick(actionContext);
				}
			}

			if (typeof action.command === 'string') {
				context.execute(action.command, {
					action,
					selectedRowIds: actionContext.selectedRowIds,
					selectedRows: actionContext.selectedRows
				});
			}

			context.events.emit('bulkAction:run', {
				grid: context.grid,
				action,
				selectedRowIds: actionContext.selectedRowIds,
				selectedRows: actionContext.selectedRows
			});

			return context.grid;
		}
	},

	layoutContributions(context) {
		const options = resolveOptions(context);

		return [
			{
				zone: options.zone,
				order: options.order,
				render() {
					const selectedRowIds = getSelectionState(context).selectedRowIds;
					const selectedRows = getSelectedRows(context, options);
					const feedback = context.bulkFeedback;
					const signature = JSON.stringify(selectedRowIds);
					if (feedback.selection !== signature) {
						clearFeedback(context);
						feedback.selection = signature;
					}
					const items = selectedRowIds.length > 0 ? resolveItems(context, options) : [];

					if (options.showSelectedCount === false && items.length === 0) return null;

					const wrapper = document.createElement('div');
					wrapper.className = 'mg-bulk-actions';

					if (options.showSelectedCount !== false) {
						const label = document.createElement('span');
						label.className = 'mg-bulk-actions-label';
						label.setAttribute('role', 'status');

						if (selectedRowIds.length === 0) {
							label.textContent = options.emptyText;
						}
						else {
							label.textContent = `${options.selectedLabel}: ${selectedRowIds.length}`;
						}

						wrapper.appendChild(label);
					}

					items.forEach((action) => {
						const button = document.createElement('button');
						button.type = 'button';
						button.className = 'mg-button mg-bulk-action-button';
						button.textContent = action.label;
						if (action.icon) addControlIcon(button, action.icon);
						const needsLoadedRows = action.command !== 'clearSelection' && action.requiresLoadedRows !== false;
						button.disabled = action.disabled === true || (needsLoadedRows ? selectedRows.length === 0 : selectedRowIds.length === 0);

						button.dataset.mgFocusKey = 'bulk-action-' + action.key;
						if (action.successLabel) {
							button.setAttribute('aria-live', 'polite');
							const active = feedback.items.get(action.key);
							if (active) {
								active.button = button;
								// The new node is not connected until the contribution is mounted.
								button.textContent = active.confirmed ? action.successLabel : action.label;
								if (action.icon) addControlIcon(button, active.confirmed ? 'check-lg' : action.icon);
								button.style.minWidth = `${active.width}px`;
								button.setAttribute('aria-disabled', String(active.pending));
								button.classList.toggle('mg-bulk-action-confirmed', active.confirmed);
							}
						}
						button.addEventListener('click', () => {
							if (!action.successLabel) {
								context.execute('runBulkAction', { action });
								return;
							}
							const previous = feedback.items.get(action.key);
							if (previous?.pending) return;
							window.clearTimeout(previous?.timer);
							const state = { action, button, width: button.getBoundingClientRect().width, pending: true, confirmed: false, timer: null };
							feedback.items.set(action.key, state);
							paintFeedback(state);
							context.execute('runBulkAction', { action, onResult(success) {
								if (feedback.destroyed || feedback.items.get(action.key) !== state) return;
								state.pending = false;
								state.confirmed = success;
								paintFeedback(state);
								if (!success) {
									feedback.items.delete(action.key);
									state.button.style.minWidth = '';
									return;
								}
								state.timer = window.setTimeout(() => {
									if (feedback.items.get(action.key) !== state) return;
									feedback.items.delete(action.key);
									state.confirmed = false;
									state.width = 0;
									paintFeedback(state);
								}, 2000);
							} });
						});

						wrapper.appendChild(button);
					});

					return wrapper;
				}
			}
		];
	}
};
