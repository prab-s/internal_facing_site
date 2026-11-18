import { _ as escape_html, a as ensure_array_like, d as unsubscribe_stores, f as html, h as attr, l as store_get, o as head, r as bind_props, t as attr_class } from "../../../../../chunks/server2.js";
import { i as fallback } from "../../../../../chunks/utils.js";
import { n as beforeNavigate } from "../../../../../chunks/navigation.js";
import { n as onDestroy } from "../../../../../chunks/index-server.js";
import { E as getSeriesById, T as getSeries, d as getProduct, f as getProductChartData, m as getProductTypePdfContext } from "../../../../../chunks/api.js";
import { a as getChartTheme, i as ECharts, n as buildFullChartOption } from "../../../../../chunks/fullChart.js";
import { s as theme } from "../../../../../chunks/config.js";
import { r as getDescriptionSections } from "../../../../../chunks/descriptionSections.js";
import { t as JobProgressPanel } from "../../../../../chunks/JobProgressPanel.js";
import { t as SeriesNamesBadgeList } from "../../../../../chunks/SeriesNamesBadgeList.js";
import { t as AssociatedDocumentsPanel } from "../../../../../chunks/AssociatedDocumentsPanel.js";
import { n as fanAcousticVariant } from "../../../../../chunks/fanAcoustic.js";
// src/routes/viewer/[tab]/[[record]]/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var $$store_subs;
		let selectedSeriesPerformanceTableHtml, selectedProductTypeRecord, selectedProductTypeContextMissingSeries, selectedProductTypeContextWarning;
		let data = fallback($$props["data"], () => ({}), true);
		let products = [];
		let productTypes = [];
		let templateRegistry = {
			product_templates: [],
			series_templates: [],
			product_type_templates: []
		};
		let seriesRecords = [];
		let selectedProductId = normalizeViewerId(data?.product);
		let rpmLines = [];
		let rpmPoints = [];
		let efficiencyPoints = [];
		let chartOption = {};
		let loadingChart = false;
		let error = "";
		let search = "";
		let productTypeFilter = "";
		let seriesFilter = "";
		let filteredProducts = [];
		let seriesOptions = [];
		let selectedProduct = null;
		let productDescriptionSections = [];
		function normalizeViewerTab(value) {
			return value === "series" || value === "product-type" ? value : "product";
		}
		function normalizeViewerId(value) {
			if (value == null || value === "") return null;
			const numeric = Number(value);
			return Number.isNaN(numeric) ? null : numeric;
		}
		function normalizeViewerStringId(value) {
			if (value == null) return "";
			const stringValue = String(value);
			return stringValue === "null" || stringValue === "undefined" ? "" : stringValue;
		}
		let activeViewerTab = normalizeViewerTab(data?.tab);
		let selectedProductTypeId = normalizeViewerStringId(data?.product_type_id || data?.product_type);
		let selectedProductTypeContext = data?.product_type_context || null;
		let productPdfPreviewRevision = 0;
		let productTypePdfPreviewRevision = 0;
		let seriesPdfPreviewRevision = 0;
		let seriesTabProductTypeFilter = normalizeViewerStringId(data?.series_product_type_key);
		let seriesTabSeriesId = normalizeViewerStringId(data?.series);
		let seriesTabOptions = [];
		let selectedSeriesRecord = null;
		let selectedSeriesGraphRecord = null;
		let seriesDescriptionSections = [];
		let seriesChartOption = {};
		let loadingSeriesGraph = false;
		let productTypeContextRequestToken = 0;
		let seriesGraphRequestToken = 0;
		let productRequestToken = 0;
		let chartRequestToken = 0;
		let seriesOptionsRequestToken = 0;
		let seriesTabOptionsRequestToken = 0;
		let previousSelectedSeriesId = null;
		let previousSelectedProductTypeId = "";
		let previousActiveViewerTab = activeViewerTab;
		let refreshingProductGraphId = null;
		let refreshingProductPdfJob = null;
		let refreshingProductTypePdfJob = null;
		let refreshingSeriesGraphId = null;
		let refreshingSeriesPdfJob = null;
		function internalPerformanceTableHtml(value) {
			return String(value || "").replace(/href=(['"])\/products?\/(\d+)(?:-[^"']*)?\1/g, (_match, quote, productId) => `href=${quote}/viewer/product/${productId}${quote}`);
		}
		function productEditorUrl(productId) {
			return productId != null && productId !== "" ? `/editor/edit/${encodeURIComponent(String(productId))}` : "/editor/edit";
		}
		function seriesEditorUrl(seriesId) {
			return seriesId != null && seriesId !== "" ? `/editor/series/edit/${encodeURIComponent(String(seriesId))}` : "/editor/series/edit";
		}
		function productTypeEditorUrl(productTypeId) {
			return productTypeId != null && productTypeId !== "" ? `/editor/product-types/edit/${encodeURIComponent(String(productTypeId))}` : "/editor/product-types/edit";
		}
		function getCurrentProductType() {
			return productTypes.find((item) => item.key === selectedProduct?.product_type_key) || null;
		}
		function templateCollection(templateType) {
			if (templateType === "series") return templateRegistry.series_templates ?? [];
			if (templateType === "product_type") return templateRegistry.product_type_templates ?? [];
			return templateRegistry.product_templates ?? [];
		}
		function templateLabel(templateType, templateId, fallbackId) {
			const selectedId = templateId || fallbackId;
			const match = templateCollection(templateType).find((item) => item.id === selectedId);
			if (match?.label) return match.label;
			if (selectedId) return selectedId;
			return "Default";
		}
		function productPdfTemplateLabel(product) {
			return templateLabel("product", product?.printed_template_id, product?.template_id || product?.online_template_id || "product-final-1");
		}
		function productTypePdfTemplateLabel(productType) {
			return templateLabel("product_type", productType?.product_type_template_id, "product_type-default");
		}
		function seriesPdfTemplateLabel(series) {
			return templateLabel("series", series?.printed_template_id, series?.template_id || series?.online_template_id || "series-final-1");
		}
		function productTypePdfPreviewUrl(productType) {
			if (!productType?.product_type_pdf_url) return "";
			const separator = productType.product_type_pdf_url.includes("?") ? "&" : "?";
			return `${productType.product_type_pdf_url}${separator}security=pdf-frame-2-${productTypePdfPreviewRevision}`;
		}
		function versionedPdfPreviewUrl(baseUrl, revision) {
			if (!baseUrl) return "";
			return `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}security=pdf-frame-2-${revision}`;
		}
		function productPdfPreviewUrl(product) {
			return versionedPdfPreviewUrl(product?.product_printed_pdf_url || product?.product_pdf_url, productPdfPreviewRevision);
		}
		function seriesPdfPreviewUrl(series) {
			return versionedPdfPreviewUrl(series?.series_printed_pdf_url || series?.series_pdf_url, seriesPdfPreviewRevision);
		}
		function getCurrentGraphConfig() {
			const productType = getCurrentProductType();
			return productType ? {
				graph_kind: productType.graph_kind,
				supports_graph_overlays: productType.supports_graph_overlays,
				supports_band_graph_style: productType.supports_band_graph_style,
				graph_line_value_label: productType.graph_line_value_label,
				graph_line_value_unit: productType.graph_line_value_unit,
				graph_x_axis_label: productType.graph_x_axis_label,
				graph_x_axis_unit: productType.graph_x_axis_unit,
				graph_y_axis_label: productType.graph_y_axis_label,
				graph_y_axis_unit: productType.graph_y_axis_unit
			} : null;
		}
		function supportsGraphOverlays() {
			return getCurrentProductType()?.supports_graph_overlays ?? true;
		}
		function supportsBandGraphStyle() {
			return getCurrentProductType()?.supports_band_graph_style ?? true;
		}
		function graphHeading() {
			const productType = getCurrentProductType();
			if (!productType) return "Product graph";
			if (productType.graph_kind === "silencer_loss") return "Volume flow vs pressure loss";
			if (productType.graph_kind === "fan_map") return "Airflow vs pressure";
			return `${productType.label} graph`;
		}
		function buildProductSeriesOptions() {
			const options = /* @__PURE__ */ new Map();
			for (const series of seriesRecords) options.set(String(series.id ?? series.name), series);
			for (const product of products) {
				if (!product.series_name && !product.series_id) continue;
				const key = String(product.series_id ?? product.series_name);
				if (!options.has(key)) options.set(key, {
					id: product.series_id ?? null,
					name: product.series_name || "Unnamed series",
					product_type_key: product.product_type_key
				});
			}
			return [...options.values()].sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
		}
		function formatParameterValue(parameter) {
			if (parameter.value_string) return parameter.value_string;
			if (parameter.value_number != null) return `${parameter.value_number}${parameter.unit ? ` ${parameter.unit}` : ""}`;
			return "—";
		}
		function formatNumericValue(value) {
			if (value == null || value === "") return "—";
			const numeric = Number(value);
			return Number.isNaN(numeric) ? String(value) : `${numeric}`;
		}
		function productHasFanAcousticTable(product) {
			return product?.product_type_key === "fan";
		}
		function currentFanAcousticVariant(product) {
			return fanAcousticVariant(product?.fan_acoustic_table, product?.parameter_groups);
		}
		function flattenSeriesGraphPayload(seriesGraphPayload) {
			const rpmLines = Array.isArray(seriesGraphPayload?.rpmLines) ? seriesGraphPayload.rpmLines : [];
			const rpmPoints = [];
			for (const line of rpmLines) {
				const rpmLineId = line?.id != null ? line.id : rpmPoints.length + 1;
				const rpmValue = line?.rpm != null ? line.rpm : rpmLineId;
				(Array.isArray(line?.points) ? line.points : []).forEach((point, pointIndex) => {
					rpmPoints.push({
						id: point?.id ?? `${rpmLineId}-${pointIndex}`,
						airflow: point?.airflow,
						pressure: point?.pressure,
						rpm_line_id: rpmLineId,
						rpm: rpmValue
					});
				});
			}
			return {
				rpmLines,
				rpmPoints
			};
		}
		function buildChartOptions() {
			const currentProduct = selectedProduct;
			const chartTheme = getChartTheme(store_get($$store_subs ??= {}, "$theme", theme));
			const productTypeName = String(currentProduct?.product_type_label || currentProduct?.product_type_key || "").trim();
			const seriesName = String(currentProduct?.series_name || "").trim();
			const productName = String(currentProduct?.model || "Product Graph").trim();
			const titleParts = [];
			if (productTypeName) titleParts.push(productTypeName);
			const productSegment = `${seriesName ? `${seriesName} - ` : ""}${productName}`.trim();
			const chartTitle = `${titleParts.join(" | ")}${titleParts.length ? " | " : ""}${productSegment} performance graph`.trim();
			chartOption = buildFullChartOption({
				rpmLines,
				rpmPoints,
				efficiencyPoints,
				chartTheme,
				title: chartTitle || (currentProduct ? currentProduct.model : "Product Graph"),
				graphConfig: getCurrentGraphConfig(),
				graphMode: "product",
				permissibleUseMode: currentProduct?.permissible_use_mode || "both",
				clipRpmAreaToPermissibleUse: true,
				showRpmBandShading: supportsBandGraphStyle() ? currentProduct?.show_rpm_band_shading ?? true : false,
				showSecondaryAxis: supportsGraphOverlays(),
				adaptGraphBackgroundToTheme: true,
				graphStyle: currentProduct ? {
					band_graph_background_color: currentProduct.band_graph_background_color,
					band_graph_label_text_color: currentProduct.band_graph_label_text_color,
					band_graph_faded_opacity: currentProduct.band_graph_faded_opacity,
					band_graph_permissible_label_color: currentProduct.band_graph_permissible_label_color
				} : null
			});
		}
		function buildSeriesChartOptions() {
			const seriesGraphPayload = selectedSeriesGraphRecord?.series_graph_payload;
			if (!seriesGraphPayload?.hasGraphData) {
				seriesChartOption = {};
				return;
			}
			const rpmLines = Array.isArray(seriesGraphPayload.rpmLines) ? seriesGraphPayload.rpmLines : [];
			const rpmPoints = Array.isArray(seriesGraphPayload.rpmPoints) && seriesGraphPayload.rpmPoints.length ? seriesGraphPayload.rpmPoints : flattenSeriesGraphPayload(seriesGraphPayload).rpmPoints;
			const chartTheme = getChartTheme(store_get($$store_subs ??= {}, "$theme", theme));
			const seriesName = String(selectedSeriesGraphRecord?.name || "Series Graph").trim();
			const title = String(seriesGraphPayload.graphTitle || seriesGraphPayload.title || `${seriesName} performance graph`).trim();
			seriesChartOption = buildFullChartOption({
				rpmLines,
				rpmPoints,
				efficiencyPoints: Array.isArray(seriesGraphPayload.efficiencyPoints) ? seriesGraphPayload.efficiencyPoints : [],
				chartTheme,
				title,
				graphConfig: seriesGraphPayload.graphConfig,
				graphMode: "series",
				showRpmBandShading: Boolean(seriesGraphPayload.showRpmBandShading),
				graphStyle: seriesGraphPayload.graphStyle ?? null,
				adaptGraphBackgroundToTheme: true
			});
		}
		async function loadChartData() {
			const requestToken = ++chartRequestToken;
			if (!selectedProductId) {
				rpmLines = [];
				rpmPoints = [];
				efficiencyPoints = [];
				chartOption = {};
				return;
			}
			loadingChart = true;
			error = "";
			try {
				const chartData = await getProductChartData(selectedProductId);
				if (requestToken !== chartRequestToken) return;
				rpmLines = chartData.rpmLines;
				rpmPoints = chartData.rpmPoints;
				efficiencyPoints = chartData.efficiencyPoints;
				buildChartOptions();
			} catch (e) {
				if (requestToken !== chartRequestToken) return;
				error = e.message;
			} finally {
				if (requestToken === chartRequestToken) loadingChart = false;
			}
		}
		async function loadSeriesOptions() {
			const requestToken = ++seriesOptionsRequestToken;
			try {
				const explicitSeries = await getSeries({});
				if (requestToken !== seriesOptionsRequestToken) return;
				seriesRecords = explicitSeries;
			} catch {
				if (requestToken !== seriesOptionsRequestToken) return;
				seriesRecords = [];
			}
			seriesOptions = buildProductSeriesOptions();
			if (seriesFilter && !seriesOptions.some((series) => Number(series.id) === Number(seriesFilter) || String(series.name || "") === String(seriesFilter))) seriesFilter = "";
		}
		async function loadSeriesTabOptions() {
			const requestToken = ++seriesTabOptionsRequestToken;
			try {
				seriesTabOptions = await getSeries(seriesTabProductTypeFilter ? { product_type_key: seriesTabProductTypeFilter } : {});
				if (requestToken !== seriesTabOptionsRequestToken) return;
			} catch {
				if (requestToken !== seriesTabOptionsRequestToken) return;
				seriesTabOptions = [];
			}
			if (seriesTabSeriesId && !seriesTabOptions.some((series) => Number(series.id) === Number(seriesTabSeriesId))) {
				error = "Series not found.";
				seriesTabSeriesId = "";
			}
		}
		async function loadSelectedSeriesGraph() {
			const selectedSeriesId = selectedSeriesRecord?.id != null ? Number(selectedSeriesRecord.id) : null;
			const requestToken = ++seriesGraphRequestToken;
			if (!selectedSeriesId) {
				selectedSeriesGraphRecord = null;
				seriesChartOption = {};
				loadingSeriesGraph = false;
				return;
			}
			loadingSeriesGraph = true;
			try {
				const seriesDetail = await getSeriesById(selectedSeriesId);
				if (requestToken !== seriesGraphRequestToken) return;
				selectedSeriesGraphRecord = seriesDetail;
				buildSeriesChartOptions();
			} catch {
				if (requestToken !== seriesGraphRequestToken) return;
				selectedSeriesGraphRecord = null;
				seriesChartOption = {};
			} finally {
				if (requestToken === seriesGraphRequestToken) loadingSeriesGraph = false;
			}
		}
		async function loadProductTypeContext(productTypeId = selectedProductTypeRecord?.id) {
			const requestToken = ++productTypeContextRequestToken;
			if (!productTypeId) {
				selectedProductTypeContext = null;
				return;
			}
			try {
				const context = await getProductTypePdfContext(productTypeId);
				if (requestToken === productTypeContextRequestToken) selectedProductTypeContext = context;
			} catch {
				if (requestToken === productTypeContextRequestToken) selectedProductTypeContext = null;
			}
		}
		async function loadSelectedProduct() {
			const requestToken = ++productRequestToken;
			if (!selectedProductId) {
				selectedProduct = null;
				rpmLines = [];
				rpmPoints = [];
				efficiencyPoints = [];
				chartOption = {};
				return;
			}
			selectedProduct = null;
			rpmLines = [];
			rpmPoints = [];
			efficiencyPoints = [];
			chartOption = {};
			error = "";
			try {
				const product = await getProduct(selectedProductId);
				if (requestToken !== productRequestToken) return;
				selectedProduct = product;
			} catch (e) {
				if (requestToken !== productRequestToken) return;
				error = e.message;
				selectedProduct = null;
			}
		}
		let previousProductTypeFilter = "";
		let previousFilterKey = "";
		let previousSelectedProductId = null;
		let previousSeriesTabProductTypeFilter = "";
		beforeNavigate((navigation) => {
			if (navigation.to?.url && !navigation.to.url.pathname.startsWith("/viewer"));
		});
		onDestroy(() => {});
		$: if (productTypeFilter !== previousProductTypeFilter) {
			previousProductTypeFilter = productTypeFilter;
			seriesFilter = "";
			loadSeriesOptions();
		}
		$: {
			const filterKey = JSON.stringify({
				search,
				productTypeFilter,
				seriesFilter
			});
			if (filterKey !== previousFilterKey) previousFilterKey = filterKey;
		}
		$: productDescriptionSections = getDescriptionSections(selectedProduct || {});
		$: if (seriesTabProductTypeFilter !== previousSeriesTabProductTypeFilter) {
			previousSeriesTabProductTypeFilter = seriesTabProductTypeFilter;
			if (seriesTabProductTypeFilter) loadSeriesTabOptions();
		}
		$: selectedSeriesRecord = seriesTabOptions.find((series) => Number(series.id) === Number(seriesTabSeriesId)) || null;
		$: seriesDescriptionSections = getDescriptionSections(selectedSeriesRecord || {});
		$: if (String(selectedSeriesRecord?.id || "") !== String(previousSelectedSeriesId || "")) {
			previousSelectedSeriesId = selectedSeriesRecord?.id ?? null;
			selectedSeriesGraphRecord = null;
			seriesChartOption = {};
			loadSelectedSeriesGraph();
		}
		$: selectedSeriesPerformanceTableHtml = internalPerformanceTableHtml(selectedSeriesGraphRecord?.performance_table_html);
		$: if (store_get($$store_subs ??= {}, "$theme", theme), productTypes) buildChartOptions();
		$: if (selectedProductId !== previousSelectedProductId) {
			previousSelectedProductId = selectedProductId;
			loadSelectedProduct();
			loadChartData();
		}
		$: if (productTypes.length > 0 && selectedProductTypeId) {
			const normalizedProductType = productTypes.find((productType) => String(productType.id) === String(selectedProductTypeId) || String(productType.key) === String(selectedProductTypeId));
			if (normalizedProductType && String(selectedProductTypeId) !== String(normalizedProductType.id)) selectedProductTypeId = String(normalizedProductType.id);
		}
		$: selectedProductTypeRecord = productTypes.find((productType) => String(productType.id) === String(selectedProductTypeId) || String(productType.key) === String(selectedProductTypeId)) || null;
		$: if (String(selectedProductTypeId || "") !== String(previousSelectedProductTypeId || "")) {
			const hadPreviousProductType = Boolean(previousSelectedProductTypeId);
			previousSelectedProductTypeId = selectedProductTypeId || "";
			if (hadPreviousProductType) selectedProductTypeContext = null;
			if (selectedProductTypeId && activeViewerTab === "product-type" && !selectedProductTypeContext) loadProductTypeContext(selectedProductTypeId);
		}
		$: if (activeViewerTab !== previousActiveViewerTab) {
			previousActiveViewerTab = activeViewerTab;
			if (activeViewerTab === "product-type" && selectedProductTypeId && !selectedProductTypeContext) loadProductTypeContext(selectedProductTypeId);
		}
		$: selectedProductTypeContextMissingSeries = selectedProductTypeContext?.series?.filter((series) => Number(series.page_count || 0) === 0) || [];
		$: selectedProductTypeContextWarning = selectedProductTypeContextMissingSeries.length ? "One or more linked series PDF files are missing or not generated yet, so this PDF context is incomplete." : "";
		$: if (selectedSeriesRecord && activeViewerTab !== "series" && seriesTabSeriesId) {}
		$: if (selectedSeriesGraphRecord && store_get($$store_subs ??= {}, "$theme", theme)) buildSeriesChartOptions();
		else if (!selectedSeriesGraphRecord) seriesChartOption = {};
		head("36khdd", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Viewer — Internal Facing</title>`);
			});
		});
		$$renderer.push(`<div class="page-stack svelte-36khdd"><div class="mb-3"><div class="col-12 col-xxl-8"><p class="small text-uppercase text-body-secondary fw-semibold mb-1">Review &amp; Generate</p> <h1>Viewer</h1> <p class="text-body-secondary mb-0">Filter products, select a record, and review all of its information, images, graph output, PDF output, and series data.</p></div></div> `);
		if (error) $$renderer.push(`<!--[0--><div class="alert alert-danger mb-0">${escape_html(error)}</div>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <ul class="nav nav-tabs viewer-tabs svelte-36khdd"><li class="nav-item"><button${attr_class("nav-link svelte-36khdd", void 0, { "active": activeViewerTab === "product" })} type="button">Product</button></li> <li class="nav-item"><button${attr_class("nav-link svelte-36khdd", void 0, { "active": activeViewerTab === "series" })} type="button">Series</button></li> <li class="nav-item"><button${attr_class("nav-link svelte-36khdd", void 0, { "active": activeViewerTab === "product-type" })} type="button">Product Types</button></li></ul> `);
		if (activeViewerTab === "product") {
			$$renderer.push(`<!--[0--><div class="row g-3 align-items-start"><div class="col-12 col-xxl-4"><div class="vstack gap-3 viewer-sidebar"><div class="card shadow-sm"><div class="card-body"><div class="row g-3 align-items-end"><div class="col-12"><label class="form-label" for="viewer-search">Search</label> <input class="form-control" id="viewer-search"${attr("value", search)} placeholder="Model, series, mounting, discharge"/></div> <div class="col-12"><label class="form-label" for="viewer-product-type">Product type</label> `);
			$$renderer.select({
				class: "form-select",
				id: "viewer-product-type",
				value: productTypeFilter
			}, ($$renderer) => {
				$$renderer.option({ value: "" }, ($$renderer) => {
					$$renderer.push(`All types`);
				});
				$$renderer.push(`<!--[-->`);
				const each_array = ensure_array_like(productTypes);
				for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
					let productType = each_array[$$index];
					$$renderer.option({ value: productType.key }, ($$renderer) => {
						$$renderer.push(`${escape_html(productType.label)}`);
					});
				}
				$$renderer.push(`<!--]-->`);
			});
			$$renderer.push(`</div> <div class="col-12"><label class="form-label" for="viewer-series">Series</label> `);
			$$renderer.select({
				class: "form-select",
				id: "viewer-series",
				value: seriesFilter
			}, ($$renderer) => {
				$$renderer.option({ value: "" }, ($$renderer) => {
					$$renderer.push(`-- Choose option --`);
				});
				$$renderer.push(`<!--[-->`);
				const each_array_1 = ensure_array_like(seriesOptions);
				for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
					let series = each_array_1[$$index_1];
					$$renderer.option({ value: series.id ?? series.name }, ($$renderer) => {
						$$renderer.push(`${escape_html(series.name)}`);
					});
				}
				$$renderer.push(`<!--]-->`);
			});
			$$renderer.push(`</div> <div class="col-12 d-grid"><button class="btn btn-outline-secondary">Clear</button></div></div></div></div> <div class="card shadow-sm"><div class="card-body"><div class="d-flex justify-content-between align-items-center mb-3 gap-2 flex-wrap"><div><h2 class="h5 mb-1">Products</h2> <p class="text-body-secondary mb-0">Choose a product to load its information.</p></div> `);
			$$renderer.push(`<!--[0--><span class="small text-body-secondary">Loading…</span>`);
			$$renderer.push(`<!--]--></div> `);
			{
				$$renderer.push(`<!--[-1--><div class="table-responsive"><table class="table table-sm align-middle viewer-list-table mb-0 svelte-36khdd"><thead><tr><th class="svelte-36khdd">Model</th><th class="svelte-36khdd">Type</th><th class="svelte-36khdd">Series</th></tr></thead><tbody class="svelte-36khdd"><!--[-->`);
				const each_array_2 = ensure_array_like(filteredProducts);
				for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) {
					let product = each_array_2[$$index_2];
					$$renderer.push(`<tr${attr_class("svelte-36khdd", void 0, { "selected-row": Number(product.id) === Number(selectedProductId) })}><td class="svelte-36khdd"><button class="btn btn-link p-0 text-start text-decoration-none fw-semibold viewer-select-button svelte-36khdd" type="button">${escape_html(product.model)}</button></td><td class="svelte-36khdd">${escape_html(product.product_type_label || product.product_type_key)}</td><td class="svelte-36khdd">${escape_html(product.series_name || "—")}</td></tr>`);
				}
				$$renderer.push(`<!--]--></tbody></table></div>`);
			}
			$$renderer.push(`<!--]--></div></div></div></div> <div class="col-12 col-xxl-8"><div class="vstack gap-3">`);
			if (selectedProduct) {
				$$renderer.push("<!--[0-->");
				const currentProduct = selectedProduct;
				$$renderer.push(`<div class="card shadow-sm"><div class="card-body"><div class="d-flex flex-wrap align-items-start gap-2"><div class="me-auto"><h2 class="h4 mb-1">${escape_html(currentProduct.model)}</h2> <div class="text-body-secondary">${escape_html(currentProduct.product_type_label || currentProduct.product_type_key)} `);
				if (currentProduct.series_name) $$renderer.push(`<!--[0-->· ${escape_html(currentProduct.series_name)}`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div></div> <button class="btn btn-outline-secondary btn-sm"${attr("disabled", refreshingProductGraphId === currentProduct.id, true)}>${escape_html(refreshingProductGraphId === currentProduct.id ? "Generating Graph..." : "Generate Graph")}</button> <button class="btn btn-outline-secondary btn-sm"${attr("disabled", false, true)}>${escape_html("Generate PDF")}</button> <a class="btn btn-outline-primary btn-sm"${attr("href", productEditorUrl(currentProduct.id))}>Open in Editor</a> `);
				if (currentProduct.graph_image_url) $$renderer.push(`<!--[0--><a class="btn btn-outline-secondary btn-sm"${attr("href", currentProduct.graph_image_url)} target="_blank" rel="noreferrer">Open Graph</a>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> `);
				if (currentProduct.product_printed_pdf_url || currentProduct.product_pdf_url) $$renderer.push(`<!--[0--><a class="btn btn-outline-secondary btn-sm"${attr("href", currentProduct.product_printed_pdf_url || currentProduct.product_pdf_url)} target="_blank" rel="noreferrer">Open PDF</a>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div> `);
				JobProgressPanel($$renderer, {
					job: refreshingProductPdfJob,
					label: "Product PDF generation"
				});
				$$renderer.push(`<!----> <div class="row g-3 mt-1"><div class="col-12 col-md-3"><div class="viewer-metric svelte-36khdd"><div class="viewer-metric-label svelte-36khdd">Product Type</div> <div>${escape_html(currentProduct.product_type_label || currentProduct.product_type_key || "—")}</div></div></div> <div class="col-12 col-md-3"><div class="viewer-metric svelte-36khdd"><div class="viewer-metric-label svelte-36khdd">Series</div> <div>${escape_html(currentProduct.series_name || "—")}</div></div></div> <div class="col-12 col-md-3"><div class="viewer-metric svelte-36khdd"><div class="viewer-metric-label svelte-36khdd">Printed PDF template</div> <div>${escape_html(productPdfTemplateLabel(currentProduct))}</div></div></div></div></div></div> <div class="row g-3"><!--[-->`);
				const each_array_3 = ensure_array_like(productDescriptionSections);
				for (let $$index_3 = 0, $$length = each_array_3.length; $$index_3 < $$length; $$index_3++) {
					let section = each_array_3[$$index_3];
					$$renderer.push(`<div class="col-12 col-lg-6"><div class="card shadow-sm h-100"><div class="card-body"><h3 class="h6">${escape_html(section.title)}</h3> <div class="viewer-html svelte-36khdd">${html(section.html || "<p class=\"text-body-secondary mb-0\">Not provided.</p>")}</div></div></div></div>`);
				}
				$$renderer.push(`<!--]--></div> <div class="card shadow-sm"><div class="card-body"><h3 class="h5">Grouped Specifications</h3> `);
				if ((currentProduct.parameter_groups?.length ?? 0) > 0) {
					$$renderer.push(`<!--[0--><div class="vstack gap-3 mt-3"><!--[-->`);
					const each_array_4 = ensure_array_like(currentProduct.parameter_groups);
					for (let $$index_5 = 0, $$length = each_array_4.length; $$index_5 < $$length; $$index_5++) {
						let group = each_array_4[$$index_5];
						$$renderer.push(`<div class="border rounded p-3"><div class="fw-semibold mb-2">${escape_html(group.group_name)}</div> <div class="table-responsive"><table class="table table-sm mb-0 spec-group-table svelte-36khdd"><tbody class="svelte-36khdd"><!--[-->`);
						const each_array_5 = ensure_array_like(group.parameters);
						for (let $$index_4 = 0, $$length = each_array_5.length; $$index_4 < $$length; $$index_4++) {
							let parameter = each_array_5[$$index_4];
							$$renderer.push(`<tr class="svelte-36khdd"><th style="width: 40%" class="svelte-36khdd">${escape_html(parameter.parameter_name)}</th><td class="svelte-36khdd">${escape_html(formatParameterValue(parameter))}</td></tr>`);
						}
						$$renderer.push(`<!--]--></tbody></table></div></div>`);
					}
					$$renderer.push(`<!--]--></div>`);
				} else $$renderer.push(`<!--[-1--><p class="text-body-secondary mb-0">No grouped specifications for this product yet.</p>`);
				$$renderer.push(`<!--]--></div></div> `);
				if (productHasFanAcousticTable(currentProduct)) {
					$$renderer.push(`<!--[0--><div class="card shadow-sm"><div class="card-body"><h3 class="h5">Fan Acoustic Table</h3> <p class="text-body-secondary mb-3">Rows track the current RPM graph rows. Octave-band columns appear in the configured order.</p> <div class="table-responsive fan-acoustic-viewer-table-wrap svelte-36khdd"><table class="table table-sm align-middle fan-acoustic-viewer-table mb-0 svelte-36khdd"><colgroup><col style="width: 7.5rem"/><col style="width: 8.5rem"/><col style="width: 7.5rem"/><col style="width: 7.5rem"/><col style="width: 10.5rem"/><!--[-->`);
					const each_array_6 = ensure_array_like(currentProduct.fan_acoustic_table.sound_power_columns);
					for (let $$index_6 = 0, $$length = each_array_6.length; $$index_6 < $$length; $$index_6++) {
						each_array_6[$$index_6];
						$$renderer.push(`<col style="width: 4.75rem"/>`);
					}
					$$renderer.push(`<!--]--></colgroup><thead><tr><th rowspan="2" class="svelte-36khdd">Speed (rpm)</th><th rowspan="2" class="svelte-36khdd">Peak Pressure (Pa)</th><th rowspan="2" class="svelte-36khdd">Peak Power (kW)</th><th rowspan="2" class="svelte-36khdd">${escape_html(currentFanAcousticVariant(currentProduct) === "1ph" ? "Running Voltage" : "Running Frequency")}</th><th rowspan="2" class="svelte-36khdd">Sound Pressure Level dB @ 3 meters</th><th${attr("colspan", currentProduct.fan_acoustic_table.sound_power_columns?.length ?? 0)} class="text-center svelte-36khdd">Sound Power Level SWL dB re 1pw</th></tr><tr><!--[-->`);
					const each_array_7 = ensure_array_like(currentProduct.fan_acoustic_table.sound_power_columns);
					for (let $$index_7 = 0, $$length = each_array_7.length; $$index_7 < $$length; $$index_7++) {
						let column = each_array_7[$$index_7];
						$$renderer.push(`<th class="svelte-36khdd">${escape_html(column)}</th>`);
					}
					$$renderer.push(`<!--]--></tr></thead><tbody>`);
					if ((currentProduct.fan_acoustic_table.rows?.length ?? 0) > 0) {
						$$renderer.push(`<!--[0--><!--[-->`);
						const each_array_8 = ensure_array_like(currentProduct.fan_acoustic_table.rows);
						for (let $$index_9 = 0, $$length = each_array_8.length; $$index_9 < $$length; $$index_9++) {
							let row = each_array_8[$$index_9];
							$$renderer.push(`<tr><td class="svelte-36khdd">${escape_html(formatNumericValue(row.speed_rpm))}</td><td class="svelte-36khdd">${escape_html(formatNumericValue(row.peak_pressure_pa))}</td><td class="svelte-36khdd">${escape_html(formatNumericValue(row.peak_power_kw))}</td><td class="svelte-36khdd">${escape_html(formatNumericValue(currentFanAcousticVariant(currentProduct) === "1ph" ? row.running_voltage_v : row.running_frequency_hz))}</td><td class="svelte-36khdd">${escape_html(formatNumericValue(row.sound_pressure_db_3m))}</td><!--[-->`);
							const each_array_9 = ensure_array_like(currentProduct.fan_acoustic_table.sound_power_columns);
							for (let $$index_8 = 0, $$length = each_array_9.length; $$index_8 < $$length; $$index_8++) {
								let column = each_array_9[$$index_8];
								$$renderer.push(`<td class="svelte-36khdd">${escape_html(formatNumericValue(row.sound_power_levels?.[column]))}</td>`);
							}
							$$renderer.push(`<!--]--></tr>`);
						}
						$$renderer.push(`<!--]-->`);
					} else $$renderer.push(`<!--[-1--><tr><td${attr("colspan", 5 + (currentProduct.fan_acoustic_table.sound_power_columns?.length ?? 0))} class="text-body-secondary svelte-36khdd">No fan acoustic rows yet.</td></tr>`);
					$$renderer.push(`<!--]--></tbody></table></div></div></div>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> <div class="card shadow-sm"><div class="card-body"><h3 class="h5">Product Images</h3> `);
				if ((currentProduct.product_images?.length ?? 0) > 0) {
					$$renderer.push(`<!--[0--><div class="image-grid mt-3 svelte-36khdd"><!--[-->`);
					const each_array_10 = ensure_array_like(currentProduct.product_images);
					for (let $$index_10 = 0, $$length = each_array_10.length; $$index_10 < $$length; $$index_10++) {
						let image = each_array_10[$$index_10];
						$$renderer.push(`<figure class="image-card svelte-36khdd"><img${attr("src", image.url)}${attr("alt", currentProduct.model)} class="svelte-36khdd"/></figure>`);
					}
					$$renderer.push(`<!--]--></div>`);
				} else $$renderer.push(`<!--[-1--><p class="text-body-secondary mb-0">No product images yet.</p>`);
				$$renderer.push(`<!--]--></div></div> <div class="card shadow-sm"><div class="card-body"><h3 class="h5">${escape_html(graphHeading())}</h3> `);
				if (loadingChart) $$renderer.push(`<!--[0--><p class="text-body-secondary mb-0">Loading graph data…</p>`);
				else if (rpmPoints.length === 0 && efficiencyPoints.length === 0) $$renderer.push(`<!--[1--><p class="text-body-secondary mb-0">No graph points for this product yet.</p>`);
				else {
					$$renderer.push(`<!--[-1--><div class="mt-3">`);
					ECharts($$renderer, {
						option: chartOption,
						height: "700px"
					});
					$$renderer.push(`<!----></div>`);
				}
				$$renderer.push(`<!--]--></div></div> <div class="card shadow-sm"><div class="card-body"><h3 class="h5">Product PDF</h3> `);
				if (currentProduct.product_printed_pdf_url || currentProduct.product_pdf_url) $$renderer.push(`<!--[0--><div class="vstack gap-3 mt-3"><div class="ratio ratio-16x9"><iframe${attr("src", productPdfPreviewUrl(currentProduct))}${attr("title", `${currentProduct.model} PDF preview`)} class="svelte-36khdd"></iframe></div></div>`);
				else $$renderer.push(`<!--[-1--><p class="text-body-secondary mb-0">No product PDF generated yet.</p>`);
				$$renderer.push(`<!--]--></div></div> `);
				if (currentProduct?.id) {
					$$renderer.push("<!--[0-->");
					AssociatedDocumentsPanel($$renderer, {
						ownerType: "product",
						ownerId: currentProduct.id,
						editable: false
					});
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]-->`);
			} else $$renderer.push(`<!--[-1--><div class="card shadow-sm"><div class="card-body"><p class="text-body-secondary mb-0">Select a product to review its details, graph, images, and PDF.</p></div></div>`);
			$$renderer.push(`<!--]--></div></div></div>`);
		} else if (activeViewerTab === "product-type") {
			$$renderer.push(`<!--[1--><div class="row g-3 align-items-start"><div class="col-12 col-xxl-4"><div class="card shadow-sm"><div class="card-body"><label class="form-label" for="viewer-product-type-select">Product type</label> `);
			$$renderer.select({
				class: "form-select",
				id: "viewer-product-type-select",
				value: selectedProductTypeId
			}, ($$renderer) => {
				$$renderer.option({ value: "" }, ($$renderer) => {
					$$renderer.push(`-- Choose option --`);
				});
				$$renderer.push(`<!--[-->`);
				const each_array_11 = ensure_array_like(productTypes);
				for (let $$index_11 = 0, $$length = each_array_11.length; $$index_11 < $$length; $$index_11++) {
					let productType = each_array_11[$$index_11];
					$$renderer.option({ value: String(productType.id) }, ($$renderer) => {
						$$renderer.push(`${escape_html(productType.label)}`);
					});
				}
				$$renderer.push(`<!--]-->`);
			});
			$$renderer.push(` <div class="d-grid gap-2 mt-3"><button class="btn btn-outline-secondary" type="button"${attr("disabled", !selectedProductTypeRecord || false, true)}>${escape_html("Generate Product Type PDF")}</button> `);
			if (selectedProductTypeRecord) $$renderer.push(`<!--[0--><div class="small text-body-secondary">Template: ${escape_html(productTypePdfTemplateLabel(selectedProductTypeRecord))}</div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			JobProgressPanel($$renderer, {
				job: refreshingProductTypePdfJob,
				label: "Product type PDF generation"
			});
			$$renderer.push(`<!----> `);
			if (selectedProductTypeRecord?.product_type_pdf_url) $$renderer.push(`<!--[0--><a class="btn btn-outline-primary"${attr("href", selectedProductTypeRecord.product_type_pdf_url)} target="_blank" rel="noreferrer">Open Product Type PDF</a>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (selectedProductTypeRecord) $$renderer.push(`<!--[0--><a class="btn btn-outline-secondary"${attr("href", productTypeEditorUrl(selectedProductTypeRecord.id))}>Open in Editor</a>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div></div></div></div> <div class="col-12 col-xxl-8">`);
			if (selectedProductTypeRecord) {
				$$renderer.push(`<!--[0--><div class="vstack gap-3"><div class="card shadow-sm"><div class="card-body"><div class="d-flex flex-wrap align-items-start gap-2"><div class="me-auto"><h2 class="h4 mb-1">${escape_html(selectedProductTypeRecord.label)}</h2> <div class="text-body-secondary">${escape_html(selectedProductTypeRecord.key)}</div></div></div> <div class="row g-3 mt-1"><div class="col-12 col-md-4"><div class="viewer-metric svelte-36khdd"><div class="viewer-metric-label svelte-36khdd">Series</div> <div>${escape_html(selectedProductTypeRecord.series_names?.length || 0)}</div></div></div> <div class="col-12 col-md-4"><div class="viewer-metric svelte-36khdd"><div class="viewer-metric-label svelte-36khdd">PDF</div> <div>${escape_html(selectedProductTypeRecord.product_type_pdf_url ? "Available" : "Not generated yet")}</div></div></div> <div class="col-12 col-md-4"><div class="viewer-metric svelte-36khdd"><div class="viewer-metric-label svelte-36khdd">Product type PDF template</div> <div>${escape_html(productTypePdfTemplateLabel(selectedProductTypeRecord))}</div></div></div></div> <div class="mt-3">`);
				SeriesNamesBadgeList($$renderer, {
					seriesNames: selectedProductTypeRecord.series_names || [],
					title: `Series names for ${selectedProductTypeRecord.label}`,
					emptyLabel: "This product type has no linked series yet."
				});
				$$renderer.push(`<!----></div></div></div> `);
				if (selectedProductTypeRecord?.id) {
					$$renderer.push("<!--[0-->");
					AssociatedDocumentsPanel($$renderer, {
						ownerType: "product_type",
						ownerId: selectedProductTypeRecord.id,
						editable: false
					});
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> <div class="card shadow-sm"><div class="card-body"><div class="d-flex flex-wrap align-items-start gap-2"><div class="me-auto"><h3 class="h5 mb-1">Generated PDF</h3> <div class="small text-body-secondary">Inline preview of the latest generated PDF.</div></div> `);
				if (selectedProductTypeRecord?.product_type_pdf_url) $$renderer.push(`<!--[0--><a class="btn btn-outline-secondary btn-sm"${attr("href", selectedProductTypeRecord.product_type_pdf_url)} target="_blank" rel="noreferrer">Open PDF</a>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div> `);
				if (selectedProductTypeRecord?.product_type_pdf_url) $$renderer.push(`<!--[0--><div class="ratio ratio-16x9 mt-3"><iframe${attr("src", productTypePdfPreviewUrl(selectedProductTypeRecord))}${attr("title", `${selectedProductTypeRecord.label} PDF preview`)} class="svelte-36khdd"></iframe></div>`);
				else $$renderer.push(`<!--[-1--><p class="text-body-secondary mb-0 mt-3">No generated PDF available yet.</p>`);
				$$renderer.push(`<!--]--></div></div> <div class="card shadow-sm"><div class="card-body"><h3 class="h5 mb-3">PDF context</h3> `);
				if (selectedProductTypeContext) {
					$$renderer.push("<!--[0-->");
					if (selectedProductTypeContextWarning) {
						$$renderer.push(`<!--[0--><div class="alert alert-warning"><div class="fw-semibold">Incomplete PDF context</div> <div>${escape_html(selectedProductTypeContextWarning)}</div> <div class="d-flex flex-wrap gap-2 mt-3"><button class="btn btn-warning btn-sm" type="button">Review missing series</button></div> `);
						if (selectedProductTypeContextMissingSeries.length) $$renderer.push(`<!--[0--><div class="mt-2">Missing series:
                          ${escape_html(selectedProductTypeContextMissingSeries.map((series) => series.name).join(", "))}</div>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></div>`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> <div class="small text-body-secondary mb-3">Intro pages: ${escape_html(selectedProductTypeContext.intro_page_count)} · Total pages: ${escape_html(selectedProductTypeContext.page_count)}</div> <div class="vstack gap-3"><!--[-->`);
					const each_array_12 = ensure_array_like(selectedProductTypeContext.series);
					for (let $$index_12 = 0, $$length = each_array_12.length; $$index_12 < $$length; $$index_12++) {
						let series = each_array_12[$$index_12];
						$$renderer.push(`<div class="border rounded p-3"><div class="d-flex justify-content-between gap-2 flex-wrap"><div class="fw-semibold">${escape_html(series.name)}</div> <div class="small text-body-secondary">Pages ${escape_html(series.page_start)} to ${escape_html(series.page_end)}</div></div> `);
						if (Number(series.page_count || 0) === 0) $$renderer.push(`<!--[0--><div class="small text-warning-emphasis mt-1">Series PDF is missing or not generated yet.</div>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--> <div class="small text-body-secondary mb-2">${escape_html(series.product_count)} products</div> `);
						SeriesNamesBadgeList($$renderer, {
							seriesNames: series.products?.map((product) => product.model) || [],
							title: "Products",
							emptyLabel: "No products in this series yet."
						});
						$$renderer.push(`<!----></div>`);
					}
					$$renderer.push(`<!--]--></div>`);
				} else $$renderer.push(`<!--[-1--><p class="text-body-secondary mb-0">No PDF context available yet.</p>`);
				$$renderer.push(`<!--]--></div></div></div>`);
			} else $$renderer.push(`<!--[-1--><div class="card shadow-sm"><div class="card-body"><p class="text-body-secondary mb-0">Select a product type to inspect its PDF data and generation state.</p></div></div>`);
			$$renderer.push(`<!--]--></div></div>`);
		} else {
			$$renderer.push(`<!--[-1--><div class="vstack gap-3"><div class="card shadow-sm"><div class="card-body"><div class="row g-3 align-items-end"><div class="col-12 col-md-6 col-lg-3"><label class="form-label" for="viewer-series-tab-type">Product type</label> `);
			$$renderer.select({
				class: "form-select",
				id: "viewer-series-tab-type",
				value: seriesTabProductTypeFilter
			}, ($$renderer) => {
				$$renderer.option({ value: "" }, ($$renderer) => {
					$$renderer.push(`-- Choose option --`);
				});
				$$renderer.push(`<!--[-->`);
				const each_array_13 = ensure_array_like(productTypes);
				for (let $$index_13 = 0, $$length = each_array_13.length; $$index_13 < $$length; $$index_13++) {
					let productType = each_array_13[$$index_13];
					$$renderer.option({ value: productType.key }, ($$renderer) => {
						$$renderer.push(`${escape_html(productType.label)}`);
					});
				}
				$$renderer.push(`<!--]-->`);
			});
			$$renderer.push(`</div> <div class="col-12 col-md-6 col-lg-3"><label class="form-label" for="viewer-series-tab-series">Series</label> `);
			$$renderer.select({
				class: "form-select",
				id: "viewer-series-tab-series",
				value: seriesTabSeriesId,
				disabled: !seriesTabProductTypeFilter
			}, ($$renderer) => {
				$$renderer.option({ value: "" }, ($$renderer) => {
					$$renderer.push(`-- Choose option --`);
				});
				$$renderer.push(`<!--[-->`);
				const each_array_14 = ensure_array_like(seriesTabOptions);
				for (let $$index_14 = 0, $$length = each_array_14.length; $$index_14 < $$length; $$index_14++) {
					let series = each_array_14[$$index_14];
					$$renderer.option({ value: series.id }, ($$renderer) => {
						$$renderer.push(`${escape_html(series.name)}`);
					});
				}
				$$renderer.push(`<!--]-->`);
			});
			$$renderer.push(`</div></div></div></div> `);
			if (selectedSeriesRecord) {
				$$renderer.push(`<!--[0--><div class="card shadow-sm"><div class="card-body"><h3 class="h5">Series Data</h3> <div class="text-body-secondary small mb-3">${escape_html(selectedSeriesRecord.name)} · ${escape_html(selectedSeriesRecord.product_count)} products</div> <div class="d-flex flex-wrap align-items-start gap-2 mb-3"><div class="me-auto"></div> <a class="btn btn-outline-primary btn-sm"${attr("href", seriesEditorUrl(selectedSeriesRecord.id))}>Open in Editor</a> <button class="btn btn-outline-secondary btn-sm"${attr("disabled", refreshingSeriesGraphId === selectedSeriesRecord.id, true)}>${escape_html(refreshingSeriesGraphId === selectedSeriesRecord.id ? "Generating Graph..." : "Generate Series Graph")}</button> <button class="btn btn-outline-secondary btn-sm"${attr("disabled", false, true)}>${escape_html("Generate Series PDF")}</button> `);
				if (selectedSeriesRecord.series_printed_pdf_url || selectedSeriesRecord.series_pdf_url) $$renderer.push(`<!--[0--><a class="btn btn-outline-secondary btn-sm"${attr("href", selectedSeriesRecord.series_printed_pdf_url || selectedSeriesRecord.series_pdf_url)} target="_blank" rel="noreferrer">Open PDF</a>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div> `);
				JobProgressPanel($$renderer, {
					job: refreshingSeriesPdfJob,
					label: "Series PDF generation"
				});
				$$renderer.push(`<!----> <div class="row g-3 mb-3"><div class="col-12 col-md-4"><div class="viewer-metric svelte-36khdd"><div class="viewer-metric-label svelte-36khdd">Series PDF template</div> <div>${escape_html(seriesPdfTemplateLabel(selectedSeriesRecord))}</div></div></div> <div class="col-12 col-md-8"><div class="viewer-metric svelte-36khdd"><div class="viewer-metric-label svelte-36khdd">Contents page description</div> <div class="viewer-html svelte-36khdd">${html(selectedSeriesGraphRecord?.contents_description || selectedSeriesRecord.contents_description || "<span class=\"text-body-secondary\">Not provided.</span>")}</div></div></div></div> <div class="card series-graph-card shadow-sm mb-3 svelte-36khdd"><div class="card-body"><div class="d-flex flex-wrap align-items-center gap-2 mb-2"><h4 class="h6 mb-0">Series Graph</h4> <div class="ms-auto">`);
				if (selectedSeriesRecord.series_graph_image_url) $$renderer.push(`<!--[0--><a class="btn btn-outline-secondary btn-sm"${attr("href", selectedSeriesRecord.series_graph_image_url)} target="_blank" rel="noreferrer">Open Series Graph</a>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div></div> `);
				if (loadingSeriesGraph) $$renderer.push(`<!--[0--><p class="text-body-secondary mb-0">Loading live series graph...</p>`);
				else if (Object.keys(seriesChartOption).length > 0) {
					$$renderer.push("<!--[1-->");
					ECharts($$renderer, {
						option: seriesChartOption,
						height: "700px"
					});
				} else $$renderer.push(`<!--[-1--><p class="text-body-secondary mb-0">No series graph data is available yet.</p>`);
				$$renderer.push(`<!--]--></div></div> `);
				if (selectedSeriesPerformanceTableHtml) $$renderer.push(`<!--[0--><div class="card shadow-sm series-performance-card mb-3 svelte-36khdd"><div class="card-body"><div class="d-flex flex-wrap align-items-center gap-2 mb-3"><div><h4 class="h6 mb-1">Performance Table</h4> <div class="small text-body-secondary">Model variants, key specification columns, and performance ranges for this series.</div></div></div> <div class="performance-table-host svelte-36khdd">${html(selectedSeriesPerformanceTableHtml)}</div></div></div>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> <div class="row g-3"><!--[-->`);
				const each_array_15 = ensure_array_like(seriesDescriptionSections);
				for (let $$index_15 = 0, $$length = each_array_15.length; $$index_15 < $$length; $$index_15++) {
					let section = each_array_15[$$index_15];
					$$renderer.push(`<div class="col-12 col-lg-6"><h4 class="h6">${escape_html(section.title)}</h4> <div class="viewer-html svelte-36khdd">${html(section.html || "<p class=\"text-body-secondary mb-0\">Not provided.</p>")}</div></div>`);
				}
				$$renderer.push(`<!--]--></div></div></div> <div class="card shadow-sm"><div class="card-body"><h3 class="h5">Series Images</h3> `);
				if ((selectedSeriesRecord.series_images?.length ?? 0) > 0) {
					$$renderer.push(`<!--[0--><div class="image-grid mt-3 svelte-36khdd"><!--[-->`);
					const each_array_16 = ensure_array_like(selectedSeriesRecord.series_images);
					for (let $$index_16 = 0, $$length = each_array_16.length; $$index_16 < $$length; $$index_16++) {
						let image = each_array_16[$$index_16];
						$$renderer.push(`<figure class="image-card svelte-36khdd"><img${attr("src", image.url)}${attr("alt", selectedSeriesRecord.name)} class="svelte-36khdd"/></figure>`);
					}
					$$renderer.push(`<!--]--></div>`);
				} else $$renderer.push(`<!--[-1--><p class="text-body-secondary mb-0">No series images yet.</p>`);
				$$renderer.push(`<!--]--></div></div> <div class="card shadow-sm"><div class="card-body"><h3 class="h5">Series PDF</h3> `);
				if (selectedSeriesRecord.series_printed_pdf_url || selectedSeriesRecord.series_pdf_url) $$renderer.push(`<!--[0--><div class="vstack gap-3 mt-3"><div class="ratio ratio-16x9"><iframe${attr("src", seriesPdfPreviewUrl(selectedSeriesRecord))}${attr("title", `${selectedSeriesRecord.name} PDF preview`)} class="svelte-36khdd"></iframe></div></div>`);
				else $$renderer.push(`<!--[-1--><p class="text-body-secondary mb-0">No series PDF generated yet.</p>`);
				$$renderer.push(`<!--]--></div></div> `);
				if (selectedSeriesRecord?.id) {
					$$renderer.push("<!--[0-->");
					AssociatedDocumentsPanel($$renderer, {
						ownerType: "series",
						ownerId: selectedSeriesRecord.id,
						editable: false
					});
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]-->`);
			} else $$renderer.push(`<!--[-1--><div class="card shadow-sm"><div class="card-body"><h3 class="h5">Series Data</h3> <p class="text-body-secondary mb-0">Select a series to review its details and PDF.</p></div></div>`);
			$$renderer.push(`<!--]--></div>`);
		}
		$$renderer.push(`<!--]--></div>`);
		if ($$store_subs) unsubscribe_stores($$store_subs);
		bind_props($$props, { data });
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map