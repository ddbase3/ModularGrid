import { addControlIcon, createIconControl, createIcon } from '../utils/icons.js';
import { appendContent } from '../utils/dom.js';
import { applyLocalFilters, appendFilterOptions, applyFilterControlMetadata, createClearableTextControl, getFilterIcon, getFilterLabel } from '../utils/filterControls.js';
import { attachFloatingDropdown, setFloatingDropdownOpenState } from '../utils/dropdown.js';

function resolveOptions(context) {
	return {
		zone: 'toolbar',
		order: 20,
		stateKey: 'filters',
		visibilityStateKey: 'compactFilterVisibility',
		showClearButton: true,
		showPicker: true,
		clearLabel: context.getString('clearFilters'),
		addLabel: context.getString('addFilter'),
		addPlaceholder: context.getString('selectOptionalFilter'),
		pickerWidth: null,
		pickerMinWidth: null,
		removeLabel: context.getString('removeFilter'),
		debounceMs: 250,
		fields: [],
		initialValues: {},
		initialVisibleKeys: [],
		...context.getPluginOptions('compactFilters')
	};
}

function getDefaultValue(field) {
	if (Object.prototype.hasOwnProperty.call(field, 'defaultValue')) {
		return field.defaultValue;
	}

	if (field.type === 'checkbox') {
		return false;
	}

	return getEmptyValue(field);
}

function getEmptyValue(field) {
	if (Object.prototype.hasOwnProperty.call(field, 'emptyValue')) {
		return field.emptyValue;
	}

	if (field.type === 'checkbox') {
		return false;
	}

	if (field.type === 'multiselect') {
		return [];
	}

	if (field.type === 'range') {
		return {
			min: '',
			max: ''
		};
	}

	if (field.type === 'daterange' || field.type === 'datetimerange') {
		return {
			from: '',
			to: ''
		};
	}

	return '';
}

function buildDefaultFilterState(options) {
	const nextState = {};

	(options.fields || []).forEach((field) => {
		if (!field || !field.key) {
			return;
		}

		nextState[field.key] = normalizeFieldValue(field, getDefaultValue(field));
	});

	return nextState;
}

function buildInitialFilterState(options, currentState = {}) {
	const nextState = buildDefaultFilterState(options);

	Object.entries(options.initialValues || {}).forEach(([key, value]) => {
		const field = getFieldByKey(options, key) || {
			key,
			type: 'text'
		};

		nextState[key] = normalizeFieldValue(field, value);
	});

	Object.entries(currentState || {}).forEach(([key, value]) => {
		const field = getFieldByKey(options, key) || {
			key,
			type: 'text'
		};

		nextState[key] = normalizeFieldValue(field, value);
	});

	return nextState;
}

function getFilterState(context, options) {
	const state = context.peekState();
	return state[options.stateKey] || {};
}

function getFieldByKey(options, key) {
	return (options.fields || []).find((field) => field?.key === key) || null;
}

function normalizeVisibleKeys(value) {
	if (Array.isArray(value)) {
		return value.map((key) => String(key || '')).filter((key) => key !== '');
	}

	if (value && typeof value === 'object') {
		if (Array.isArray(value.visibleKeys)) {
			return normalizeVisibleKeys(value.visibleKeys);
		}

		return Object.entries(value)
			.filter(([, visible]) => visible === true)
			.map(([key]) => String(key || ''))
			.filter((key) => key !== '');
	}

	return [];
}

function getVisibilityState(context, options) {
	const state = context.peekState();
	const visibility = state[options.visibilityStateKey] || {};

	return {
		visibleKeys: normalizeVisibleKeys(visibility)
	};
}

function isOptionalField(field) {
	if (!field || !field.key) {
		return false;
	}

	if (field.visibility === 'optional' || field.optional === true) {
		return true;
	}

	if (field.visibility === 'always' || field.alwaysVisible === true) {
		return false;
	}

	return false;
}

function valueSignature(value) {
	try {
		return JSON.stringify(value);
	} catch (error) {
		return String(value);
	}
}

function areValuesEqual(a, b) {
	return valueSignature(a) === valueSignature(b);
}

function isEmptyValue(field, value) {
	if (typeof field.isEmpty === 'function') {
		return field.isEmpty(value, field) === true;
	}

	return areValuesEqual(
		normalizeFieldValue(field, value),
		normalizeFieldValue(field, getEmptyValue(field))
	);
}

function buildVisibilityState(visibleKeys) {
	return {
		visibleKeys: Array.from(new Set(visibleKeys.map((key) => String(key || '')).filter((key) => key !== '')))
	};
}

function buildInitialVisibilityState(options, currentVisibility = {}, filterState = {}) {
	const visibleKeys = new Set([
		...normalizeVisibleKeys(options.initialVisibleKeys),
		...normalizeVisibleKeys(currentVisibility)
	]);

	(options.fields || []).forEach((field) => {
		if (!isOptionalField(field)) {
			return;
		}

		if (!Object.prototype.hasOwnProperty.call(filterState, field.key)) {
			return;
		}

		if (!isEmptyValue(field, filterState[field.key])) {
			visibleKeys.add(field.key);
		}
	});

	return buildVisibilityState(Array.from(visibleKeys));
}

function normalizeFieldValue(field, value) {
	if (typeof field.normalize === 'function') {
		return field.normalize(value, field);
	}

	if (field.type === 'checkbox') {
		return value === true;
	}

	if (field.type === 'multiselect') {
		if (Array.isArray(value)) {
			return value.map((entry) => String(entry ?? '')).filter((entry) => entry !== '');
		}

		if (value === null || value === undefined || value === '') {
			return [];
		}

		return [String(value)];
	}

	if (field.type === 'number' || field.type === 'slider') {
		if (value === null || value === undefined || value === '') {
			return '';
		}

		const numberValue = Number(value);
		return Number.isFinite(numberValue) ? numberValue : '';
	}

	return value ?? '';
}

function clearTimers(context) {
	const timers = context._compactFiltersPluginTimers || {};

	Object.values(timers).forEach((timerId) => {
		window.clearTimeout(timerId);
	});

	context._compactFiltersPluginTimers = {};
}

function destroyRenderedControls(context) {
	const controls = context._compactFiltersPluginControls || [];

	controls.forEach((entry) => {
		if (!entry) {
			return;
		}

		if (entry.instance && typeof entry.instance.destroy === 'function') {
			entry.instance.destroy();
			return;
		}

		if (entry.field && typeof entry.field.destroyControl === 'function') {
			entry.field.destroyControl(entry.instance, entry.api);
		}
	});

	context._compactFiltersPluginControls = [];
}

function scheduleFieldUpdate(context, options, field, value) {
	const delay = Math.max(0, Number(field.debounceMs ?? options.debounceMs ?? 0) || 0);
	const fieldType = field.type || 'text';

	if (delay === 0 || (fieldType !== 'text' && fieldType !== 'search')) {
		context.execute('setFilterValue', {
			key: field.key,
			value
		});
		return;
	}

	context._compactFiltersPluginTimers = context._compactFiltersPluginTimers || {};

	if (context._compactFiltersPluginTimers[field.key]) {
		window.clearTimeout(context._compactFiltersPluginTimers[field.key]);
	}

	context._compactFiltersPluginTimers[field.key] = window.setTimeout(() => {
		delete context._compactFiltersPluginTimers[field.key];

		context.execute('setFilterValue', {
			key: field.key,
			value
		});
	}, delay);
}

function emitFiltersChanged(context, options, filters) {
	context.events.emit('filters:changed', {
		grid: context.grid,
		stateKey: options.stateKey,
		filters
	});
}

function emitVisibilityChanged(context, options, visibility) {
	context.events.emit('compactFilters:visibilityChanged', {
		grid: context.grid,
		stateKey: options.visibilityStateKey,
		visibility
	});
}

function setFilterState(context, options, nextFilters, nextVisibility = null) {
	const patch = {
		[options.stateKey]: nextFilters,
		query: {
			page: 1
		}
	};

	if (nextVisibility !== null) {
		patch[options.visibilityStateKey] = nextVisibility;
	}

	context.setState(patch);
	emitFiltersChanged(context, options, nextFilters);

	if (nextVisibility !== null) {
		emitVisibilityChanged(context, options, nextVisibility);
	}

	return context.grid;
}

function setVisibilityState(context, options, nextVisibility) {
	context.setState({
		[options.visibilityStateKey]: nextVisibility
	});

	emitVisibilityChanged(context, options, nextVisibility);

	return context.grid;
}

function appendFieldDimensions(element, field) {
	if (field.width) {
		element.style.width = `${field.width}px`;
	}

	if (field.minWidth) {
		element.style.minWidth = `${field.minWidth}px`;
	}

	if (field.maxWidth) {
		element.style.maxWidth = `${field.maxWidth}px`;
	}
}

function createFieldGroup(field) {
	const wrapper = document.createElement('div');
	wrapper.className = 'mg-control-group mg-filter-group mg-compact-filter-group';
	wrapper.dataset.filterKey = field.key;

	// Compound controls without a single input keep their group caption.
	if (typeof field.renderControl !== 'function' && ['daterange', 'datetimerange', 'range', 'slider', 'radio'].includes(field.type)) {
		const label = document.createElement('span');
		label.className = 'mg-label';
		label.textContent = getFilterLabel(field);
		wrapper.appendChild(label);
	}

	return wrapper;
}

function getOptionValue(option) {
	return option && typeof option === 'object' ? option.value : option;
}

function getOptionLabel(option) {
	return option && typeof option === 'object' ? option.label : option;
}

function getMultiselectSummary(context, field, selectedValues) {
	const selectedSet = new Set(selectedValues.map((value) => String(value)));
	const selectedOptions = (field.options || []).filter((option) => selectedSet.has(String(getOptionValue(option) ?? '')));

	if (selectedOptions.length === 0) {
		return field.placeholder || field.emptyLabel || field.label || field.key;
	}

	if (selectedOptions.length === 1) {
		return getOptionLabel(selectedOptions[0]) ?? String(getOptionValue(selectedOptions[0]) ?? '');
	}

	return field.selectedLabel || `${getFilterLabel(field)}: ${selectedOptions.length} ${context.getString('selected')}`;
}

function renderMultiselectControl(context, options, field, value) {
	const selectedValues = normalizeFieldValue(Object.assign({}, field, { type: 'multiselect' }), value);
	const selectedSet = new Set(selectedValues.map((entry) => String(entry)));
	const details = document.createElement('details');
	details.className = 'mg-dropdown mg-compact-multiselect mg-compact-filter-control';

	const summary = document.createElement('summary');
	summary.className = 'mg-button mg-dropdown-summary mg-compact-multiselect-summary';
	summary.textContent = getMultiselectSummary(context, field, selectedValues);
	summary.setAttribute('aria-label', `${getFilterLabel(field)}: ${summary.textContent}`);
	addControlIcon(summary, getFilterIcon(field, 'funnel'));
	summary.dataset.mgFocusKey = `filter-${options.stateKey}-${field.key}`;

	const menu = document.createElement('div');
	menu.className = 'mg-dropdown-menu mg-compact-multiselect-menu';

	const list = document.createElement('div');
	list.className = 'mg-checkbox-list mg-compact-multiselect-list';

	(field.options || []).forEach((entry) => {
		const optionValue = getOptionValue(entry) ?? '';
		const optionLabel = getOptionLabel(entry) ?? optionValue;
		const row = document.createElement('label');
		row.className = 'mg-checkbox-row mg-compact-multiselect-option';

		const input = document.createElement('input');
		input.type = 'checkbox';
		input.value = optionValue;
		input.checked = selectedSet.has(String(optionValue));
		input.name = field.name || field.key;
		input.dataset.key = field.key;
		input.dataset.filterKey = field.key;

		input.addEventListener('change', () => {
			const nextValues = Array.from(list.querySelectorAll('input[type="checkbox"]'))
				.filter((checkbox) => checkbox.checked)
				.map((checkbox) => checkbox.value)
				.filter((entryValue) => entryValue !== '');

			setFloatingDropdownOpenState(context.grid, `filter-${options.stateKey}-${field.key}-multiselect`, true);
			scheduleFieldUpdate(context, options, field, nextValues);
		});

		const text = document.createElement('span');
		text.textContent = optionLabel;

		row.appendChild(input);
		row.appendChild(text);
		list.appendChild(row);
	});

	if (list.children.length === 0) {
		const empty = document.createElement('div');
		empty.className = 'mg-empty-message';
		empty.textContent = field.emptyOptionsLabel || context.getString('noOptions');
		menu.appendChild(empty);
	} else {
		menu.appendChild(list);
	}

	details.appendChild(summary);
	details.appendChild(menu);
	appendFieldDimensions(details, field);

	attachFloatingDropdown(details, {
		grid: context.grid,
		summary,
		menu,
		preferredAlign: 'start',
		stateKey: `filter-${options.stateKey}-${field.key}-multiselect`
	});

	return details;
}

function renderSelectControl(context, options, field, value) {
	const select = document.createElement('select');
	select.className = 'mg-select mg-compact-filter-control';
	applyFilterControlMetadata(select, options, field);

	appendFilterOptions(select, field, value);

	appendFieldDimensions(select, field);

	select.addEventListener('change', () => {
		scheduleFieldUpdate(context, options, field, select.value);
	});

	return createIconControl(select, getFilterIcon(field, 'funnel'));
}

function renderTextControl(context, options, field, value) {
	const input = document.createElement('input');
	input.type = field.type === 'search' ? 'search' : 'text';
	input.className = 'mg-input mg-compact-filter-control';
	input.placeholder = field.placeholder || getFilterLabel(field);
	input.value = value ?? '';
	applyFilterControlMetadata(input, options, field);
	appendFieldDimensions(input, field);

	input.addEventListener('input', () => {
		scheduleFieldUpdate(context, options, field, input.value);
	});

	return createClearableTextControl(input, `${context.getString('clear')}: ${getFilterLabel(field)}`, () => {
		context.execute('setFilterValue', { key: field.key, value: getEmptyValue(field) });
	}, getFilterIcon(field, 'search'));
}

function renderNumberControl(context, options, field, value) {
	const input = document.createElement('input');
	input.type = field.type === 'range' ? 'range' : 'number';
	input.className = 'mg-input mg-compact-filter-control';
	if (field.type !== 'range') {
		input.placeholder = field.placeholder || getFilterLabel(field);
	}
	input.value = value ?? '';
	applyFilterControlMetadata(input, options, field);
	appendFieldDimensions(input, field);

	['min', 'max', 'step'].forEach((attribute) => {
		if (field[attribute] !== undefined && field[attribute] !== null) {
			input.setAttribute(attribute, String(field[attribute]));
		}
	});

	input.addEventListener('input', () => {
		scheduleFieldUpdate(context, options, field, input.value);
	});

	return field.type === 'range' ? input : createIconControl(input, getFilterIcon(field, '123'));
}


function renderSliderControl(context, options, field, value) {
	const wrapper = document.createElement('div');
	const input = document.createElement('input');
	const output = document.createElement('span');
	const minValue = field.min !== undefined && field.min !== null ? Number(field.min) : 0;
	const maxValue = field.max !== undefined && field.max !== null ? Number(field.max) : 100;
	const stepValue = field.step !== undefined && field.step !== null ? Number(field.step) : 1;
	const numberValue = Number(value);
	const hasValue = value !== null && value !== undefined && value !== '' && Number.isFinite(numberValue);

	wrapper.className = 'mg-compact-slider mg-compact-filter-control';
	input.type = 'range';
	input.className = 'mg-compact-slider-input';
	input.min = Number.isFinite(minValue) ? String(minValue) : '0';
	input.max = Number.isFinite(maxValue) ? String(maxValue) : '100';
	input.step = Number.isFinite(stepValue) && stepValue > 0 ? String(stepValue) : '1';
	input.value = hasValue ? String(numberValue) : input.min;
	output.className = 'mg-compact-slider-value';
	applyFilterControlMetadata(input, options, field);

	if (field.width) {
		input.style.width = `${field.width}px`;
	}

	if (field.minWidth) {
		input.style.minWidth = `${field.minWidth}px`;
	}

	if (field.maxWidth) {
		input.style.maxWidth = `${field.maxWidth}px`;
	}

	function updateOutput() {
		if (!hasValue && input.value === input.min) {
			output.textContent = field.emptyLabel || '—';
			return;
		}

		output.textContent = field.valueLabelPrefix
			? `${field.valueLabelPrefix}${input.value}${field.valueLabelSuffix || ''}`
			: `${input.value}${field.valueLabelSuffix || ''}`;
	}

	input.addEventListener('input', () => {
		output.textContent = field.valueLabelPrefix
			? `${field.valueLabelPrefix}${input.value}${field.valueLabelSuffix || ''}`
			: `${input.value}${field.valueLabelSuffix || ''}`;
	});

	input.addEventListener('change', () => {
		const nextValue = Number(input.value);
		scheduleFieldUpdate(context, options, field, Number.isFinite(nextValue) ? nextValue : '');
	});

	updateOutput();
	wrapper.appendChild(input);
	wrapper.appendChild(output);

	return wrapper;
}

function renderDateControl(context, options, field, value) {
	const input = document.createElement('input');
	input.type = field.type === 'datetime' ? 'datetime-local' : 'date';
	input.className = 'mg-input mg-compact-filter-control';
	input.value = value ?? '';
	applyFilterControlMetadata(input, options, field);
	appendFieldDimensions(input, field);

	input.addEventListener('change', () => {
		scheduleFieldUpdate(context, options, field, input.value);
	});

	return input;
}

function renderCheckboxControl(context, options, field, value) {
	const label = document.createElement('label');
	label.className = 'mg-inline-buttons mg-filter-checkbox mg-compact-filter-control';

	const input = document.createElement('input');
	input.type = 'checkbox';
	input.checked = value === true;
	applyFilterControlMetadata(input, options, field);

	input.addEventListener('change', () => {
		scheduleFieldUpdate(context, options, field, input.checked);
	});

	const text = document.createElement('span');
	text.textContent = field.checkboxLabel || field.label || field.key;

	label.appendChild(input);
	label.appendChild(text);

	return label;
}

function renderRadioControl(context, options, field, value) {
	const wrapper = document.createElement('div');
	wrapper.className = 'mg-inline-buttons mg-compact-radio-group mg-compact-filter-control';
	wrapper.setAttribute('role', 'group');
	wrapper.setAttribute('aria-label', getFilterLabel(field));

	(field.options || []).forEach((entry) => {
		const optionValue = entry && typeof entry === 'object' ? entry.value : entry;
		const optionLabel = entry && typeof entry === 'object' ? entry.label : entry;
		const label = document.createElement('label');
		label.className = 'mg-inline-buttons mg-compact-radio-option';

		const input = document.createElement('input');
		input.type = 'radio';
		input.name = field.name || field.key;
		input.value = optionValue ?? '';
		input.checked = String(input.value) === String(value ?? '');
		input.dataset.key = field.key;
		input.dataset.filterKey = field.key;
		input.dataset.mgFocusKey = `filter-${options.stateKey}-${field.key}-${String(input.value)}`;

		input.addEventListener('change', () => {
			if (input.checked) {
				scheduleFieldUpdate(context, options, field, input.value);
			}
		});

		const text = document.createElement('span');
		text.textContent = optionLabel ?? input.value;

		label.appendChild(input);
		label.appendChild(text);
		wrapper.appendChild(label);
	});

	return wrapper;
}

function renderCustomControl(context, options, field, value, viewModel) {
	const api = {
		grid: context.grid,
		context,
		field,
		value,
		defaultValue: getDefaultValue(field),
		emptyValue: getEmptyValue(field),
		viewModel,
		setValue(nextValue) {
			scheduleFieldUpdate(context, options, field, nextValue);
		},
		clearValue() {
			scheduleFieldUpdate(context, options, field, getDefaultValue(field));
		},
		hideFilter() {
			context.execute('hideCompactFilter', {
				key: field.key
			});
		}
	};
	const result = field.renderControl(api);
	const element = result && result.element ? result.element : result;

	if (result && (typeof result.destroy === 'function' || typeof field.destroyControl === 'function')) {
		context._compactFiltersPluginControls = context._compactFiltersPluginControls || [];
		context._compactFiltersPluginControls.push({
			field,
			instance: result,
			api
		});
	}

	return element;
}

function renderControl(context, options, field, value, viewModel) {
	if (typeof field.renderControl === 'function') {
		return renderCustomControl(context, options, field, value, viewModel);
	}

	if (field.type === 'select') {
		return renderSelectControl(context, options, field, value);
	}

	if (field.type === 'multiselect') {
		return renderMultiselectControl(context, options, field, value);
	}

	if (field.type === 'checkbox') {
		return renderCheckboxControl(context, options, field, value);
	}

	if (field.type === 'radio') {
		return renderRadioControl(context, options, field, value);
	}

	if (field.type === 'slider') {
		return renderSliderControl(context, options, field, value);
	}

	if (field.type === 'number' || field.type === 'range') {
		return renderNumberControl(context, options, field, value);
	}

	if (field.type === 'date' || field.type === 'datetime') {
		return renderDateControl(context, options, field, value);
	}

	return renderTextControl(context, options, field, value);
}

function renderField(context, options, field, value, viewModel) {
	if (!field || !field.key) {
		return null;
	}

	const wrapper = createFieldGroup(field);
	const control = renderControl(context, options, field, value, viewModel);

	if (control instanceof HTMLInputElement && (['date', 'datetime'].includes(field.type) || typeof field.renderControl === 'function')) {
		const frame = document.createElement('label');
		frame.className = 'mg-filter-captioned-input';
		const caption = document.createElement('span');
		caption.className = 'mg-filter-caption';
		caption.textContent = getFilterLabel(field);
		control.setAttribute('aria-label', getFilterLabel(field));
		const icon = getFilterIcon(field, ['date', 'datetime'].includes(field.type) ? 'calendar3' : 'funnel');
		if (icon) {
			frame.appendChild(createIcon(icon));
		}
		frame.append(caption, control);
		wrapper.appendChild(frame);
	} else {
		if (typeof field.renderControl === 'function' && !wrapper.querySelector('.mg-label')) {
			const caption = document.createElement('span');
			caption.className = 'mg-label';
			caption.textContent = getFilterLabel(field);
			wrapper.appendChild(caption);
		}
		appendContent(wrapper, control);
	}

	if (isOptionalField(field)) {
		const removeButton = document.createElement('button');
		removeButton.type = 'button';
		removeButton.className = 'mg-button mg-compact-filter-remove';
		removeButton.title = options.removeLabel;
		removeButton.setAttribute('aria-label', options.removeLabel);
		removeButton.appendChild(createIcon('x'));

		removeButton.addEventListener('click', (event) => {
			event.preventDefault();
			event.stopPropagation();

			context.execute('hideCompactFilter', {
				key: field.key
			});
		});

		wrapper.appendChild(removeButton);
	}

	return wrapper;
}

function getOptionalFields(options) {
	return (options.fields || []).filter(isOptionalField);
}

function getVisibleKeys(options, filters, visibility) {
	const visibleKeys = new Set(normalizeVisibleKeys(visibility));

	(options.fields || []).forEach((field) => {
		if (!field || !field.key) {
			return;
		}

		if (!isOptionalField(field)) {
			visibleKeys.add(field.key);
			return;
		}

		if (Object.prototype.hasOwnProperty.call(filters, field.key) && !isEmptyValue(field, filters[field.key])) {
			visibleKeys.add(field.key);
		}
	});

	return visibleKeys;
}

function renderPicker(context, options, fields, visibleKeys) {
	const optionalFields = fields.filter(isOptionalField);

	if (options.showPicker === false || optionalFields.length === 0) {
		return null;
	}

	const hiddenOptionalFields = optionalFields.filter((field) => !visibleKeys.has(field.key));
	const wrapper = document.createElement('label');
	wrapper.className = 'mg-control-group mg-compact-filter-picker';

	const select = document.createElement('select');
	select.className = 'mg-select mg-compact-filter-picker-select';
	select.setAttribute('aria-label', options.addLabel || options.addPlaceholder);
	select.dataset.mgFocusKey = `filter-${options.stateKey}-picker`;
	select.disabled = hiddenOptionalFields.length === 0;

	if (options.pickerWidth) {
		select.style.width = `${options.pickerWidth}px`;
	}

	if (options.pickerMinWidth) {
		select.style.minWidth = `${options.pickerMinWidth}px`;
	}

	const placeholder = document.createElement('option');
	placeholder.value = '';
	placeholder.textContent = options.addPlaceholder || options.addLabel;
	select.appendChild(placeholder);

	hiddenOptionalFields.forEach((field) => {
		const option = document.createElement('option');
		option.value = field.key;
		option.textContent = field.label || field.key;
		select.appendChild(option);
	});

	select.addEventListener('change', () => {
		const key = select.value;

		if (key !== '') {
			context.execute('showCompactFilter', {
				key
			});
		}

		select.value = '';
	});

	wrapper.appendChild(createIconControl(select, 'plus-lg'));

	return wrapper;
}

export const CompactFiltersPlugin = {
	name: 'compactFilters',

	filterRows(context, rows) {
		const options = resolveOptions(context);
		return applyLocalFilters(rows, options.fields, context.peekState()[options.stateKey] || {});
	},

	install(context) {
		const options = resolveOptions(context);
		const currentState = context.peekState()[options.stateKey] || {};
		const initialFilters = buildInitialFilterState(options, currentState);
		const currentVisibility = context.peekState()[options.visibilityStateKey] || {};
		const initialVisibility = buildInitialVisibilityState(options, currentVisibility, initialFilters);

		context._compactFiltersPluginTimers = {};
		context._compactFiltersPluginControls = [];

		context._filterResetDispose = context.events.on('grid:reset', ({ sections }) => {
			if (sections.includes(options.stateKey)) clearTimers(context);
		});

		context.setState({
			[options.stateKey]: initialFilters,
			[options.visibilityStateKey]: initialVisibility
		});
	},

	destroy(context) {
		context._filterResetDispose?.();
		clearTimers(context);
		destroyRenderedControls(context);
	},

	commands: {
		setFilterValue(context, payload = {}) {
			const options = resolveOptions(context);
			const key = String(payload.key || '');

			if (!key) {
				return context.grid;
			}

			const timers = context._compactFiltersPluginTimers || {};
			if (Object.prototype.hasOwnProperty.call(timers, key)) {
				window.clearTimeout(timers[key]);
				delete timers[key];
			}

			const currentFilters = getFilterState(context, options);
			const field = getFieldByKey(options, key) || {
				key,
				type: 'text'
			};
			const nextValue = normalizeFieldValue(field, payload.value);
			const nextFilters = {
				...currentFilters,
				[key]: nextValue
			};
			let nextVisibility = null;

			if (isOptionalField(field) && !isEmptyValue(field, nextValue)) {
				const currentVisibility = getVisibilityState(context, options);
				nextVisibility = buildVisibilityState([
					...currentVisibility.visibleKeys,
					key
				]);
			}

			return setFilterState(context, options, nextFilters, nextVisibility);
		},

		clearFilters(context) {
			const options = resolveOptions(context);
			clearTimers(context);

			const nextFilters = buildDefaultFilterState(options);
			const nextVisibility = buildInitialVisibilityState(options, {}, nextFilters);

			return setFilterState(context, options, nextFilters, nextVisibility);
		},

		showCompactFilter(context, payload = {}) {
			const options = resolveOptions(context);
			const key = String(payload.key || '');
			const field = getFieldByKey(options, key);

			if (!field || !isOptionalField(field)) {
				return context.grid;
			}

			const currentVisibility = getVisibilityState(context, options);
			const nextVisibility = buildVisibilityState([
				...currentVisibility.visibleKeys,
				key
			]);

			return setVisibilityState(context, options, nextVisibility);
		},

		hideCompactFilter(context, payload = {}) {
			const options = resolveOptions(context);
			const key = String(payload.key || '');
			const field = getFieldByKey(options, key);

			if (!field || !isOptionalField(field)) {
				return context.grid;
			}

			const currentFilters = getFilterState(context, options);
			const currentVisibility = getVisibilityState(context, options);
			const nextFilters = {
				...currentFilters,
				[key]: getDefaultValue(field)
			};
			const nextVisibility = buildVisibilityState(
				currentVisibility.visibleKeys.filter((visibleKey) => visibleKey !== key)
			);

			return setFilterState(context, options, nextFilters, nextVisibility);
		},

		toggleCompactFilter(context, payload = {}) {
			const options = resolveOptions(context);
			const key = String(payload.key || '');
			const currentVisibility = getVisibilityState(context, options);

			if (currentVisibility.visibleKeys.includes(key)) {
				return context.execute('hideCompactFilter', {
					key
				});
			}

			return context.execute('showCompactFilter', {
				key
			});
		}
	},

	layoutContributions(context) {
		const options = resolveOptions(context);

		return [
			{
				zone: options.zone,
				order: options.order,
				render(renderContext = {}) {
					destroyRenderedControls(context);

					const state = getFilterState(context, options);
					const visibility = getVisibilityState(context, options);
					const fields = Array.isArray(options.fields) ? options.fields : [];

					if (fields.length === 0) {
						return null;
					}

					const visibleKeys = getVisibleKeys(options, state, visibility);
					const wrapper = document.createElement('div');
					wrapper.className = 'mg-inline-buttons mg-filters mg-compact-filters';

					const picker = renderPicker(context, options, fields, visibleKeys);

					if (picker) {
						wrapper.appendChild(picker);
					}

					fields.forEach((field) => {
						if (!field || !field.key || !visibleKeys.has(field.key)) {
							return;
						}

						const element = renderField(context, options, field, state[field.key], renderContext.viewModel);

						if (element) {
							wrapper.appendChild(element);
						}
					});

					if (options.showClearButton !== false) {
						const clearButton = document.createElement('button');
						clearButton.type = 'button';
						clearButton.className = 'mg-button mg-filter-clear mg-compact-filter-clear';
						clearButton.textContent = options.clearLabel;
						addControlIcon(clearButton, 'x');

						clearButton.addEventListener('click', () => {
							context.execute('clearFilters');
						});

						wrapper.appendChild(clearButton);
					}

					return wrapper;
				}
			}
		];
	}
};
