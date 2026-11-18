import { redirect } from "@sveltejs/kit";
// src/routes/bulk-import/+page.js
function load() {
	throw redirect(307, "/bulk-actions");
}
export { load };

//# sourceMappingURL=_page.js.map