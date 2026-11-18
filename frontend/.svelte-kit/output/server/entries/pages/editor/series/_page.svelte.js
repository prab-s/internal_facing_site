import { o as head } from "../../../../chunks/server2.js";
import { t as ManagePageShell } from "../../../../chunks/ManagePageShell.js";
// src/routes/editor/series/+page.svelte
function _page($$renderer) {
	head("frnk9o", $$renderer, ($$renderer) => {
		$$renderer.title(($$renderer) => {
			$$renderer.push(`<title>Series — Editor</title>`);
		});
	});
	ManagePageShell($$renderer, {
		eyebrow: "Manage series",
		title: "Series",
		description: "Choose whether to create a new series or edit an existing one.",
		children: ($$renderer) => {
			$$renderer.push(`<div class="card shadow-sm"><div class="card-body d-flex flex-wrap gap-2"><a class="btn btn-primary" href="/editor/series/create">Create new series</a> <a class="btn btn-outline-primary" href="/editor/series/edit">Edit existing series</a></div></div>`);
		},
		$$slots: { default: true }
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map