import { o as head } from "../../../chunks/server2.js";
import "../../../chunks/utils.js";
import "../../../chunks/navigation.js";
import "../../../chunks/index-server.js";
// src/routes/catalogue/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		head("1ddf6ke", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Redirecting — Internal Facing</title>`);
			});
		});
		$$renderer.push(`<div class="py-4 text-body-secondary">Redirecting to Viewer…</div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map