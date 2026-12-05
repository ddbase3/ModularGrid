import { createClearableTextControl } from '../utils/filterControls.js';
import { createIconControl } from '../utils/icons.js';

function resolveOptions(context) {
	return {
		zone: 'toolbar',
		order: 10,
		label: context.getString('search'),
		placeholder: context.getString('searchPlaceholder'),
		showClearButton: true,
		icon: 'search',
		...context.getPluginOptions('search')
	};
}

export const SearchPlugin = {
	name: 'search',

	layoutContributions(context) {
		const options = resolveOptions(context);

		return [
			{
				zone: options.zone,
				order: options.order,
				render({ viewModel }) {
					const wrapper = document.createElement('div');
					wrapper.className = 'mg-control-group';

					const inputRow = document.createElement('div');
					inputRow.className = 'mg-inline-buttons';

					const input = document.createElement('input');
					input.type = 'search';
					input.className = 'mg-input';
					input.placeholder = options.placeholder || options.label || context.getString('search');
					input.setAttribute('aria-label', options.label || context.getString('search'));
					input.value = viewModel.search || '';
					input.dataset.mgFocusKey = 'search-input';

					input.addEventListener('input', () => {
						context.execute('setSearch', input.value);
					});

					inputRow.appendChild(options.showClearButton !== false
						? createClearableTextControl(input, `${context.getString('clear')}: ${options.label}`, () => context.execute('clearSearch'), options.icon)
						: createIconControl(input, options.icon));

					wrapper.appendChild(inputRow);

					return wrapper;
				}
			}
		];
	}
};
