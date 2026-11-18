import { o as head } from "../../../chunks/server2.js";
import "../../../chunks/utils.js";
import "../../../chunks/index-server.js";
import "../../../chunks/navigation.js";
// src/routes/template-builder/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		head("yl845", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>CMS | Internal Facing</title>`);
			});
		});
		$$renderer.push(`<div class="alert alert-info">Redirecting to the CMS experience.</div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map