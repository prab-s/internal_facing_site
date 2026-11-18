// src/routes/editor/product-types/edit/[product_type]/+page.js
async function load({ fetch, params }) {
	return { product_type: params.product_type || "" };
}
export { load };

//# sourceMappingURL=_page.js.map