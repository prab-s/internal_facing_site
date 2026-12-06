import { _ as escape_html, a as ensure_array_like, c as slot, h as attr, r as bind_props, t as attr_class } from "./server2.js";
import { i as fallback } from "./utils.js";
import { t as createEventDispatcher } from "./index-server.js";
// src/lib/editor/richTextStyles.js
var sans = "Arial, Helvetica, sans-serif";
var TEXT_STYLES = [
	{
		id: "h1",
		tag: "h1",
		label: "Page title",
		group: "Headings",
		description: "Main title of a page",
		size: "2.25rem",
		leading: "1.15",
		weight: "700",
		tracking: "-0.02em"
	},
	{
		id: "h2",
		tag: "h2",
		label: "Section heading",
		group: "Headings",
		description: "Introduces a major section",
		size: "1.75rem",
		leading: "1.2",
		weight: "700",
		tracking: "-0.015em"
	},
	{
		id: "h3",
		tag: "h3",
		label: "Subheading",
		group: "Headings",
		description: "Introduces a subsection or card",
		size: "1.375rem",
		leading: "1.25",
		weight: "700",
		tracking: "-0.01em"
	},
	{
		id: "h4",
		tag: "h4",
		label: "Small heading",
		group: "Headings",
		description: "Labels a smaller content section",
		size: "1.125rem",
		leading: "1.3",
		weight: "700",
		tracking: "0"
	},
	{
		id: "lead",
		tag: "p",
		label: "Lead paragraph",
		group: "Text",
		description: "Larger introductory text",
		size: "1.125rem",
		leading: "1.55",
		weight: "400",
		tracking: "0"
	},
	{
		id: "p",
		tag: "p",
		label: "Body text",
		group: "Text",
		description: "Standard reading text",
		size: "1rem",
		leading: "1.6",
		weight: "400",
		tracking: "0"
	},
	{
		id: "small",
		tag: "p",
		label: "Small print",
		group: "Text",
		description: "Supporting notes and captions",
		size: "0.875rem",
		leading: "1.5",
		weight: "400",
		tracking: "0"
	}
].map(({ size, leading, weight, tracking, ...style }) => ({
	...style,
	css: {
		fontFamily: sans,
		fontSize: size,
		lineHeight: leading,
		fontWeight: weight,
		letterSpacing: tracking
	}
}));
var TEXT_STYLE_GROUPS = ["Headings", "Text"];
[.../* @__PURE__ */ new Set([
	"0.75rem",
	"1.25rem",
	...TEXT_STYLES.map((style) => style.css.fontSize)
])].sort((a, b) => parseFloat(a) - parseFloat(b)).map((value) => ({
	value,
	label: `${parseFloat(value) * 16} px`
}));
[.../* @__PURE__ */ new Set([
	"1",
	"2",
	...TEXT_STYLES.map((style) => style.css.lineHeight)
])].sort((a, b) => Number(a) - Number(b)).map((value) => ({
	value,
	label: `${value}×`
}));
// src/lib/editor/RichTextEditor.svelte
function RichTextEditor($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let value = fallback($$props["value"], "");
		let id = fallback($$props["id"], "");
		let rows = fallback($$props["rows"], 4);
		let basic = fallback($$props["basic"], false);
		let selectionState = {};
		let color = "#732323";
		let formattingOpen = false;
		createEventDispatcher();
		$: (value.match(/<(p|div|h[1-6]|li|blockquote)\b/gi) || []).length;
		$: (value.match(/<br\s*\/?\s*>/gi) || []).length;
		$$renderer.push(`<div class="rich-text-editor"><div class="rich-text-editor__toolbar svelte-1s8pqmd" role="toolbar" aria-label="Text formatting"><div class="toolbar-section svelte-1s8pqmd" role="group" aria-label="Text format"><span class="toolbar-section-label svelte-1s8pqmd">Text</span> <div class="toolbar-section-controls svelte-1s8pqmd"><div class="btn-group btn-group-sm" role="group" aria-label="Character formatting"><button${attr_class("btn btn-outline-secondary svelte-1s8pqmd", void 0, { "active": selectionState.bold === true })} type="button" title="Bold" aria-label="Bold"${attr("aria-pressed", selectionState.bold ?? false)}><strong>B</strong></button> <button${attr_class("btn btn-outline-secondary svelte-1s8pqmd", void 0, { "active": selectionState.italic === true })} type="button" title="Italic" aria-label="Italic"${attr("aria-pressed", selectionState.italic ?? false)}><em>I</em></button> <button${attr_class("btn btn-outline-secondary svelte-1s8pqmd", void 0, { "active": selectionState.underline === true })} type="button" title="Underline" aria-label="Underline"${attr("aria-pressed", selectionState.underline ?? false)}><u>U</u></button> <button${attr_class("btn btn-outline-secondary svelte-1s8pqmd", void 0, { "active": selectionState.strikeThrough === true })} type="button" title="Strikethrough" aria-label="Strikethrough"${attr("aria-pressed", selectionState.strikeThrough ?? false)}>S̶</button></div> `);
		$$renderer.select({
			class: "form-select form-select-sm rich-text-editor__style",
			"aria-label": "Text style",
			value: selectionState.textStyle || ""
		}, ($$renderer) => {
			$$renderer.option({
				value: "",
				disabled: true
			}, ($$renderer) => {
				$$renderer.push(`-- Text style --`);
			});
			$$renderer.push(`<!--[-->`);
			const each_array = ensure_array_like(TEXT_STYLE_GROUPS);
			for (let $$index_1 = 0, $$length = each_array.length; $$index_1 < $$length; $$index_1++) {
				let group = each_array[$$index_1];
				$$renderer.push(`<optgroup${attr("label", group)}><!--[-->`);
				const each_array_1 = ensure_array_like(TEXT_STYLES.filter((style) => style.group === group));
				for (let $$index = 0, $$length = each_array_1.length; $$index < $$length; $$index++) {
					let style = each_array_1[$$index];
					$$renderer.option({
						value: style.id,
						title: style.description
					}, ($$renderer) => {
						$$renderer.push(`${escape_html(style.label)}`);
					});
				}
				$$renderer.push(`<!--]--></optgroup>`);
			}
			$$renderer.push(`<!--]-->`);
		}, "svelte-1s8pqmd");
		$$renderer.push(`</div></div> <div class="toolbar-section svelte-1s8pqmd" role="group" aria-label="Lists"><span class="toolbar-section-label svelte-1s8pqmd">Lists</span> <div class="btn-group btn-group-sm" role="group" aria-label="List type"><button${attr_class("btn btn-outline-secondary svelte-1s8pqmd", void 0, { "active": selectionState.insertUnorderedList === true })} type="button" title="Bulleted list" aria-label="Bulleted list"${attr("aria-pressed", selectionState.insertUnorderedList ?? false)}>•</button> <button${attr_class("btn btn-outline-secondary svelte-1s8pqmd", void 0, { "active": selectionState.insertOrderedList === true })} type="button" title="Numbered list" aria-label="Numbered list"${attr("aria-pressed", selectionState.insertOrderedList ?? false)}>1.</button></div></div> `);
		if (basic) {
			$$renderer.push(`<!--[0--><div class="toolbar-section svelte-1s8pqmd" role="group" aria-label="Paragraph formatting"><span class="toolbar-section-label svelte-1s8pqmd">Paragraph</span> <div class="toolbar-section-controls svelte-1s8pqmd"><div class="btn-group btn-group-sm" role="group" aria-label="Indentation"><button class="btn btn-outline-secondary" type="button" title="Decrease indent" aria-label="Decrease indent">⇤</button> <button class="btn btn-outline-secondary" type="button" title="Increase indent" aria-label="Increase indent">⇥</button></div> `);
			$$renderer.select({
				class: "form-select form-select-sm rich-text-editor__format",
				"aria-label": "Text alignment",
				value: selectionState.alignment || ""
			}, ($$renderer) => {
				$$renderer.option({
					value: "",
					disabled: true
				}, ($$renderer) => {
					$$renderer.push(`-- Alignment --`);
				});
				$$renderer.push(`<!--[-->`);
				const each_array_2 = ensure_array_like([
					{
						label: "Left",
						command: "justifyLeft"
					},
					{
						label: "Center",
						command: "justifyCenter"
					},
					{
						label: "Right",
						command: "justifyRight"
					},
					{
						label: "Justified",
						command: "justifyFull"
					}
				]);
				for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) {
					let alignment = each_array_2[$$index_2];
					$$renderer.option({ value: alignment.command }, ($$renderer) => {
						$$renderer.push(`${escape_html(alignment.label)}`);
					});
				}
				$$renderer.push(`<!--]-->`);
			}, "svelte-1s8pqmd");
			$$renderer.push(`</div></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="toolbar-section svelte-1s8pqmd" role="group" aria-label="Links and colour"><span class="toolbar-section-label svelte-1s8pqmd">${escape_html(basic ? "Links & colour" : "Links")}</span> <div class="toolbar-section-controls svelte-1s8pqmd"><button${attr_class("btn btn-sm btn-outline-secondary svelte-1s8pqmd", void 0, { "active": selectionState.link === true })} type="button" title="Add link" aria-label="Add link"${attr("aria-pressed", selectionState.link ?? false)}>Link</button> `);
		if (basic) $$renderer.push(`<!--[0--><label class="btn btn-sm btn-outline-secondary mb-0" title="Select text, then choose its foreground colour">Text colour <input class="rich-text-editor__color svelte-1s8pqmd" type="color" aria-label="Text colour"${attr("value", color)}/></label>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div></div> <div class="toolbar-section svelte-1s8pqmd" role="group"${attr("aria-label", basic ? "Clear formatting" : "Additional formatting")}><span class="toolbar-section-label svelte-1s8pqmd">${escape_html(basic ? "Reset" : "More")}</span> `);
		if (basic) $$renderer.push(`<!--[0--><button class="btn btn-sm btn-outline-secondary" type="button">Clear formatting</button>`);
		else $$renderer.push(`<!--[-1--><button class="btn btn-sm btn-outline-secondary" type="button"${attr("aria-expanded", formattingOpen)}>${escape_html("Format text")}</button>`);
		$$renderer.push(`<!--]--></div> <!--[-->`);
		slot($$renderer, $$props, "toolbar-end", {}, null);
		$$renderer.push(`<!--]--></div> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div${attr_class("form-control rich-text-editor__surface svelte-1s8pqmd", void 0, { "rich-text-editor__surface--short": rows <= 3 })}${attr("id", id)} contenteditable="true" role="textbox" tabindex="0" aria-multiline="true" aria-label="Rich text"></div></div>`);
		bind_props($$props, {
			value,
			id,
			rows,
			basic
		});
	});
}
export { RichTextEditor as t };

//# sourceMappingURL=RichTextEditor.js.map