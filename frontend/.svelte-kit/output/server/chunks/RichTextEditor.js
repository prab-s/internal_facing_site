import { _ as escape_html, c as slot, h as attr, r as bind_props, t as attr_class } from "./server2.js";
import { i as fallback } from "./utils.js";
import { t as createEventDispatcher } from "./index-server.js";
// src/lib/editor/RichTextEditor.svelte
function RichTextEditor($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let value = fallback($$props["value"], "");
		let id = fallback($$props["id"], "");
		let rows = fallback($$props["rows"], 4);
		let formattingOpen = false;
		createEventDispatcher();
		$: (value.match(/<(p|div|h[1-6]|li|blockquote)\b/gi) || []).length;
		$: (value.match(/<br\s*\/?\s*>/gi) || []).length;
		$$renderer.push(`<div class="rich-text-editor"><div class="rich-text-editor__toolbar svelte-1s8pqmd" role="toolbar" aria-label="Text formatting"><div class="btn-group btn-group-sm" role="group" aria-label="Text style"><button class="btn btn-outline-secondary" type="button" title="Bold" aria-label="Bold"><strong>B</strong></button> <button class="btn btn-outline-secondary" type="button" title="Italic" aria-label="Italic"><em>I</em></button> <button class="btn btn-outline-secondary" type="button" title="Underline" aria-label="Underline"><u>U</u></button> <button class="btn btn-outline-secondary" type="button" title="Strikethrough" aria-label="Strikethrough">S̶</button></div> <div class="btn-group btn-group-sm" role="group" aria-label="Paragraph formatting"><button class="btn btn-outline-secondary" type="button" title="Bulleted list" aria-label="Bulleted list">•</button></div> <button class="btn btn-sm btn-outline-secondary" type="button" title="Add link" aria-label="Add link">Link</button> <button class="btn btn-sm btn-outline-secondary" type="button"${attr("aria-expanded", formattingOpen)}>${escape_html("Format text")}</button> <!--[-->`);
		slot($$renderer, $$props, "toolbar-end", {}, null);
		$$renderer.push(`<!--]--></div> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div${attr_class("form-control rich-text-editor__surface svelte-1s8pqmd", void 0, { "rich-text-editor__surface--short": rows <= 3 })}${attr("id", id)} contenteditable="true" role="textbox" aria-multiline="true" aria-label="Rich text"></div></div>`);
		bind_props($$props, {
			value,
			id,
			rows
		});
	});
}
export { RichTextEditor as t };

//# sourceMappingURL=RichTextEditor.js.map