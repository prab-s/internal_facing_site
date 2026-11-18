import { o as head, r as bind_props } from "../../../../../../chunks/server2.js";
import { i as fallback } from "../../../../../../chunks/utils.js";
import { t as ManagePageShell } from "../../../../../../chunks/ManagePageShell.js";
import { t as ProductTypeWorkspace } from "../../../../../../chunks/ProductTypeWorkspace.js";
// src/routes/editor/product-types/edit/[product_type]/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let data = fallback($$props["data"], () => ({}), true);
		head("gwacu8", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Edit Product Type — Editor</title>`);
			});
		});
		ManagePageShell($$renderer, {
			eyebrow: "Manage product types",
			title: "Edit Product Type",
			description: "Open an existing product type and update its definition.",
			backHref: "/editor",
			backLabel: "Back to Editor",
			children: ($$renderer) => {
				ProductTypeWorkspace($$renderer, {
					initialMode: "edit",
					initialProductTypeId: data.product_type ?? ""
				});
			},
			$$slots: { default: true }
		});
		bind_props($$props, { data });
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map