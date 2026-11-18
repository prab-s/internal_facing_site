// src/routes/editor/edit/[product]/+page.js
async function load({ fetch, params }) {
	return { product: params.product || "" };
}
export { load };

//# sourceMappingURL=_page.js.map