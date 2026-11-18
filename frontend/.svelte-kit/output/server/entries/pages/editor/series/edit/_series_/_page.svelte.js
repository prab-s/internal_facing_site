import { o as head, r as bind_props } from "../../../../../../chunks/server2.js";
import { i as fallback } from "../../../../../../chunks/utils.js";
import { t as ManagePageShell } from "../../../../../../chunks/ManagePageShell.js";
import { t as SeriesWorkspace } from "../../../../../../chunks/SeriesWorkspace.js";
// src/routes/editor/series/edit/[series]/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let data = fallback($$props["data"], () => ({}), true);
		head("4sun7x", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Edit Series — Editor</title>`);
			});
		});
		ManagePageShell($$renderer, {
			eyebrow: "Manage series",
			title: "Edit Series",
			description: "Open an existing series and update its details.",
			backHref: "/editor",
			backLabel: "Back to Editor",
			children: ($$renderer) => {
				SeriesWorkspace($$renderer, {
					initialMode: "edit",
					initialSeriesId: data.series ?? ""
				});
			},
			$$slots: { default: true }
		});
		bind_props($$props, { data });
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map