import { _ as escape_html, a as ensure_array_like, d as unsubscribe_stores, f as html, h as attr, l as store_get, o as head, r as bind_props } from "../../../../chunks/server2.js";
import { i as fallback } from "../../../../chunks/utils.js";
import { a as getChartTheme, i as ECharts, n as buildFullChartOption } from "../../../../chunks/fullChart.js";
import { s as theme } from "../../../../chunks/config.js";
import { r as getDescriptionSections } from "../../../../chunks/descriptionSections.js";
// src/routes/products/[product]/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var $$store_subs;
		let productType;
		let data = fallback($$props["data"], () => ({}), true);
		let product = null;
		let productTypes = [];
		let chartTheme = getChartTheme(store_get($$store_subs ??= {}, "$theme", theme));
		let chartOption = {};
		let pageTitle = "Product";
		let productDescriptionSections = [];
		$: product = data?.product ?? null;
		$: productTypes = data?.productTypes ?? [];
		$: productType = productTypes.find((item) => String(item.key) === String(product?.product_type_key)) || null;
		$: chartTheme = getChartTheme(store_get($$store_subs ??= {}, "$theme", theme));
		$: chartOption = product ? buildFullChartOption({
			rpmLines: product.rpm_lines || [],
			rpmPoints: (product.rpm_lines || []).flatMap((line) => (line.points || []).map((point) => ({
				...point,
				rpm: point.rpm ?? line.rpm,
				rpm_line_id: line.id,
				product_id: product.id
			}))),
			efficiencyPoints: product.efficiency_points || [],
			chartTheme,
			title: `${product.product_type_label || product.product_type_key || "Product"} | ${product.series_name ? `${product.series_name} - ` : ""}${product.model} performance graph`,
			graphConfig: productType || null,
			graphMode: "product",
			permissibleUseMode: product?.permissible_use_mode || "both",
			clipRpmAreaToPermissibleUse: true,
			showRpmBandShading: Boolean(product?.show_rpm_band_shading ?? productType?.supports_band_graph_style ?? true),
			graphStyle: {
				band_graph_background_color: product?.band_graph_background_color,
				band_graph_label_text_color: product?.band_graph_label_text_color,
				band_graph_faded_opacity: product?.band_graph_faded_opacity,
				band_graph_permissible_label_color: product?.band_graph_permissible_label_color
			},
			adaptGraphBackgroundToTheme: true
		}) : {};
		$: productDescriptionSections = getDescriptionSections(product || {});
		$: pageTitle = product ? `${product.model} | ${product.product_type_label || product.product_type_key || "Product"}` : "Product";
		head("1e2w8fh", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>${escape_html(pageTitle)}</title>`);
			});
		});
		$$renderer.push(`<div class="product-public-page svelte-1e2w8fh"><section class="hero-panel card shadow-sm border-0 mb-4 svelte-1e2w8fh"><div class="card-body p-4 p-lg-5"><div class="d-flex flex-wrap justify-content-between align-items-start gap-3"><div class="me-auto"><p class="eyebrow mb-2 svelte-1e2w8fh">Customer Facing</p> <h1 class="display-title mb-2 svelte-1e2w8fh">${escape_html(product?.model || "Product")}</h1> <p class="lead text-body-secondary mb-0">${escape_html(product?.product_type_label || product?.product_type_key || "Product")} `);
		if (product?.series_name) $$renderer.push(`<!--[0--><span class="dot svelte-1e2w8fh">•</span> ${escape_html(product.series_name)}`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></p></div> <div class="d-flex flex-wrap gap-2">`);
		if (product?.product_printed_pdf_url || product?.product_pdf_url) $$renderer.push(`<!--[0--><a class="btn btn-outline-secondary"${attr("href", product.product_printed_pdf_url || product.product_pdf_url)} target="_blank" rel="noreferrer">PDF</a>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div></div></div></section> <section class="card shadow-sm border-0 graph-panel mb-4 svelte-1e2w8fh"><div class="card-body p-3 p-lg-4"><div class="d-flex flex-wrap align-items-center gap-2 mb-3"><div><h2 class="h4 mb-1">Performance Graph</h2> <p class="text-body-secondary mb-0">Interactive chart with the shared internal graph logic.</p></div> <div class="ms-auto small text-body-secondary">`);
		if (product?.graph_image_url) $$renderer.push(`<!--[0--><a${attr("href", product.graph_image_url)} target="_blank" rel="noreferrer">Static image fallback</a>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div></div> `);
		if (chartOption && Object.keys(chartOption).length) {
			$$renderer.push(`<!--[0--><div class="chart-wrap svelte-1e2w8fh">`);
			ECharts($$renderer, {
				option: chartOption,
				height: "720px"
			});
			$$renderer.push(`<!----></div>`);
		} else $$renderer.push(`<!--[-1--><div class="empty-state svelte-1e2w8fh"><p class="mb-0">No graph data is available for this product yet.</p></div>`);
		$$renderer.push(`<!--]--></div></section> <section class="row g-4"><!--[-->`);
		const each_array = ensure_array_like(productDescriptionSections);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let section = each_array[$$index];
			$$renderer.push(`<div class="col-12 col-xl-6"><div class="card shadow-sm h-100 border-0"><div class="card-body p-4"><div class="public-html svelte-1e2w8fh">${html(section.html || "<p class=\"text-body-secondary mb-0\">Not provided.</p>")}</div></div></div></div>`);
		}
		$$renderer.push(`<!--]--></section> `);
		if (product?.primary_product_image_url) $$renderer.push(`<!--[0--><section class="card shadow-sm border-0 mt-4"><div class="card-body p-4"><p class="section-label mb-3 svelte-1e2w8fh">Product Image</p> <img class="product-image-large svelte-1e2w8fh"${attr("src", product.primary_product_image_url)}${attr("alt", `${product.model} product image`)}/></div></section>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
		if ($$store_subs) unsubscribe_stores($$store_subs);
		bind_props($$props, { data });
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map