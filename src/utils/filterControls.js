import { createIcon, createIconControl } from './icons.js';

export function getFilterLabel(field) {
	return field.label || field.key;
}

export function applyFilterControlMetadata(control, options, field) {
	control.name = field.name || field.key;
	control.dataset.key = field.key;
	control.dataset.filterKey = field.key;
	control.dataset.mgFocusKey = `filter-${options.stateKey}-${field.key}`;
	control.setAttribute('aria-label', getFilterLabel(field));
}

export function appendFilterOptions(select, field, value) {
	(field.options || []).forEach((entry) => {
		const option = document.createElement('option');
		const optionValue = entry && typeof entry === 'object' ? entry.value : entry;
		const optionLabel = entry && typeof entry === 'object' ? entry.label : entry;
		option.value = optionValue ?? '';
		const label = String(optionLabel ?? option.value).trim();
		option.textContent = option.value === '' && field.placeholder
			? field.placeholder
			: label || getFilterLabel(field);
		option.selected = String(option.value) === String(value ?? '');
		select.appendChild(option);
	});
}

export function createClearableTextControl(input, label, onClear, iconName = 'search') {
	const wrapper = createIconControl(input, iconName);
	const frame = iconName ? wrapper : document.createElement('span');
	frame.classList.add('mg-clearable-text');
	const button = document.createElement('button');
	button.type = 'button';
	button.className = 'mg-clear-text-button';
	button.title = label;
	button.setAttribute('aria-label', label);
	button.appendChild(createIcon('x'));

	function updateButton() {
		button.disabled = input.value === '' || input.disabled || input.readOnly;
	}

	input.addEventListener('input', updateButton);
	button.addEventListener('click', () => {
		input.focus();
		input.value = '';
		updateButton();
		onClear();
	});
	updateButton();
	frame.append(input, button);
	return frame;
}

export function getFilterIcon(field, defaultIcon) {
	return field.icon === false ? null : field.icon || defaultIcon;
}

/** Apply explicitly configured local filters to the canonical rows, before sorting and paging. */
export function applyLocalFilters(rows, fields, values) {
	const active = (fields || []).filter(field => field.match && values[field.key] !== '' && values[field.key] !== undefined && values[field.key] !== null);
	if (!active.length) return rows;
	return rows.filter(row => active.every(field => {
		const value = String(values[field.key]);
		const candidate = row[field.key];
		switch (field.match) {
			case 'equals': return candidate !== undefined && candidate !== null && String(candidate) === value;
			case 'includes': return Array.isArray(candidate) && candidate.some(item => String(item) === value);
			case 'contains': return String(candidate ?? '').toLowerCase().includes(value.toLowerCase());
			default: throw new Error(`Unknown local filter match: ${field.match}`);
		}
	}));
}
