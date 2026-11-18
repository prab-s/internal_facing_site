import { _ as escape_html, c as slot, h as attr, r as bind_props } from "./server2.js";
import { i as fallback } from "./utils.js";
// src/lib/editor/ManagePageShell.svelte
function ManagePageShell($$renderer, $$props) {
	let eyebrow = fallback($$props["eyebrow"], "");
	let title = fallback($$props["title"], "");
	let description = fallback($$props["description"], "");
	let backHref = fallback($$props["backHref"], "/editor");
	let backLabel = fallback($$props["backLabel"], "Back to Editor");
	$$renderer.push(`<div class="row justify-content-center"><div class="col-12 col-xxl-12"><div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3"><div>`);
	if (eyebrow) $$renderer.push(`<!--[0--><p class="small text-uppercase text-body-secondary fw-semibold mb-1">${escape_html(eyebrow)}</p>`);
	else $$renderer.push("<!--[-1-->");
	$$renderer.push(`<!--]--> <h1 class="h3 mb-1">${escape_html(title)}</h1> `);
	if (description) $$renderer.push(`<!--[0--><p class="text-body-secondary mb-0">${escape_html(description)}</p>`);
	else $$renderer.push("<!--[-1-->");
	$$renderer.push(`<!--]--></div> <div class="d-flex flex-wrap gap-2"><a class="btn btn-outline-secondary"${attr("href", backHref)}>${escape_html(backLabel)}</a></div></div> <!--[-->`);
	slot($$renderer, $$props, "default", {}, null);
	$$renderer.push(`<!--]--></div></div>`);
	bind_props($$props, {
		eyebrow,
		title,
		description,
		backHref,
		backLabel
	});
}
export { ManagePageShell as t };

//# sourceMappingURL=ManagePageShell.js.map