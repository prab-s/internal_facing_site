import { o as head } from "../../../../../chunks/server2.js";
import { t as ManagePageShell } from "../../../../../chunks/ManagePageShell.js";
import { t as SeriesWorkspace } from "../../../../../chunks/SeriesWorkspace.js";
// src/routes/editor/series/create/+page.svelte
function _page($$renderer) {
	head("h89js1", $$renderer, ($$renderer) => {
		$$renderer.title(($$renderer) => {
			$$renderer.push(`<title>Create Series — Editor</title>`);
		});
	});
	ManagePageShell($$renderer, {
		eyebrow: "Manage series",
		title: "Create Series",
		description: "Create a new series record, then assign it to products.",
		backHref: "/editor",
		backLabel: "Back to Editor",
		children: ($$renderer) => {
			SeriesWorkspace($$renderer, { initialMode: "create" });
		},
		$$slots: { default: true }
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map