import {
	attachFloatingDropdown as attachDropdown,
	setFloatingDropdownOpen,
	isDropdownOpen,
	cleanupDetachedFloatingDropdowns
} from '../../modulardropdown/index.js';

export { setFloatingDropdownOpen };

function getDropdownStateStore(grid) {
	if (!grid) {
		return {};
	}

	if (!grid._mgDropdownState) {
		grid._mgDropdownState = {};
	}

	return grid._mgDropdownState;
}

function getDropdownInstanceStore(grid) {
	if (!grid) {
		return {};
	}

	if (!grid._mgDropdownInstances) {
		grid._mgDropdownInstances = {};
	}

	return grid._mgDropdownInstances;
}

function getActiveFloatingDropdown(grid, stateKey) {
	if (!grid || !stateKey) {
		return null;
	}

	const store = getDropdownInstanceStore(grid);
	const details = store[stateKey];

	if (!(details instanceof HTMLElement)) {
		delete store[stateKey];
		return null;
	}

	if (!details.isConnected || !isDropdownOpen(details)) {
		delete store[stateKey];
		return null;
	}

	return details;
}

function setActiveFloatingDropdown(grid, stateKey, details) {
	if (!grid || !stateKey || !(details instanceof HTMLElement)) {
		return;
	}

	getDropdownInstanceStore(grid)[stateKey] = details;
}

function clearActiveFloatingDropdown(grid, stateKey, details = null) {
	if (!grid || !stateKey) {
		return;
	}

	const store = getDropdownInstanceStore(grid);
	const current = store[stateKey];

	if (!(current instanceof HTMLElement)) {
		delete store[stateKey];
		return;
	}

	if (details instanceof HTMLElement && current !== details) {
		return;
	}

	delete store[stateKey];
}

// Use the existing dropdown ownership for refresh and destruction.
export function hasOpenGridDropdown(grid) {
	return !!grid.container.querySelector('.mg-dropdown-open, .mg-dropdown[open], .mg-header-menu[open]');
}

export function closeGridDropdowns(grid) {
	grid._mgDropdownState = {};
	grid._mgDropdownInstances = {};
	grid.container.querySelectorAll('.mg-dropdown-open, .mg-dropdown[open], .mg-header-menu[open]').forEach(details => {
		setFloatingDropdownOpen(details, false);
	});
	cleanupDetachedFloatingDropdowns();
}

export function isFloatingDropdownOpen(grid, stateKey) {
	if (!grid || !stateKey) {
		return false;
	}

	return getDropdownStateStore(grid)[stateKey] === true;
}

export function setFloatingDropdownOpenState(grid, stateKey, isOpen) {
	if (!grid || !stateKey) {
		return;
	}

	getDropdownStateStore(grid)[stateKey] = isOpen === true;
}

export function attachFloatingDropdown(details, {
	grid,
	summary,
	menu,
	preferredAlign = 'end',
	stateKey = ''
}) {
	attachDropdown(details, {
		summary,
		menu,
		preferredAlign,
		onToggle: open => {
			if (!stateKey) return;
			if (open) {
				const activeDetails = getActiveFloatingDropdown(grid, stateKey);
				if (activeDetails && activeDetails !== details) {
					setFloatingDropdownOpen(activeDetails, false);
				}
				setActiveFloatingDropdown(grid, stateKey, details);
				setFloatingDropdownOpenState(grid, stateKey, true);
			} else {
				const activeDetails = getActiveFloatingDropdown(grid, stateKey);
				if (!activeDetails || activeDetails === details) {
					setFloatingDropdownOpenState(grid, stateKey, false);
				}
				clearActiveFloatingDropdown(grid, stateKey, details);
			}
		}
	});

	if (stateKey && isFloatingDropdownOpen(grid, stateKey)) {
		window.requestAnimationFrame(() => {
			const activeDetails = getActiveFloatingDropdown(grid, stateKey);
			if (activeDetails && activeDetails !== details) return;
			if (!isFloatingDropdownOpen(grid, stateKey) || !details.isConnected || isDropdownOpen(details)) return;
			setFloatingDropdownOpen(details, true);
		});
	}
	return details;
}
