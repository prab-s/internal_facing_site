import { _ as escape_html, a as ensure_array_like, h as attr, n as attr_style, o as head, r as bind_props, t as attr_class } from "../../../chunks/server2.js";
import { i as fallback } from "../../../chunks/utils.js";
import { n as onDestroy } from "../../../chunks/index-server.js";
import "../../../chunks/api.js";
import "../../../chunks/SeriesNamesBadgeList.js";
import { Compartment } from "@codemirror/state";
import { Decoration, EditorView, MatchDecorator, ViewPlugin } from "@codemirror/view";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
// src/lib/template-builder/SourceEditor.svelte
function SourceEditor($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let value = fallback($$props["value"], "");
		let language = fallback($$props["language"], "html");
		let editable = fallback($$props["editable"], true);
		let label = fallback($$props["label"], "");
		let onChange = fallback($$props["onChange"], () => {});
		let editorView = null;
		let lastValue = value;
		const editableCompartment = new Compartment();
		const languageCompartment = new Compartment();
		const jinjaDecorator = new MatchDecorator({
			regexp: /(\{\{[\s\S]*?\}\}|\{%-?[\s\S]*?-?%\}|\{#.*?#\})/g,
			decoration: (match) => {
				const token = match[0];
				let tokenClass = "cm-jinja-token";
				if (token.startsWith("{{")) tokenClass += " cm-jinja-expression";
				else if (token.startsWith("{#")) tokenClass += " cm-jinja-comment";
				else tokenClass += " cm-jinja-block";
				return Decoration.mark({ class: tokenClass });
			}
		});
		ViewPlugin.fromClass(class {
			constructor(view) {
				this.decorations = jinjaDecorator.createDeco(view);
			}
			update(update) {
				this.decorations = jinjaDecorator.updateDeco(update, this.decorations);
			}
		}, { decorations: (instance) => instance.decorations });
		function languageExtension(nextLanguage) {
			if (nextLanguage === "css") return css();
			return html({
				autoCloseTags: true,
				matchClosingTags: true,
				selfClosingTags: true
			});
		}
		function syncExternalValue(nextValue) {
			const normalized = nextValue ?? "";
			if (!normalized) {
				lastValue = "";
				editorView?.destroy();
				editorView = null;
				return;
			}
			if (!editorView) {
				lastValue = normalized;
				return;
			}
			if (normalized === lastValue) return;
			lastValue = normalized;
			editorView.dispatch({ changes: {
				from: 0,
				to: editorView.state.doc.length,
				insert: normalized
			} });
		}
		function syncEditorOptions(nextLanguage, nextEditable) {
			if (!editorView) return;
			editorView.dispatch({ effects: [editableCompartment.reconfigure(EditorView.editable.of(nextEditable)), languageCompartment.reconfigure(languageExtension(nextLanguage))] });
		}
		onDestroy(() => {
			editorView?.destroy();
			editorView = null;
		});
		$: syncExternalValue(value);
		$: syncEditorOptions(language, editable);
		$$renderer.push(`<div class="source-editor-shell svelte-y7mxxg">`);
		if (label) $$renderer.push(`<!--[0--><div class="source-editor-label svelte-y7mxxg">${escape_html(label)}</div>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="source-editor-host svelte-y7mxxg">`);
		if (!value) $$renderer.push(`<!--[0--><div class="source-editor-placeholder svelte-y7mxxg">Load a template to edit ${escape_html(label || "source")}.</div>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="source-editor-canvas svelte-y7mxxg"></div></div></div>`);
		bind_props($$props, {
			value,
			language,
			editable,
			label,
			onChange
		});
	});
}
// src/routes/template-builder-v2/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let availableTemplates, createSourceTemplates;
		let templates = {
			product_templates: [],
			series_templates: [],
			product_type_templates: []
		};
		let productTypes = [];
		let templateType = "";
		let templateId = "";
		let previewProductTypeKey = "";
		let rawHtmlContent = "";
		let rawCssContent = "";
		let refreshing = false;
		let createLabel = "";
		let createType = "";
		let createSourceId = "";
		let sidebarWidth = 360;
		function templateCollection(type) {
			if (type === "series") return templates.series_templates ?? [];
			if (type === "product_type") return templates.product_type_templates ?? [];
			return templates.product_templates ?? [];
		}
		function handleCssSourceInput(event) {
			rawCssContent = event.currentTarget.value;
		}
		function handleHtmlSourceInput(event) {
			rawHtmlContent = event.currentTarget.value;
		}
		$: availableTemplates = templateCollection(templateType);
		$: createSourceTemplates = templateCollection(createType);
		$: productTypes.find((item) => item.key === previewProductTypeKey);
		head("1curero", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Template Builder V2 | Internal Facing</title>`);
			});
		});
		$$renderer.push(`<div class="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3"><div><p class="small text-uppercase text-body-secondary fw-semibold mb-1">Visual Templates</p> <h1 class="h3 mb-1">Template Builder V2</h1> <p class="text-body-secondary mb-0">Experimental builder with safer Jinja handling, stronger GrapesJS defaults, and the same template-loading workflow.</p></div> <div class="d-flex gap-2 flex-wrap"><a class="btn btn-outline-secondary" href="/template-builder">Open legacy builder</a> <button class="btn btn-outline-secondary" type="button"${attr("disabled", refreshing, true)}>${escape_html("Refresh template library")}</button> <button class="btn btn-primary" type="button"${attr("disabled", true, true)}>${escape_html("Save template")}</button></div></div> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="template-builder-v2-shell svelte-1curero"${attr_style(`--sidebar-width: ${sidebarWidth}px;`)}><aside class="template-builder-v2-sidebar svelte-1curero"><div class="vstack gap-3"><div class="card shadow-sm"><div class="card-body"><h2 class="h5 mb-3">Open Template</h2> <div class="vstack gap-3"><div><label class="form-label" for="template-type">Template type</label> `);
		$$renderer.select({
			id: "template-type",
			class: "form-select",
			value: templateType
		}, ($$renderer) => {
			$$renderer.option({ value: "" }, ($$renderer) => {
				$$renderer.push(`-- Choose option --`);
			});
			$$renderer.option({ value: "product" }, ($$renderer) => {
				$$renderer.push(`Product`);
			});
			$$renderer.option({ value: "series" }, ($$renderer) => {
				$$renderer.push(`Series`);
			});
			$$renderer.option({ value: "product_type" }, ($$renderer) => {
				$$renderer.push(`Product Type`);
			});
		});
		$$renderer.push(`</div> <div><label class="form-label" for="template-id">Template</label> `);
		$$renderer.select({
			id: "template-id",
			class: "form-select",
			value: templateId,
			disabled: true
		}, ($$renderer) => {
			$$renderer.option({ value: "" }, ($$renderer) => {
				$$renderer.push(`-- Choose option --`);
			});
			$$renderer.push(`<!--[-->`);
			const each_array = ensure_array_like(availableTemplates);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let entry = each_array[$$index];
				$$renderer.option({ value: entry.id }, ($$renderer) => {
					$$renderer.push(`${escape_html(entry.label)}`);
				});
			}
			$$renderer.push(`<!--]-->`);
		});
		$$renderer.push(`</div> <button class="btn btn-outline-primary" type="button"${attr("disabled", true, true)}>${escape_html("Load template")}</button></div></div></div> <div class="card shadow-sm"><div class="card-body"><h2 class="h5 mb-3">Create Template</h2> <div class="vstack gap-3"><div><label class="form-label" for="create-type">Template type</label> `);
		$$renderer.select({
			id: "create-type",
			class: "form-select",
			value: createType
		}, ($$renderer) => {
			$$renderer.option({ value: "" }, ($$renderer) => {
				$$renderer.push(`-- Choose option --`);
			});
			$$renderer.option({ value: "product" }, ($$renderer) => {
				$$renderer.push(`Product`);
			});
			$$renderer.option({ value: "series" }, ($$renderer) => {
				$$renderer.push(`Series`);
			});
			$$renderer.option({ value: "product_type" }, ($$renderer) => {
				$$renderer.push(`Product Type`);
			});
		});
		$$renderer.push(`</div> <div><label class="form-label" for="create-label">Label</label> <input id="create-label" class="form-control"${attr("value", createLabel)} placeholder="Compact product template"/></div> <div><label class="form-label" for="create-source">Clone existing</label> `);
		$$renderer.select({
			id: "create-source",
			class: "form-select",
			value: createSourceId,
			disabled: true
		}, ($$renderer) => {
			$$renderer.option({ value: "" }, ($$renderer) => {
				$$renderer.push(`Blank scaffold`);
			});
			$$renderer.push(`<!--[-->`);
			const each_array_1 = ensure_array_like(createSourceTemplates);
			for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
				let entry = each_array_1[$$index_1];
				$$renderer.option({ value: entry.id }, ($$renderer) => {
					$$renderer.push(`${escape_html(entry.label)}`);
				});
			}
			$$renderer.push(`<!--]-->`);
		});
		$$renderer.push(`</div> <button class="btn btn-outline-primary" type="button"${attr("disabled", !createLabel.trim(), true)}>${escape_html("Create template")}</button></div></div></div> <div class="card shadow-sm"><div class="card-body"><h2 class="h5 mb-3">Template Info</h2> `);
		$$renderer.push(`<!--[-1--><p class="text-body-secondary mb-0">Load a template to inspect its file paths and edit it.</p>`);
		$$renderer.push(`<!--]--></div></div> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div></aside> <button type="button"${attr_class(`template-builder-v2-divider `, "svelte-1curero")} aria-label="Resize sidebar"></button> <section class="template-builder-v2-main svelte-1curero"><div class="card shadow-sm mb-3"><div class="card-body"><div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3"><div><h2 class="h5 mb-1">Source Editors</h2> <p class="text-body-secondary mb-0">These fields show the saved template source. Sandbox edits are folded back into this source when you click Save.</p></div> <div class="d-flex flex-wrap gap-2"><button class="btn btn-outline-secondary btn-sm" type="button"${attr("disabled", true, true)}>Refresh visual preview</button> <button class="btn btn-outline-secondary btn-sm" type="button"${attr("disabled", true, true)}>Format source</button></div></div> <div class="row g-3"><div class="col-12 col-xl-7">`);
		SourceEditor($$renderer, {
			label: "HTML",
			language: "html",
			editable: false,
			value: rawHtmlContent,
			onChange: (nextValue) => {
				rawHtmlContent = nextValue;
				handleHtmlSourceInput({ currentTarget: { value: nextValue } });
			}
		});
		$$renderer.push(`<!----></div> <div class="col-12 col-xl-5">`);
		SourceEditor($$renderer, {
			label: "CSS",
			language: "css",
			editable: false,
			value: rawCssContent,
			onChange: (nextValue) => {
				rawCssContent = nextValue;
				handleCssSourceInput({ currentTarget: { value: nextValue } });
			}
		});
		$$renderer.push(`<!----></div></div></div></div> <div class="card shadow-sm"><div class="card-body"><div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3"><div><h2 class="h5 mb-1">Visual Preview Sandbox</h2> <p class="text-body-secondary mb-0">Drag-and-drop here to experiment. Save captures the current sandbox HTML and CSS, then writes them back into the source editors.</p></div></div> <div class="template-editor-host border rounded overflow-hidden svelte-1curero"></div></div></div></section></div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map