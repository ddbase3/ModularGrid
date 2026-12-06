import {
	HtmlTableAdapter,
	ModularGrid,
	SearchPlugin,
	PageSizePlugin,
	InfoPlugin,
	PagingPlugin,
	ResetPlugin,
	createClassicLayout
} from '../../../../assets/modulargrid/index.js';

const adapter = new HtmlTableAdapter('#source-table', {
	hideSource: true
});

const layout = createClassicLayout({
	top: ['toolbar', 'actions'],
	bottom: ['footerInfo']
});

const grid = new ModularGrid('#html-grid', {
	pluginOptions: { paging: { zone: 'footerInfo', order: 30 } },
	layout,
	adapter,
	pageSize: 4,
	pageSizeOptions: [4, 7, 10],
	plugins: [
		SearchPlugin,
		PageSizePlugin,
		InfoPlugin,
		PagingPlugin,
		ResetPlugin
	]
});

await grid.init();

window.htmlGrid = grid;
