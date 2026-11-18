import { _ as escape_html, a as ensure_array_like, r as bind_props } from "./server2.js";
import { i as fallback } from "./utils.js";
// src/lib/editor/SeriesNamesBadgeList.svelte
function SeriesNamesBadgeList($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let seriesNames = fallback($$props["seriesNames"], () => [], true);
		let title = fallback($$props["title"], "Series names");
		let emptyLabel = fallback($$props["emptyLabel"], "No series names available.");
		$$renderer.push(`<div class="card shadow-sm"><div class="card-body"><h3 class="h6 mb-3">${escape_html(title)}</h3> `);
		if (seriesNames?.length) {
			$$renderer.push(`<!--[0--><div class="d-flex flex-wrap gap-2"><!--[-->`);
			const each_array = ensure_array_like(seriesNames);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let seriesName = each_array[$$index];
				$$renderer.push(`<span class="badge text-bg-light border">${escape_html(seriesName)}</span>`);
			}
			$$renderer.push(`<!--]--></div>`);
		} else $$renderer.push(`<!--[-1--><p class="text-body-secondary mb-0">${escape_html(emptyLabel)}</p>`);
		$$renderer.push(`<!--]--></div></div>`);
		bind_props($$props, {
			seriesNames,
			title,
			emptyLabel
		});
	});
}
export { SeriesNamesBadgeList as t };

//# sourceMappingURL=SeriesNamesBadgeList.js.map