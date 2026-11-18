import { redirect } from "@sveltejs/kit";
// src/routes/editor/quote-requests/+page.js
function load() {
	throw redirect(302, "/enquiries");
}
export { load };

//# sourceMappingURL=_page.js.map