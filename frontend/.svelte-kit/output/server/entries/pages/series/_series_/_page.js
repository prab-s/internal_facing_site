import { b as getPublicSeries } from "../../../../chunks/api.js";
import { error } from "@sveltejs/kit";
// src/routes/series/[series]/+page.js
async function load({ fetch, params }) {
	const seriesIdentifier = params.series;
	try {
		return {
			seriesIdentifier,
			series: await getPublicSeries(seriesIdentifier, fetch)
		};
	} catch (err) {
		if (err?.status === 404) throw error(404, "Series not found.");
		throw error(err?.status || 500, err?.message || "Unable to load the series.");
	}
}
export { load };

//# sourceMappingURL=_page.js.map