import { o as head } from "../../../chunks/server2.js";
// src/routes/quotes/+page.svelte
function _page($$renderer) {
	head("h4j26", $$renderer, ($$renderer) => {
		$$renderer.title(($$renderer) => {
			$$renderer.push(`<title>Redirecting to Enquiries</title>`);
		});
		$$renderer.push(`<meta http-equiv="refresh" content="0; url=/enquiries"/>`);
	});
	$$renderer.push(`<p class="text-body-secondary">Redirecting to the Enquiries page...</p>`);
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map