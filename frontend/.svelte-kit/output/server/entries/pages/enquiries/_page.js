import { error } from "@sveltejs/kit";
// src/routes/enquiries/+page.js
async function load({ fetch }) {
	const response = await fetch("/api/quote-requests?limit=200");
	if (!response.ok) throw error(response.status, "Unable to load enquiries.");
	return { quoteRequests: await response.json() };
}
export { load };

//# sourceMappingURL=_page.js.map