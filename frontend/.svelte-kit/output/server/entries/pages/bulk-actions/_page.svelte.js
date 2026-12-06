import { _ as escape_html, a as ensure_array_like, d as unsubscribe_stores, h as attr, l as store_get, o as head, t as attr_class } from "../../../chunks/server2.js";
import "../../../chunks/utils.js";
import { h as getProducts, m as getProductTypes, w as getSeries } from "../../../chunks/api.js";
import { t as JobProgressPanel } from "../../../chunks/JobProgressPanel.js";
import { t as auth } from "../../../chunks/auth.js";
import { t as afterNavigate } from "../../../chunks/navigation.js";
import { n as onDestroy } from "../../../chunks/index-server.js";
import { i as PERMISSIBLE_USE_MODE_OPTIONS } from "../../../chunks/config.js";
// src/routes/bulk-actions/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var $$store_subs;
		let bulkBothModeDisabled, bulkActionSeries, targetOptions;
		const DEFAULT_PRODUCT_TYPE_KEY = "fan";
		const NEW_SERIES_SELECTION = "new";
		let workbookFiles = [];
		let workbookJob = null;
		let downsampleImportedCurves = false;
		let autoScaleOverlays = false;
		let downsamplePointCount = 5;
		let permissibleUseMode = "both";
		let productTypes = [];
		let selectedProductTypeKey = DEFAULT_PRODUCT_TYPE_KEY;
		let selectedWorkbookSeriesId = "";
		let selectedWorkbookSeriesName = "";
		let imageFiles = [];
		let imageError = "";
		let imageTargetKind = "product";
		let imageTargetId = "";
		let imageTargetDestinationText = "Select a target to see the destination folder.";
		let imageSeriesFilterSelections = {};
		let selectedImageSeriesFilterId = "";
		let products = [];
		let series = [];
		let filteredProducts = [];
		let filteredSeries = [];
		let templates = [];
		let bulkAction = "pdf_template";
		let bulkActionProductTypeKey = DEFAULT_PRODUCT_TYPE_KEY;
		let bulkActionSeriesId = "";
		let bulkActionTemplateId = "";
		let bulkActionTemplateEntity = "products";
		function formatBytes(value) {
			if (value == null) return "";
			const units = [
				"B",
				"KB",
				"MB",
				"GB"
			];
			let size = Number(value);
			let unit = units[0];
			for (const nextUnit of units) {
				unit = nextUnit;
				if (size < 1024 || nextUnit === units[units.length - 1]) break;
				size /= 1024;
			}
			return `${size.toFixed(size >= 10 || unit === "B" ? 0 : 1)} ${unit}`;
		}
		function summarizeKind(file) {
			const name = (file?.name || "").toLowerCase();
			if (name.endsWith(".xlsx") || name.endsWith(".xlsm")) return "Workbook";
			if (name.endsWith(".csv")) return "CSV";
			if (/\.(png|jpe?g|gif|webp|bmp|tif|tiff)$/i.test(name)) return "Image";
			return "File";
		}
		function describeSeries(item) {
			if (!item) return "Series";
			return item.name || `Series ${item.id}`;
		}
		function resetImageMessages() {
			imageError = "";
		}
		function resolveSelectedWorkbookSeriesId() {
			if (selectedWorkbookSeriesId === NEW_SERIES_SELECTION) return NEW_SERIES_SELECTION;
			if (!selectedWorkbookSeriesId) return "";
			if (!series.length) return selectedWorkbookSeriesId;
			return filteredSeries.some((item) => String(item.id) === String(selectedWorkbookSeriesId)) ? String(selectedWorkbookSeriesId) : "";
		}
		function syncSelectedWorkbookSeries() {
			const nextSeriesId = resolveSelectedWorkbookSeriesId();
			if (nextSeriesId !== selectedWorkbookSeriesId) selectedWorkbookSeriesId = nextSeriesId;
		}
		function resolveSelectedProductTypeKey() {
			if (productTypes.some((item) => item.key === selectedProductTypeKey)) return selectedProductTypeKey;
			if (productTypes.some((item) => item.key === DEFAULT_PRODUCT_TYPE_KEY)) return DEFAULT_PRODUCT_TYPE_KEY;
			return productTypes[0]?.key || DEFAULT_PRODUCT_TYPE_KEY;
		}
		function syncSelectedProductType() {
			const nextKey = resolveSelectedProductTypeKey();
			if (nextKey !== selectedProductTypeKey) selectedProductTypeKey = nextKey;
		}
		async function refreshProductTypes() {
			try {
				const list = await getProductTypes();
				productTypes = Array.isArray(list) ? list : [];
			} catch {
				productTypes = [];
			} finally {
				syncSelectedProductType();
				ensureImageTargetSelection();
				syncImageSeriesFilterSelection();
			}
		}
		function syncBulkActionTemplateSelection() {
			const prefix = "product-";
			const available = templates.filter((item) => item.id?.startsWith(prefix));
			if (!available.some((item) => item.id === bulkActionTemplateId)) bulkActionTemplateId = available[0]?.id || "";
		}
		function ensureImageTargetSelection() {
			if (!targetOptions.length) {
				imageTargetId = "";
				return;
			}
			if (!targetOptions.some((option) => option.value === imageTargetId)) imageTargetId = targetOptions[0].value;
		}
		function resolveImageSeriesFilterId(productTypeKey = selectedProductTypeKey) {
			const availableSeries = series.filter((item) => (item.product_type_key || DEFAULT_PRODUCT_TYPE_KEY) === productTypeKey);
			const storedId = imageSeriesFilterSelections[productTypeKey] || "";
			if (storedId && availableSeries.some((item) => String(item.id) === storedId)) return storedId;
			return availableSeries.length ? String(availableSeries[0].id) : "";
		}
		function syncImageSeriesFilterSelection() {
			const nextId = resolveImageSeriesFilterId();
			imageSeriesFilterSelections = {
				...imageSeriesFilterSelections,
				[selectedProductTypeKey]: nextId
			};
			selectedImageSeriesFilterId = nextId;
		}
		async function refreshTargetLists() {
			resetImageMessages();
			try {
				const [productList, seriesList] = await Promise.all([getProducts(), getSeries()]);
				products = Array.isArray(productList) ? productList : [];
				series = Array.isArray(seriesList) ? seriesList : [];
			} finally {}
			ensureImageTargetSelection();
			syncImageSeriesFilterSelection();
			syncSelectedWorkbookSeries();
		}
		onDestroy(() => {});
		afterNavigate(() => {
			if (store_get($$store_subs ??= {}, "$auth", auth).ready && store_get($$store_subs ??= {}, "$auth", auth).authenticated) {
				refreshProductTypes();
				refreshTargetLists();
			}
		});
		$: bulkBothModeDisabled = Boolean(void 0);
		$: filteredSeries = series.filter((item) => (item.product_type_key || DEFAULT_PRODUCT_TYPE_KEY) === selectedProductTypeKey);
		$: bulkActionSeries = series.filter((item) => (item.product_type_key || DEFAULT_PRODUCT_TYPE_KEY) === bulkActionProductTypeKey);
		$: syncBulkActionTemplateSelection();
		$: {
			const nextSeriesFilterId = resolveImageSeriesFilterId();
			if (imageSeriesFilterSelections[selectedProductTypeKey] !== nextSeriesFilterId) imageSeriesFilterSelections = {
				...imageSeriesFilterSelections,
				[selectedProductTypeKey]: nextSeriesFilterId
			};
			selectedImageSeriesFilterId = nextSeriesFilterId;
		}
		$: filteredProducts = products.filter((item) => {
			const matchesType = (item.product_type_key || DEFAULT_PRODUCT_TYPE_KEY) === selectedProductTypeKey;
			const matchesSeries = !selectedImageSeriesFilterId || String(item.series_id || "") === selectedImageSeriesFilterId;
			return matchesType && matchesSeries;
		});
		$: targetOptions = filteredProducts.map((item) => ({
			value: String(item.id),
			label: `Product: ${item.model}${item.series_name ? ` · ${item.series_name}` : ""} (${item.product_images?.length || 0} images)`
		}));
		$: ensureImageTargetSelection();
		$: imageTargetDestinationText = imageTargetId ? `Destination: data/product_images/product_${imageTargetId}` : "Select a target to see the destination folder.";
		$: syncSelectedProductType();
		$: syncSelectedWorkbookSeries();
		head("j70d9j", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Bulk Actions | Internal Facing</title>`);
			});
		});
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="bulk-shell svelte-j70d9j"><section class="hero-panel card shadow-sm mb-4 svelte-j70d9j"><div class="card-body p-4 p-lg-5"><p class="eyebrow mb-2 svelte-j70d9j">Maintenance</p> <h1 class="display-title mb-2 svelte-j70d9j">Bulk Actions</h1> <p class="lead text-body-secondary mb-0">Import graph data and images, or apply product settings across an entire series or product type.</p></div></section> <div class="card shadow-sm mb-4 svelte-j70d9j"><div class="card-body p-3 p-lg-3"><h2 class="h5 mb-2">Import Contract</h2> <ul class="text-body-secondary mb-0 ps-3"><li>The workbook flow only handles graph data files and keeps the sheet-to-product mapping inline on the page.</li> <li>You can assign a default series before analysing, then change any sheet's series in the dry-run panel.</li> <li>The image flow targets exactly one product or one series at a time.</li> <li>Image uploads overwrite any existing file with the same name in that target folder.</li> <li>Files are stored in dedicated \`product_&lt;id>\` and \`series_&lt;id>\` subfolders.</li></ul></div></div> <div class="card shadow-sm mb-4 svelte-j70d9j"><div class="card-body p-4"><p class="section-label mb-2 svelte-j70d9j">Mass settings</p> <h2 class="h4 mb-2">Apply a bulk action</h2> <p class="text-body-secondary">Choose a product type, optionally narrow it to one series, then apply the selected setting to every product in that scope.</p> <div class="row g-3"><div class="col-12 col-lg-4"><label class="form-label" for="bulk-action-type">Action</label> `);
		$$renderer.select({
			id: "bulk-action-type",
			class: "form-select",
			value: bulkAction
		}, ($$renderer) => {
			$$renderer.option({ value: "pdf_template" }, ($$renderer) => {
				$$renderer.push(`Set PDF template`);
			});
			$$renderer.option({ value: "permissible_use_mode" }, ($$renderer) => {
				$$renderer.push(`Set permissible-use shading mode`);
			});
			$$renderer.option({ value: "scale_efficiency_lines" }, ($$renderer) => {
				$$renderer.push(`Scale efficiency lines`);
			});
		});
		$$renderer.push(`</div> <div class="col-12 col-lg-4"><label class="form-label" for="bulk-action-product-type">Product type</label> `);
		$$renderer.select({
			id: "bulk-action-product-type",
			class: "form-select",
			value: bulkActionProductTypeKey
		}, ($$renderer) => {
			$$renderer.push(`<!--[-->`);
			const each_array = ensure_array_like(productTypes);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let item = each_array[$$index];
				$$renderer.option({ value: item.key }, ($$renderer) => {
					$$renderer.push(`${escape_html(item.label || item.key)}`);
				});
			}
			$$renderer.push(`<!--]-->`);
		});
		$$renderer.push(`</div> <div class="col-12 col-lg-4"><label class="form-label" for="bulk-action-series">Series</label> `);
		$$renderer.select({
			id: "bulk-action-series",
			class: "form-select",
			value: bulkActionSeriesId,
			disabled: false
		}, ($$renderer) => {
			$$renderer.option({ value: "" }, ($$renderer) => {
				$$renderer.push(`All series in this product type`);
			});
			$$renderer.push(`<!--[-->`);
			const each_array_1 = ensure_array_like(bulkActionSeries);
			for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
				let item = each_array_1[$$index_1];
				$$renderer.option({ value: String(item.id) }, ($$renderer) => {
					$$renderer.push(`${escape_html(item.name)}`);
				});
			}
			$$renderer.push(`<!--]-->`);
		});
		$$renderer.push(`</div> `);
		$$renderer.push(`<!--[0--><div class="col-12 col-lg-4"><label class="form-label" for="bulk-action-template-entity">Apply template to</label> `);
		$$renderer.select({
			id: "bulk-action-template-entity",
			class: "form-select",
			value: bulkActionTemplateEntity
		}, ($$renderer) => {
			$$renderer.option({ value: "products" }, ($$renderer) => {
				$$renderer.push(`Products in the selected scope`);
			});
			$$renderer.option({ value: "series" }, ($$renderer) => {
				$$renderer.push(`All series in the product type`);
			});
		});
		$$renderer.push(`</div> <div class="col-12 col-lg-5"><label class="form-label" for="bulk-action-template">${escape_html("Product PDF template")}</label> `);
		$$renderer.select({
			id: "bulk-action-template",
			class: "form-select",
			value: bulkActionTemplateId
		}, ($$renderer) => {
			$$renderer.push(`<!--[-->`);
			const each_array_2 = ensure_array_like(templates.filter((item) => item.id?.startsWith(`product-`)));
			for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) {
				let item = each_array_2[$$index_2];
				$$renderer.option({ value: item.id }, ($$renderer) => {
					$$renderer.push(`${escape_html(item.label || item.id)}`);
				});
			}
			$$renderer.push(`<!--]-->`);
		});
		$$renderer.push(`</div>`);
		$$renderer.push(`<!--]--></div> <div class="d-flex align-items-center gap-3 mt-4"><button class="btn btn-primary" type="button"${attr("disabled", !bulkActionTemplateId, true)}>${escape_html("Apply to scope")}</button> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div></div></div> <div class="row g-4"><div class="col-12 col-xl-7"><div class="card shadow-sm mb-4 svelte-j70d9j"><div class="card-body p-2 p-lg-2"><div${attr_class(`dropzone rounded-4 p-4 p-lg-5 `, "svelte-j70d9j")} role="button" tabindex="0" aria-label="Workbook import file drop zone"><div class="dropzone-inner text-center"><p class="section-label mb-2 svelte-j70d9j">Graph Data Import</p> <h2 class="h4 mb-2">Drop workbook or CSV files here</h2> <p class="text-body-secondary mb-4">Upload \`.xlsx\`, \`.xlsm\`, or \`.csv\` files. Click Analyse to build an inline sheet-to-product mapping panel before you import.</p> <div class="d-flex justify-content-center flex-wrap gap-2"><label class="btn btn-primary" for="bulk-workbook-files">Choose Files</label> <button class="btn btn-outline-secondary" type="button"${attr("disabled", workbookFiles.length === 0, true)}>Clear Selection</button></div> <input id="bulk-workbook-files" class="visually-hidden" type="file" multiple="" accept=".xlsx,.xlsm,.csv"/> <div class="row g-3 mt-3 text-start"><div class="col-12 col-lg-6"><div class="form-check form-switch"><input class="form-check-input" id="bulk-downsample" type="checkbox"${attr("checked", downsampleImportedCurves, true)}/> <label class="form-check-label" for="bulk-downsample">Downsample imported curves</label></div> <div class="form-check form-switch"><input class="form-check-input" id="bulk-auto-scale" type="checkbox"${attr("checked", autoScaleOverlays, true)}/> <label class="form-check-label" for="bulk-auto-scale">Align efficiency and permissible-use lines to highest RPM curve</label></div></div> <div class="col-12 col-lg-6"><label class="form-label form-label-sm" for="bulk-permissible-use-mode">Permissible-use shading mode</label> `);
		$$renderer.select({
			id: "bulk-permissible-use-mode",
			class: "form-select",
			value: permissibleUseMode
		}, ($$renderer) => {
			$$renderer.push(`<!--[-->`);
			const each_array_4 = ensure_array_like(PERMISSIBLE_USE_MODE_OPTIONS);
			for (let $$index_4 = 0, $$length = each_array_4.length; $$index_4 < $$length; $$index_4++) {
				let option = each_array_4[$$index_4];
				$$renderer.option({
					value: option.value,
					disabled: option.value === "both" && bulkBothModeDisabled
				}, ($$renderer) => {
					$$renderer.push(`${escape_html(option.label)}`);
				});
			}
			$$renderer.push(`<!--]-->`);
		});
		$$renderer.push(` <div class="form-text">Mode 4 is the default. Mode 1 uses supplied dedicated permissible-use data and can generate missing values from the selected efficiency line.</div> `);
		if (bulkBothModeDisabled) $$renderer.push(`<!--[0--><div class="form-text text-warning">Both efficiency lines are required for mode 4; at least one included sheet is missing an upper or lower efficiency line.</div>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div> <div class="row g-3 mt-2 text-start"><div class="col-12 col-lg-4"><label class="form-label form-label-sm" for="bulk-downsample-count">Points per curve</label> <input id="bulk-downsample-count" class="form-control" type="number" min="2" step="1"${attr("value", downsamplePointCount)}${attr("disabled", true, true)}/></div> <div class="col-12 col-lg-8"><label class="form-label form-label-sm" for="bulk-series-default">Default series for new products</label> `);
		$$renderer.select({
			id: "bulk-series-default",
			class: "form-select",
			value: selectedWorkbookSeriesId
		}, ($$renderer) => {
			$$renderer.option({ value: "" }, ($$renderer) => {
				$$renderer.push(`No default series`);
			});
			$$renderer.option({ value: NEW_SERIES_SELECTION }, ($$renderer) => {
				$$renderer.push(`Create a new series`);
			});
			$$renderer.push(`<!--[-->`);
			const each_array_5 = ensure_array_like(filteredSeries);
			for (let $$index_5 = 0, $$length = each_array_5.length; $$index_5 < $$length; $$index_5++) {
				let item = each_array_5[$$index_5];
				$$renderer.option({ value: String(item.id) }, ($$renderer) => {
					$$renderer.push(`${escape_html(describeSeries(item))}`);
				});
			}
			$$renderer.push(`<!--]-->`);
		});
		$$renderer.push(` `);
		if (selectedWorkbookSeriesId === NEW_SERIES_SELECTION) $$renderer.push(`<!--[0--><input class="form-control mt-2" type="text"${attr("value", selectedWorkbookSeriesName)} placeholder="New series name" aria-label="New default series name"/>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="form-text">Sheets can inherit this series or override it individually in the dry run.</div></div></div></div></div> <div class="d-flex flex-wrap gap-2 mt-3"><button class="btn btn-outline-secondary" type="button"${attr("disabled", workbookFiles.length === 0, true)}>${escape_html("Analyse Workbook")}</button> <button class="btn btn-primary" type="button"${attr("disabled", workbookFiles.length === 0, true)}>${escape_html("Run Import")}</button></div> `);
		JobProgressPanel($$renderer, {
			job: workbookJob,
			label: "Workbook processing"
		});
		$$renderer.push(`<!----> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div></div> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (workbookFiles.length) {
			$$renderer.push(`<!--[0--><div class="card shadow-sm mt-3 svelte-j70d9j"><div class="card-body p-3"><div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2"><h3 class="h6 mb-0">Selected Files</h3> <span class="text-body-secondary small">${escape_html(workbookFiles.length)} files queued</span></div> <div class="list-group"><!--[-->`);
			const each_array_12 = ensure_array_like(workbookFiles);
			for (let index = 0, $$length = each_array_12.length; index < $$length; index++) {
				let file = each_array_12[index];
				$$renderer.push(`<div class="list-group-item d-flex justify-content-between align-items-center gap-3"><div class="min-w-0"><div class="d-flex flex-wrap gap-2 align-items-center"><strong class="text-truncate">${escape_html(file.webkitRelativePath || file.name)}</strong> <span class="badge text-bg-secondary">${escape_html(summarizeKind(file))}</span></div> <div class="small text-body-secondary">${escape_html(formatBytes(file.size))}</div></div> <button class="btn btn-outline-danger btn-sm" type="button">Remove</button></div>`);
			}
			$$renderer.push(`<!--]--></div></div></div>`);
		} else $$renderer.push(`<!--[-1--><p class="text-body-secondary mt-4 mb-0">No workbook files selected yet.</p>`);
		$$renderer.push(`<!--]--></div> <div class="col-12 col-xl-5"><div class="card shadow-sm mb-4 svelte-j70d9j"><div class="card-body p-4"><p class="section-label mb-2 svelte-j70d9j">Image Import</p> <h2 class="h5 mb-2">Bulk upload product or series images</h2> <p class="text-body-secondary mb-3">Drop images here, choose a single product or series target, and the files will overwrite any existing image with the same file name.</p> <div class="row g-2 align-items-end"><div class="col-12 col-md-4"><label class="form-label form-label-sm" for="image-product-type">Product type</label> `);
		$$renderer.select({
			id: "image-product-type",
			class: "form-select",
			value: selectedProductTypeKey
		}, ($$renderer) => {
			if (!productTypes.length) {
				$$renderer.push("<!--[0-->");
				$$renderer.option({ value: DEFAULT_PRODUCT_TYPE_KEY }, ($$renderer) => {
					$$renderer.push(`Fan`);
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--><!--[-->`);
			const each_array_13 = ensure_array_like(productTypes);
			for (let $$index_13 = 0, $$length = each_array_13.length; $$index_13 < $$length; $$index_13++) {
				let productType = each_array_13[$$index_13];
				$$renderer.option({ value: productType.key }, ($$renderer) => {
					$$renderer.push(`${escape_html(productType.label)}`);
				});
			}
			$$renderer.push(`<!--]-->`);
		});
		$$renderer.push(`</div> <div class="col-12 col-md-4"><label class="form-label form-label-sm" for="image-target-kind">Target type</label> `);
		$$renderer.select({
			id: "image-target-kind",
			class: "form-select",
			value: imageTargetKind
		}, ($$renderer) => {
			$$renderer.option({ value: "product" }, ($$renderer) => {
				$$renderer.push(`Product`);
			});
			$$renderer.option({ value: "series" }, ($$renderer) => {
				$$renderer.push(`Series`);
			});
		});
		$$renderer.push(`</div> `);
		$$renderer.push(`<!--[0--><div class="col-12 col-md-4"><label class="form-label form-label-sm" for="image-series-filter">Series filter</label> `);
		$$renderer.select({
			id: "image-series-filter",
			class: "form-select",
			value: selectedImageSeriesFilterId
		}, ($$renderer) => {
			if (!filteredSeries.length) {
				$$renderer.push("<!--[0-->");
				$$renderer.option({ value: "" }, ($$renderer) => {
					$$renderer.push(`No series loaded`);
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--><!--[-->`);
			const each_array_14 = ensure_array_like(filteredSeries);
			for (let $$index_14 = 0, $$length = each_array_14.length; $$index_14 < $$length; $$index_14++) {
				let seriesItem = each_array_14[$$index_14];
				$$renderer.option({ value: String(seriesItem.id) }, ($$renderer) => {
					$$renderer.push(`${escape_html(seriesItem.name)} (${escape_html(seriesItem.product_count || 0)} products)`);
				});
			}
			$$renderer.push(`<!--]-->`);
		});
		$$renderer.push(`</div>`);
		$$renderer.push(`<!--]--> <div class="col-12"><label class="form-label form-label-sm mb-1" for="image-target-id">Target</label> `);
		$$renderer.select({
			id: "image-target-id",
			class: "form-select",
			value: imageTargetId
		}, ($$renderer) => {
			if (!targetOptions.length) {
				$$renderer.push("<!--[0-->");
				$$renderer.option({ value: "" }, ($$renderer) => {
					$$renderer.push(`No targets loaded`);
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--><!--[-->`);
			const each_array_15 = ensure_array_like(targetOptions);
			for (let $$index_15 = 0, $$length = each_array_15.length; $$index_15 < $$length; $$index_15++) {
				let option = each_array_15[$$index_15];
				$$renderer.option({ value: option.value }, ($$renderer) => {
					$$renderer.push(`${escape_html(option.label)}`);
				});
			}
			$$renderer.push(`<!--]-->`);
		});
		$$renderer.push(` <div class="form-text" aria-live="polite">${escape_html(imageTargetDestinationText)}</div></div></div> <div${attr_class(`dropzone dropzone-image rounded-4 p-4 mt-4 `, "svelte-j70d9j")} role="button" tabindex="0" aria-label="Image bulk upload drop zone"><div class="dropzone-inner text-center"><h3 class="h6 mb-2">Drop image files here</h3> <p class="text-body-secondary mb-0">PNG, JPG, GIF, WebP, BMP, and TIFF files are supported.</p> <div class="d-flex justify-content-center flex-wrap gap-2 mt-3"><label class="btn btn-outline-primary" for="bulk-image-files">Choose Images</label> <button class="btn btn-outline-secondary" type="button"${attr("disabled", imageFiles.length === 0, true)}>Clear Selection</button></div> <input id="bulk-image-files" class="visually-hidden" type="file" multiple="" accept="image/*"/></div></div> `);
		if (imageFiles.length) {
			$$renderer.push(`<!--[0--><div class="mt-4"><div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2"><h3 class="h6 mb-0">Selected Images</h3> <span class="text-body-secondary small">${escape_html(imageFiles.length)} files queued</span></div> <div class="list-group"><!--[-->`);
			const each_array_16 = ensure_array_like(imageFiles);
			for (let index = 0, $$length = each_array_16.length; index < $$length; index++) {
				let file = each_array_16[index];
				$$renderer.push(`<div class="list-group-item d-flex justify-content-between align-items-center gap-3"><div class="min-w-0"><div class="d-flex flex-wrap gap-2 align-items-center"><strong class="text-truncate">${escape_html(file.name)}</strong> <span class="badge text-bg-secondary">${escape_html(summarizeKind(file))}</span></div> <div class="small text-body-secondary">${escape_html(formatBytes(file.size))}</div></div> <button class="btn btn-outline-danger btn-sm" type="button">Remove</button></div>`);
			}
			$$renderer.push(`<!--]--></div></div>`);
		} else $$renderer.push(`<!--[-1--><p class="text-body-secondary mt-4 mb-0">No image files selected yet.</p>`);
		$$renderer.push(`<!--]--> <div class="d-flex flex-wrap gap-2 mt-4"><button class="btn btn-primary" type="button"${attr("disabled", imageFiles.length === 0 || !imageTargetId || !targetOptions.length, true)}>${escape_html("Upload Images")}</button></div> `);
		if (imageError) $$renderer.push(`<!--[0--><div class="alert alert-danger mt-3 mb-0">${escape_html(imageError)}</div>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div></div></div></div></div>`);
		if ($$store_subs) unsubscribe_stores($$store_subs);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map