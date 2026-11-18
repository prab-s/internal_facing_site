import { o as head, r as bind_props } from "../../../../chunks/server2.js";
import { i as fallback } from "../../../../chunks/utils.js";
import { t as ManagePageShell } from "../../../../chunks/ManagePageShell.js";
import { t as ProductWorkspace } from "../../../../chunks/ProductWorkspace.js";
// src/routes/editor/edit/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let data = fallback($$props["data"], () => ({}), true);
		head("1hurdwl", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Edit Product — Editor</title>`);
			});
		});
		ManagePageShell($$renderer, {
			eyebrow: "Manage product",
			title: "Edit Product",
			description: "Open an existing product and update its details, media, and graph data.",
			backHref: "/editor",
			backLabel: "Back to Editor",
			children: ($$renderer) => {
				ProductWorkspace($$renderer, {
					initialMode: "editExisting",
					initialProductId: data.product ?? "",
					initialSeriesId: data.series ?? "",
					initialSelectionOnly: data.selectionOnly ?? false
				});
			},
			$$slots: { default: true }
		});
		bind_props($$props, { data });
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map