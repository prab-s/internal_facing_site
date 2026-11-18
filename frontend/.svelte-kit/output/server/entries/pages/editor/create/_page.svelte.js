import { o as head } from "../../../../chunks/server2.js";
import { t as ManagePageShell } from "../../../../chunks/ManagePageShell.js";
import { t as ProductWorkspace } from "../../../../chunks/ProductWorkspace.js";
// src/routes/editor/create/+page.svelte
function _page($$renderer) {
	head("1xo6my1", $$renderer, ($$renderer) => {
		$$renderer.title(($$renderer) => {
			$$renderer.push(`<title>Create Product — Editor</title>`);
		});
	});
	ManagePageShell($$renderer, {
		eyebrow: "Manage product",
		title: "Create Product",
		description: "Create a new product record, then add media and graph data.",
		backHref: "/editor",
		backLabel: "Back to Editor",
		children: ($$renderer) => {
			ProductWorkspace($$renderer, { initialMode: "create" });
		},
		$$slots: { default: true }
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map