import { redirect } from "@sveltejs/kit";
// src/routes/editor/edit/+page.js
function productEditPath(product = "") {
	return product ? `/editor/edit/${encodeURIComponent(String(product))}` : "/editor/edit";
}
async function load({ fetch, url }) {
	const product = url.searchParams.get("product") || "";
	const series = url.searchParams.get("series") || "";
	const selectionOnly = url.searchParams.get("selectionOnly") === "1";
	if (product && !selectionOnly) throw redirect(307, productEditPath(product));
	return {
		product,
		series,
		selectionOnly
	};
}
export { load };

//# sourceMappingURL=_page.js.map