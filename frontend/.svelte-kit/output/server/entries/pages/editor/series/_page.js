import { redirect } from "@sveltejs/kit";
// src/routes/editor/series/+page.js
function load() {
	throw redirect(307, "/editor/series/create");
}
export { load };

//# sourceMappingURL=_page.js.map