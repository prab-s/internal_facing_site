import { _ as escape_html, a as ensure_array_like, h as attr, o as head, t as attr_class } from "../../../chunks/server2.js";
import "../../../chunks/utils.js";
import "../../../chunks/index-server.js";
import { n as beforeNavigate } from "../../../chunks/navigation.js";
import "../../../chunks/RichTextEditor.js";
import "../../../chunks/api.js";
// src/lib/editor/cmsPageLayout.js
function locateCard(rows, id) {
	for (let row = 0; row < rows.length; row++) {
		const column = rows[row].slots.findIndex((card) => card?.id === id);
		if (column !== -1) return {
			row,
			column,
			card: rows[row].slots[column]
		};
	}
	return null;
}
Object.fromEntries(Array.from({ length: 4 }, (_, heightIndex) => Array.from({ length: 4 }, (_, widthIndex) => {
	const width = widthIndex + 1, height = heightIndex + 1;
	return [width === 1 && height === 1 ? "normal" : width === 4 && height === 1 ? "wide" : width === 2 && height === 2 ? "square" : `${width}x${height}`, {
		width,
		height,
		label: `${width} column${width === 1 ? "" : "s"} wide × ${height} row${height === 1 ? "" : "s"} high`
	}];
})).flat());
var layoutGroups = (rows) => rows.flatMap((row) => row.groups || []);
// src/routes/cms/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let active, draft, layout, cardPosition, anyDirty;
		let pages = [];
		let drafts = {};
		let saved = {};
		let activeSlug = "";
		let selectedCard = "";
		let selectedGroup = "";
		let tab = "pages";
		let busy = false;
		let search = "";
		let assets = [];
		let mediaSearch = "";
		let navigationLoaded = false;
		beforeNavigate(({ cancel }) => {
			if (anyDirty && !window.confirm("Leave the CMS with unsaved changes?")) cancel();
		});
		$: active = pages.find((p) => p.slug === activeSlug);
		$: draft = drafts[activeSlug];
		$: layout = draft?.layout || [];
		$: layoutGroups(layout).find((item) => item.id === selectedGroup);
		$: cardPosition = locateCard(layout, selectedCard);
		$: cardPosition?.card;
		$: draft && (JSON.stringify(draft), saved[activeSlug]);
		$: anyDirty = Object.entries(drafts).some(([slug, value]) => JSON.stringify(value) !== saved[slug]) || navigationLoaded;
		$: pages.filter((p) => `${p.label} ${p.slug}`.toLowerCase().includes(search.toLowerCase()));
		$: assets.filter((a) => a.original_file_name.toLowerCase().includes(mediaSearch.toLowerCase()));
		$: active?.published_at || active?.status;
		head("17dfpeu", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>CMS | Content management</title>`);
			});
		});
		$$renderer.push(`<div class="cms-workspace svelte-17dfpeu"><header class="cms-heading svelte-17dfpeu"><div><p class="eyebrow svelte-17dfpeu">Website content</p> <h1 class="svelte-17dfpeu">Content management</h1> <p class="text-body-secondary mb-0">Arrange cards on the page and edit their text, images, and buttons.</p></div></header> <nav class="cms-tabs svelte-17dfpeu" aria-label="CMS workspace"><!--[-->`);
		const each_array = ensure_array_like([
			["pages", "Pages"],
			["media", "Media library"],
			["navigation", "Navigation"]
		]);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let [key, label] = each_array[$$index];
			$$renderer.push(`<button type="button"${attr("aria-current", tab === key ? "page" : void 0)}${attr("disabled", busy, true)}${attr_class("svelte-17dfpeu", void 0, { "active": tab === key })}>${escape_html(label)}</button>`);
		}
		$$renderer.push(`<!--]--></nav> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		$$renderer.push(`<!--[0--><p role="status">Loading pages…</p>`);
		$$renderer.push(`<!--]--> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map