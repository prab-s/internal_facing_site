import { redirect } from "@sveltejs/kit";
// src/routes/editor/product-types/+page.js
function load() {
	throw redirect(307, "/editor/product-types/create");
}
export { load };

//# sourceMappingURL=_page.js.map