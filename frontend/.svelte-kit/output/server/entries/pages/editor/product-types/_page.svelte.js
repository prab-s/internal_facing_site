import { o as head } from "../../../../chunks/server2.js";
import { t as ManagePageShell } from "../../../../chunks/ManagePageShell.js";
// src/routes/editor/product-types/+page.svelte
function _page($$renderer) {
	head("1bsqd4a", $$renderer, ($$renderer) => {
		$$renderer.title(($$renderer) => {
			$$renderer.push(`<title>Product Types — Editor</title>`);
		});
	});
	ManagePageShell($$renderer, {
		eyebrow: "Manage product types",
		title: "Product Types",
		description: "Choose whether to create a new product type or edit an existing one.",
		children: ($$renderer) => {
			$$renderer.push(`<div class="card shadow-sm"><div class="card-body d-flex flex-wrap gap-2"><a class="btn btn-primary" href="/editor/product-types/create">Create new product type</a> <a class="btn btn-outline-primary" href="/editor/product-types/edit">Edit existing product type</a></div></div>`);
		},
		$$slots: { default: true }
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map