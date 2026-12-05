function resolveOptions(context) {
	return {
		zone: 'footerInfo',
		order: 20,
		announce: true,
		...context.getPluginOptions('actionStatus')
	};
}

// Adopt the existing action output, rather than keeping a second status model.
export const ActionStatusPlugin = {
	name: 'actionStatus',

	install(context) {
		const options = resolveOptions(context);
		const element = options.element;

		if (!(element instanceof HTMLElement) || !element.parentNode) {
			throw new Error('ActionStatusPlugin requires an attached HTML element.');
		}

		if (!context.getZone(options.zone)) {
			throw new Error('ActionStatusPlugin requires an existing layout zone.');
		}

		context.actionStatus = {
			element,
			parent: element.parentNode,
			nextSibling: element.nextSibling,
			hadClass: element.classList.contains('mg-action-status'),
			role: element.getAttribute('role')
		};

		element.classList.add('mg-action-status');

		if (options.announce && !element.hasAttribute('role')) {
			element.setAttribute('role', 'status');
		}
	},

	layoutContributions(context) {
		const options = resolveOptions(context);

		return [{
			zone: options.zone,
			order: options.order,
			render() {
				return context.actionStatus.element;
			}
		}];
	},

	destroy(context) {
		const { element, parent, nextSibling, hadClass, role } = context.actionStatus;

		if (!hadClass) {
			element.classList.remove('mg-action-status');
		}

		if (role === null) {
			element.removeAttribute('role');
		} else {
			element.setAttribute('role', role);
		}

		// Return the same node before the grid container is cleared.
		parent.insertBefore(element, nextSibling?.parentNode === parent ? nextSibling : null);
	}
};
