import { createIcon } from './icons.js';

const statusTones = {
	enabled: 'success', active: 'success', valid: 'success', success: 'success',
	finished: 'success', done: 'success', published: 'success', current: 'success',
	ok: 'success', sent: 'success', configured: 'success',
	disabled: 'neutral', inactive: 'neutral', old: 'neutral', skipped: 'neutral',
	cancelled: 'neutral', persistent: 'info',
	error: 'danger', critical: 'danger', alert: 'danger', emergency: 'danger', failed: 'danger', denied: 'danger', missing: 'danger', deleted: 'danger',
	warning: 'warning', due: 'warning', pending: 'warning', expired: 'warning',
	locked: 'warning', 'waiting-approval': 'warning', waiting_approval: 'warning', retry_wait: 'warning',
	info: 'info', notice: 'info', running: 'info', ready: 'info', processing: 'info', queued: 'info',
	'built-in': 'info', builtin: 'info'
};

const toneIcons = {
	category: false,
	success: 'check-circle-fill', danger: 'x-circle-fill', warning: 'exclamation-triangle-fill',
	neutral: 'pause-circle-fill', info: 'info-circle'
};

/** Creates a text label with an optional decorative Bootstrap icon. */
export function createCellLabel(text, { icon = false } = {}) {
	const label = document.createElement('span');
	label.className = 'mg-cell-label';
	if (icon) {
		label.appendChild(createIcon(icon));
	}
	const value = document.createElement('span');
	value.textContent = String(text ?? '');
	label.appendChild(value);
	return label;
}

/** A data pill with an explicit visual tone; no interpretation of translated labels. */
export function createCellPill(text, { tone = 'category', icon = false } = {}) {
	const label = createCellLabel(text, { icon });
	label.classList.add('mg-pill', `mg-pill-${Object.hasOwn(toneIcons, tone) ? tone : 'category'}`);
	return label;
}

/** Maps technical status keys to consistent pills. Unknown keys use a neutral status tone. */
export function createStatusPill(text, status) {
	const key = String(status ?? '').toLowerCase();
	const tone = Object.hasOwn(statusTones, key) ? statusTones[key] : 'neutral';
	return createCellPill(text, { tone, icon: toneIcons[tone] });
}

/** Render several chips using one horizontal, wrapping container. */
export function createCellPills(values, { limit = Infinity, emptyText = '', tone = 'category' } = {}) {
	const wrapper = document.createElement('span');
	wrapper.className = 'mg-cell-pills';
	const items = (Array.isArray(values) ? values : String(values ?? '').split(','))
		.map(value => String(value ?? '').trim()).filter(Boolean);
	items.slice(0, limit).forEach(value => wrapper.appendChild(createCellPill(value, { tone })));
	if (items.length > limit) {
		wrapper.appendChild(createCellPill('+' + (items.length - limit), { tone }));
	}
	if (!items.length && emptyText) {
		wrapper.appendChild(createCellPill(emptyText, { tone: 'neutral' }));
	}
	return wrapper;
}

// These controls request a change, but never own a copy of the row value.
// The consuming action handles failures and updates the grid with confirmed data.
function bindCellControlAction(wrapper, controls, onChange) {
	let pending = false;
	return async value => {
		if (pending) return;
		pending = true;
		wrapper.setAttribute('aria-busy', 'true');
		controls.forEach(control => control.setAttribute('aria-disabled', 'true'));
		try {
			await onChange(value);
		} finally {
			pending = false;
			wrapper.removeAttribute('aria-busy');
			controls.forEach(control => control.removeAttribute('aria-disabled'));
		}
	};
}

/**
 * Bounded integer stepper with native buttons. onChange(nextValue) requests
 * a new value; the consumer renders the authoritative value after completion.
 * The asynchronous callback owns domain error reporting and must settle after
 * handling the result. Repeated activation while pending is ignored.
 */
export function createCellStepper(value, { min, max, label, decrementLabel, incrementLabel, onChange, disabled = false, focusKey = '' }) {
	if (!Number.isInteger(value) || !Number.isInteger(min) || !Number.isInteger(max) || min > max || value < min || value > max) {
		throw new RangeError('Invalid cell stepper value or bounds.');
	}
	const wrapper = document.createElement('span');
	wrapper.className = 'mg-cell-stepper';
	wrapper.setAttribute('role', 'group');
	wrapper.setAttribute('aria-label', label);
	const createButton = (icon, name, atBound, suffix) => {
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'mg-button';
		button.title = name;
		button.setAttribute('aria-label', name);
		button.disabled = disabled || atBound;
		if (focusKey) button.dataset.mgFocusKey = focusKey + suffix;
		button.appendChild(createIcon(icon));
		return button;
	};
	const minus = createButton('dash-lg', decrementLabel, value === min, '-minus');
	const plus = createButton('plus-lg', incrementLabel, value === max, '-plus');
	const number = document.createElement('span');
	number.className = 'mg-cell-stepper-value';
	number.textContent = String(value);
	const request = bindCellControlAction(wrapper, [minus, plus], onChange);
	minus.addEventListener('click', () => { if (!minus.disabled) request(value - 1); });
	plus.addEventListener('click', () => { if (!plus.disabled) request(value + 1); });
	wrapper.append(minus, number, plus);
	return wrapper;
}

/**
 * Native checkbox styled as a switch. The confirmed boolean remains visible
 * until the consumer handles onChange(nextValue) and renders the saved value.
 * The asynchronous callback owns domain error reporting, as for the stepper.
 */
export function createCellSwitch(value, { label, onChange, disabled = false, focusKey = '' }) {
	const wrapper = document.createElement('label');
	wrapper.className = 'mg-cell-switch';
	wrapper.title = label;
	const input = document.createElement('input');
	input.type = 'checkbox';
	input.setAttribute('role', 'switch');
	input.setAttribute('aria-label', label);
	input.checked = value === true;
	input.disabled = disabled;
	if (focusKey) input.dataset.mgFocusKey = focusKey;
	const slider = document.createElement('span');
	slider.className = 'mg-cell-switch-slider';
	slider.setAttribute('aria-hidden', 'true');
	const request = bindCellControlAction(wrapper, [input], onChange);
	input.addEventListener('change', () => {
		const next = input.checked;
		input.checked = value === true;
		if (!input.disabled) request(next);
	});
	wrapper.append(input, slider);
	return wrapper;
}
