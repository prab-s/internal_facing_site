// src/routes/editor/series/edit/[series]/+page.js
async function load({ fetch, params }) {
	return { series: params.series || "" };
}
export { load };

//# sourceMappingURL=_page.js.map