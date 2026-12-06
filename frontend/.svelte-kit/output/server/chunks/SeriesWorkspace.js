import { _ as escape_html, a as ensure_array_like, h as attr, o as head, r as bind_props, t as attr_class } from "./server2.js";
import { i as fallback } from "./utils.js";
import "./index-server.js";
import { r as goto } from "./navigation.js";
import { B as uploadSeriesImages, P as reorderSeriesImages, T as getSeriesById, r as deleteSeriesImage } from "./api.js";
import { n as getDescriptionFieldCount, t as createDescriptionSectionDrafts } from "./descriptionSections.js";
import { t as AssociatedDocumentsPanel } from "./AssociatedDocumentsPanel.js";
import { t as RichTextEditor } from "./RichTextEditor.js";
// src/lib/editor/SeriesMediaPanel.svelte
function SeriesMediaPanel($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let seriesForm = $$props["seriesForm"];
		let seriesImages = fallback($$props["seriesImages"], () => [], true);
		let pendingImageFiles = fallback($$props["pendingImageFiles"], () => [], true);
		let uploadImages = fallback($$props["uploadImages"], () => {});
		let moveSeriesImage = fallback($$props["moveSeriesImage"], () => {});
		let removeSeriesImage = fallback($$props["removeSeriesImage"], () => {});
		$$renderer.push(`<div class="vstack gap-3">`);
		if (seriesForm?.id) {
			$$renderer.push("<!--[0-->");
			AssociatedDocumentsPanel($$renderer, {
				ownerType: "series",
				ownerId: seriesForm.id
			});
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="card shadow-sm h-100"><div class="card-body"><h3 class="h6">Series images</h3> <p class="text-body-secondary">Upload multiple images, reorder them, and the first two become the primary and secondary series images.</p> <div class="mb-3"><label class="form-label" for="edit-series-images">Select image files</label> <input class="form-control" id="edit-series-images" type="file" accept="image/*" multiple=""/></div> <div class="d-flex flex-wrap gap-2"><button class="btn btn-primary"${attr("disabled", pendingImageFiles.length === 0, true)}>Upload Selected Images</button></div> `);
		if (seriesImages.length > 0) {
			$$renderer.push(`<!--[0--><div class="row g-3 mt-1"><!--[-->`);
			const each_array = ensure_array_like(seriesImages);
			for (let index = 0, $$length = each_array.length; index < $$length; index++) {
				let image = each_array[index];
				$$renderer.push(`<div class="col-12 col-sm-6"><div class="card shadow-sm h-100"><div class="card-body"><img class="img-fluid rounded border mb-2" style="width: 100%; height: 150px; object-fit: cover;"${attr("src", image.url)}${attr("alt", `${seriesForm.name} series image ${index + 1}`)}/> <p class="text-body-secondary">${escape_html(index === 0 ? "Primary image" : index === 1 ? "Secondary image" : `Image ${index + 1}`)}</p> <div class="d-flex flex-wrap gap-2"><button class="btn btn-outline-secondary btn-sm"${attr("disabled", index === 0, true)}>Move Up</button> <button class="btn btn-outline-secondary btn-sm"${attr("disabled", index === seriesImages.length - 1, true)}>Move Down</button> <button class="btn btn-danger btn-sm">Delete</button></div></div></div></div>`);
			}
			$$renderer.push(`<!--]--></div>`);
		} else $$renderer.push(`<!--[-1--><p class="text-body-secondary mt-3 mb-0">No series images uploaded yet.</p>`);
		$$renderer.push(`<!--]--></div></div></div>`);
		bind_props($$props, {
			seriesForm,
			seriesImages,
			pendingImageFiles,
			uploadImages,
			moveSeriesImage,
			removeSeriesImage
		});
	});
}
// src/lib/editor/SeriesWorkspace.svelte
function SeriesWorkspace($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let filteredSeriesRecords;
		let initialMode = fallback($$props["initialMode"], "create");
		let initialSeriesId = fallback($$props["initialSeriesId"], "");
		let productTypes = [];
		let seriesRecords = [];
		let templateRegistry = {
			product_templates: [],
			series_templates: []
		};
		let selectedSeriesId = "";
		let seriesProductTypeFilter = "";
		let saving = false;
		let error = "";
		let success = "";
		let mode = initialMode;
		let seriesImages = [];
		let pendingImageFiles = [];
		let appliedInitialSeriesId = null;
		let appliedSeriesEditorUrlId = "";
		let hydratedSeriesId = "";
		let seriesHydrating = false;
		let seriesHydrationError = "";
		let contentsEditorKey = 0;
		let seriesDescriptionSections = createDescriptionSectionDrafts();
		getDescriptionFieldCount();
		function resetDraft(series = null) {
			return {
				id: series?.id ?? null,
				share_primary_image: series?.share_primary_image ?? false,
				name: series?.name ?? "",
				product_type_key: series?.product_type_key ?? "",
				contents_description: series?.contents_description ?? "",
				printed_template_id: series?.printed_template_id || series?.template_id || "",
				online_template_id: series?.online_template_id || series?.template_id || ""
			};
		}
		let seriesDraft = resetDraft();
		function hydrateSelectedSeries(seriesId = selectedSeriesId) {
			const normalizedSeriesId = seriesId == null || seriesId === "" ? "" : String(seriesId);
			if (!normalizedSeriesId) {
				hydratedSeriesId = "";
				if (seriesDraft.id) {
					seriesDraft = resetDraft();
					seriesImages = [];
				}
				return;
			}
			const selected = seriesRecords.find((item) => String(item.id) === normalizedSeriesId);
			if (!selected) return;
			if (hydratedSeriesId === normalizedSeriesId && String(seriesDraft.id || "") === normalizedSeriesId) return;
			hydratedSeriesId = normalizedSeriesId;
			contentsEditorKey += 1;
			seriesHydrationError = "";
			resetSeriesDescriptionSections(selected);
			seriesDraft = resetDraft(selected);
			seriesImages = selected.series_images || [];
			if (!seriesProductTypeFilter) seriesProductTypeFilter = selected.product_type_key || "";
			seriesHydrating = true;
			getSeriesById(normalizedSeriesId).then((detail) => {
				if (String(selectedSeriesId) !== normalizedSeriesId) return;
				resetSeriesDescriptionSections(detail);
				seriesDraft = resetDraft(detail);
				contentsEditorKey += 1;
				seriesImages = detail.series_images || [];
			}).catch((detailError) => {
				if (String(selectedSeriesId) !== normalizedSeriesId) return;
				seriesHydrationError = detailError?.message || "Unable to load the complete series record.";
			}).finally(() => {
				if (String(selectedSeriesId) === normalizedSeriesId) seriesHydrating = false;
			});
		}
		function syncSeriesEditorUrl(seriesId) {
			if (typeof window === "undefined") return;
			const nextSeriesId = seriesId == null || seriesId === "" ? "" : String(seriesId);
			const nextUrl = nextSeriesId ? `/editor/series/edit/${encodeURIComponent(nextSeriesId)}` : "/editor/series/edit";
			if (`${window.location.pathname}${window.location.search}${window.location.hash}` === nextUrl) return;
			goto(nextUrl, {
				replace: true,
				reset: false
			});
		}
		function resetSeriesDescriptionSections(series = null) {
			seriesDescriptionSections = createDescriptionSectionDrafts(series || {}).map((section) => ({
				...section,
				html: section.html || ""
			}));
			Math.max(getDescriptionFieldCount(series || {}), seriesDescriptionSections.length);
		}
		function seriesViewerUrl(seriesId = seriesDraft.id) {
			const nextSeriesId = seriesId == null || seriesId === "" ? "" : String(seriesId);
			return nextSeriesId ? `/viewer/series/${encodeURIComponent(nextSeriesId)}` : "/viewer/series";
		}
		async function uploadImages() {
			if (!seriesDraft.id) {
				error = "Save the series before uploading series images.";
				return;
			}
			if (!pendingImageFiles.length) return;
			error = "";
			success = "";
			saving = true;
			try {
				seriesImages = await uploadSeriesImages(seriesDraft.id, pendingImageFiles);
				pendingImageFiles = [];
				success = "Series images uploaded.";
			} catch (e) {
				error = e.message;
			} finally {
				saving = false;
			}
		}
		async function moveSeriesImage(index, direction) {
			if (!seriesDraft.id) return;
			const targetIndex = index + direction;
			if (targetIndex < 0 || targetIndex >= seriesImages.length) return;
			const reordered = [...seriesImages];
			const [moved] = reordered.splice(index, 1);
			reordered.splice(targetIndex, 0, moved);
			seriesImages = await reorderSeriesImages(seriesDraft.id, reordered.map((image) => image.id));
		}
		async function removeSeriesImage(image) {
			if (!seriesDraft.id) return;
			if (!window.confirm("Delete this series image?")) return;
			seriesImages = await deleteSeriesImage(seriesDraft.id, image.id);
		}
		$: filteredSeriesRecords = seriesProductTypeFilter ? seriesRecords.filter((item) => String(item.product_type_key || "") === String(seriesProductTypeFilter)) : seriesRecords;
		$: {
			const nextInitialSeriesId = initialSeriesId !== "" && initialSeriesId != null ? String(initialSeriesId) : "";
			if (nextInitialSeriesId !== appliedInitialSeriesId) {
				appliedInitialSeriesId = nextInitialSeriesId;
				selectedSeriesId = nextInitialSeriesId;
				pendingImageFiles = [];
				if (nextInitialSeriesId) {
					if (mode !== "create") mode = "edit";
					hydrateSelectedSeries(nextInitialSeriesId);
				} else if (mode !== "create" || seriesDraft.id) {
					seriesDraft = resetDraft();
					seriesImages = [];
					hydratedSeriesId = "";
					resetSeriesDescriptionSections();
				}
			}
		}
		$: if (mode === "edit" && String(selectedSeriesId) !== String(appliedSeriesEditorUrlId)) {
			appliedSeriesEditorUrlId = String(selectedSeriesId || "");
			syncSeriesEditorUrl(selectedSeriesId);
		}
		$: if (mode === "edit" && selectedSeriesId) hydrateSelectedSeries();
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			head("plxnsv", $$renderer, ($$renderer) => {
				$$renderer.title(($$renderer) => {
					$$renderer.push(`<title>Series — Editor</title>`);
				});
			});
			$$renderer.push(`<div class="row justify-content-center"><div class="col-12 col-xxl-12">`);
			if (error || success) {
				$$renderer.push(`<!--[0--><div>`);
				if (error) $$renderer.push(`<!--[0--><div class="alert alert-danger d-flex align-items-start gap-3" role="alert"><div class="flex-grow-1">${escape_html(error)}</div> <button class="btn-close flex-shrink-0" aria-label="Dismiss error"></button></div>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> `);
				if (success) $$renderer.push(`<!--[0--><div class="alert alert-success d-flex align-items-start gap-3" role="status"><div class="flex-grow-1">${escape_html(success)}</div> <button class="btn-close flex-shrink-0" aria-label="Dismiss notification"></button></div>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <div class="card shadow-sm"><div class="card-body">`);
			if (mode === "edit") {
				$$renderer.push(`<!--[0--><div class="series-picker-panel border rounded-3 p-3 mb-3"><div class="d-flex flex-column flex-lg-row justify-content-between align-items-lg-end gap-2 mb-3"><div><h3 class="h6 mb-1">Choose series</h3> <p class="text-body-secondary small mb-0">Use the filter to narrow the list, then pick the series you want to edit.
                  The series' own product type is still edited in the form below.</p></div></div> <div class="row g-3"><div class="col-12 col-md-4"><label class="form-label" for="series-product-type-filter">Filter by product type</label> `);
				$$renderer.select({
					class: "form-select",
					id: "series-product-type-filter",
					value: seriesProductTypeFilter
				}, ($$renderer) => {
					$$renderer.option({ value: "" }, ($$renderer) => {
						$$renderer.push(`All product types`);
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
				$$renderer.push(`</div> <div class="col-12 col-md-8"><label class="form-label" for="series-select">Select series</label> `);
				$$renderer.select({
					class: "form-select",
					id: "series-select",
					value: selectedSeriesId
				}, ($$renderer) => {
					$$renderer.option({ value: "" }, ($$renderer) => {
						$$renderer.push(`-- Choose option --`);
					});
					$$renderer.push(`<!--[-->`);
					const each_array_1 = ensure_array_like(filteredSeriesRecords);
					for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
						let series = each_array_1[$$index_1];
						$$renderer.option({ value: series.id }, ($$renderer) => {
							$$renderer.push(`${escape_html(series.name)}`);
						});
					}
					$$renderer.push(`<!--]-->`);
				});
				$$renderer.push(`</div></div></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <div class="row g-3"><div class="col-12 col-md-6"><label class="form-label" for="series-name">Series name</label> <input class="form-control" id="series-name"${attr("value", seriesDraft.name)}/></div> <div class="col-12 col-md-6"><label class="form-label" for="series-type">Product type</label> `);
			$$renderer.select({
				class: "form-select",
				id: "series-type",
				value: seriesDraft.product_type_key
			}, ($$renderer) => {
				$$renderer.option({ value: "" }, ($$renderer) => {
					$$renderer.push(`-- Choose option --`);
				});
				$$renderer.push(`<!--[-->`);
				const each_array_2 = ensure_array_like(productTypes);
				for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) {
					let productType = each_array_2[$$index_2];
					$$renderer.option({ value: productType.key }, ($$renderer) => {
						$$renderer.push(`${escape_html(productType.label)}`);
					});
				}
				$$renderer.push(`<!--]-->`);
			});
			$$renderer.push(`</div> <div class="col-12 col-md-6"><label class="form-label" for="series-printed-template">Printed PDF template</label> `);
			$$renderer.select({
				class: "form-select",
				id: "series-printed-template",
				value: seriesDraft.printed_template_id
			}, ($$renderer) => {
				$$renderer.option({ value: "" }, ($$renderer) => {
					$$renderer.push(`No template`);
				});
				$$renderer.push(`<!--[-->`);
				const each_array_3 = ensure_array_like(templateRegistry.series_templates ?? []);
				for (let $$index_3 = 0, $$length = each_array_3.length; $$index_3 < $$length; $$index_3++) {
					let template = each_array_3[$$index_3];
					$$renderer.option({ value: template.id }, ($$renderer) => {
						$$renderer.push(`${escape_html(template.label)}`);
					});
				}
				$$renderer.push(`<!--]-->`);
			});
			$$renderer.push(`</div> <div class="col-12"><label class="form-label" for="series-contents-description">Contents page description</label> <!---->`);
			RichTextEditor($$renderer, {
				id: "series-contents-description",
				rows: 3,
				get value() {
					return seriesDraft.contents_description;
				},
				set value($$value) {
					seriesDraft.contents_description = $$value;
					$$settled = false;
				}
			});
			$$renderer.push(`<!----> <div class="form-text">Rich-text description used only on the product type PDF contents page.</div></div> <div class="col-12"><div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2"><div><div class="form-label mb-0">Description sections</div> <div class="form-text">Add or remove HTML blocks as this series needs. Maximum 10 description sections.</div></div> <button class="btn btn-outline-primary btn-sm" type="button"${attr("disabled", seriesDescriptionSections.length >= 10, true)}>Add section</button></div> <div class="vstack gap-3"><!--[-->`);
			const each_array_4 = ensure_array_like(seriesDescriptionSections);
			for (let sectionIndex = 0, $$length = each_array_4.length; sectionIndex < $$length; sectionIndex++) {
				let section = each_array_4[sectionIndex];
				$$renderer.push(`<!---->`);
				$$renderer.push(`<div class="border rounded p-3 bg-body-tertiary"><div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2"><label class="form-label mb-0"${attr("for", `series-description-${sectionIndex + 1}`)}>${escape_html(section.title)}</label> <button class="btn btn-outline-danger btn-sm" type="button"${attr("disabled", seriesDescriptionSections.length === 1, true)}>Remove</button></div> `);
				RichTextEditor($$renderer, {
					id: `series-description-${sectionIndex + 1}`,
					rows: 3,
					get value() {
						return seriesDescriptionSections[sectionIndex].html;
					},
					set value($$value) {
						seriesDescriptionSections[sectionIndex].html = $$value;
						$$settled = false;
					}
				});
				$$renderer.push(`<!----></div>`);
				$$renderer.push(`<!---->`);
			}
			$$renderer.push(`<!--]--></div></div></div> <div class="d-flex flex-wrap gap-2" role="region" aria-label="Series editor actions"><button class="btn btn-primary"${attr("disabled", saving || seriesHydrating || Boolean(seriesHydrationError), true)}>${escape_html(saving ? "Saving..." : seriesHydrating ? "Loading Series..." : "Save Series")}</button> `);
			if (seriesDraft.id) $$renderer.push(`<!--[0--><a class="btn btn-outline-primary"${attr("href", seriesViewerUrl(seriesDraft.id))}>View in Viewer</a>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (mode === "edit" && seriesDraft.id) $$renderer.push(`<!--[0--><button class="btn btn-outline-primary"${attr("disabled", saving, true)}>Duplicate Series</button> <button class="btn btn-outline-danger"${attr("disabled", saving, true)}>Delete Series</button>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <button class="btn btn-outline-secondary">Cancel</button></div> `);
			if (seriesHydrationError) $$renderer.push(`<!--[0--><div class="alert alert-danger mt-3 mb-0">${escape_html(seriesHydrationError)}. The series cannot be saved until all description fields have loaded.</div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (mode === "edit" && seriesDraft.id) {
				$$renderer.push(`<!--[0--><div class="mt-3"><div class="card card-body mb-3"><h3 class="h6">Product image sharing</h3> <div class="d-flex align-items-center gap-3"><label for="series-image-sharing"${attr_class("", void 0, {
					"fw-bold": !seriesDraft.share_primary_image,
					"text-body-secondary": seriesDraft.share_primary_image
				})}>Products use their own images</label> <div class="form-check form-switch m-0"><input id="series-image-sharing" class="form-check-input" type="checkbox" role="switch" aria-label="Share the series primary image with products"${attr("checked", seriesDraft.share_primary_image, true)}/></div> <label for="series-image-sharing"${attr_class("", void 0, {
					"fw-bold": seriesDraft.share_primary_image,
					"text-body-secondary": !seriesDraft.share_primary_image
				})}>Products use the series image</label></div> `);
				if (seriesDraft.share_primary_image) {
					$$renderer.push(`<!--[0--><p class="mt-2 mb-1">Products use the first image in Series Images below, unless a product is set to use its own image. Reordering Series Images changes the shared primary image.</p> `);
					if (!seriesImages.length) $$renderer.push(`<!--[0--><p class="small mb-1">Add an image in Series Images below so products have a shared primary image.</p>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]-->`);
				} else $$renderer.push(`<!--[-1--><p class="mt-2 mb-1">Products use their own primary images. The series image is not shared.</p>`);
				$$renderer.push(`<!--]--> `);
				if (Boolean(seriesDraft.share_primary_image) !== Boolean(seriesRecords.find((item) => item.id === seriesDraft.id)?.share_primary_image) || seriesRecords.find((item) => item.id === seriesDraft.id)?.primary_product_image_id) $$renderer.push(`<!--[0--><p class="small text-warning mb-0" role="status">Unsaved image settings — save the series to apply this selection.</p>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div> `);
				SeriesMediaPanel($$renderer, {
					seriesForm: seriesDraft,
					seriesImages,
					uploadImages,
					moveSeriesImage,
					removeSeriesImage,
					get pendingImageFiles() {
						return pendingImageFiles;
					},
					set pendingImageFiles($$value) {
						pendingImageFiles = $$value;
						$$settled = false;
					}
				});
				$$renderer.push(`<!----></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div></div></div></div>`);
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
		bind_props($$props, {
			initialMode,
			initialSeriesId
		});
	});
}
export { SeriesWorkspace as t };

//# sourceMappingURL=SeriesWorkspace.js.map