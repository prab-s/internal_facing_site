import { redirect } from "@sveltejs/kit";
// src/routes/cms-experimental/+page.js
function load({ url }) {
	const query = url.searchParams.toString();
	throw redirect(307, `/cms${query ? `?${query}` : ""}`);
}
export { load };

//# sourceMappingURL=_page.js.map