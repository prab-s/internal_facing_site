import { o as head } from "../../../../../chunks/server2.js";
import { t as ManagePageShell } from "../../../../../chunks/ManagePageShell.js";
import { t as ProductTypeWorkspace } from "../../../../../chunks/ProductTypeWorkspace.js";
// src/routes/editor/product-types/create/+page.svelte
function _page($$renderer) {
	head("1am4871", $$renderer, ($$renderer) => {
		$$renderer.title(($$renderer) => {
			$$renderer.push(`<title>Create Product Type — Editor</title>`);
		});
	});
	ManagePageShell($$renderer, {
		eyebrow: "Manage product types",
		title: "Create Product Type",
		description: "Create a new product type record, then use it across products and series.",
		backHref: "/editor",
		backLabel: "Back to Editor",
		children: ($$renderer) => {
			ProductTypeWorkspace($$renderer, { initialMode: "create" });
		},
		$$slots: { default: true }
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map