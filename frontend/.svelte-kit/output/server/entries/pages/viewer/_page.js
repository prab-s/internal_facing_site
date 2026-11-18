import { redirect } from "@sveltejs/kit";
// src/routes/viewer/+page.js
function viewerPath(tab, record = "") {
	return `/viewer/${tab || "product"}${record == null || record === "" ? "" : `/${encodeURIComponent(String(record))}`}`;
}
function load({ url }) {
	const tab = url.searchParams.get("tab") || "";
	const product = url.searchParams.get("product") || "";
	const productType = url.searchParams.get("product_type") || "";
	const series = url.searchParams.get("series") || "";
	if (tab === "series" || !tab && series) throw redirect(307, viewerPath("series", series));
	if (tab === "product-type" || !tab && productType) throw redirect(307, viewerPath("product-type", productType));
	if (tab === "product" || !tab && product) throw redirect(307, viewerPath("product", product));
	throw redirect(307, viewerPath("product"));
}
export { load };

//# sourceMappingURL=_page.js.map