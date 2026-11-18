import { o as head } from "../../../chunks/server2.js";
import { t as ManagePageShell } from "../../../chunks/ManagePageShell.js";
// src/routes/editor/+page.svelte
function _page($$renderer) {
	head("mb2odu", $$renderer, ($$renderer) => {
		$$renderer.title(($$renderer) => {
			$$renderer.push(`<title>Editor — Internal Facing</title>`);
		});
	});
	ManagePageShell($$renderer, {
		eyebrow: "Create & Maintain",
		title: "Editor",
		description: "Pick the area you want to manage.",
		children: ($$renderer) => {
			$$renderer.push(`<div class="row g-3"><div class="col-12 col-lg-6"><div class="card shadow-sm h-100"><div class="card-body"><h2 class="h5">Manage Product</h2> <p class="text-body-secondary">Create a new product or edit an existing one.</p> <div class="d-flex flex-wrap gap-2"><a class="btn btn-primary" href="/editor/create">Create Product</a> <a class="btn btn-outline-secondary" href="/editor/edit">Edit Product</a></div></div></div></div> <div class="col-12 col-lg-6"><div class="card shadow-sm h-100"><div class="card-body"><h2 class="h5">Manage Product Types</h2> <p class="text-body-secondary">Create a new product type or edit an existing one.</p> <div class="d-flex flex-wrap gap-2"><a class="btn btn-primary" href="/editor/product-types/create">Create Product Type</a> <a class="btn btn-outline-secondary" href="/editor/product-types/edit">Edit Product Type</a></div></div></div></div> <div class="col-12 col-lg-6"><div class="card shadow-sm h-100"><div class="card-body"><h2 class="h5">Manage Series</h2> <p class="text-body-secondary">Create a new series or edit an existing one.</p> <div class="d-flex flex-wrap gap-2"><a class="btn btn-primary" href="/editor/series/create">Create Series</a> <a class="btn btn-outline-secondary" href="/editor/series/edit">Edit Series</a></div></div></div></div></div>`);
		},
		$$slots: { default: true }
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map