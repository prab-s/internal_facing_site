import { _ as escape_html, c as slot, d as unsubscribe_stores, h as attr, l as store_get, t as attr_class } from "../../chunks/server2.js";
import "../../chunks/utils.js";
import { t as afterNavigate } from "../../chunks/navigation.js";
import "../../chunks/index-server.js";
import { t as page } from "../../chunks/state.js";
import { c as toStore, s as theme } from "../../chunks/config.js";
import { t as auth } from "../../chunks/auth.js";
import "../../chunks/api.js";
// src/routes/+layout.svelte
function _layout($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var $$store_subs;
		const routePath = toStore(() => page.url.pathname);
		let username = "";
		let password = "";
		let isPublicRoute = false;
		let currentPath = "";
		let homeActive = false;
		let editorActive = false;
		let viewerActive = false;
		let templateBuilderActive = false;
		let cmsActive = false;
		let bulkImportActive = false;
		let setupActive = false;
		let enquiriesActive = false;
		const PUBLIC_ROUTE_PREFIXES = ["/series", "/products"];
		afterNavigate(() => {});
		$: currentPath = store_get($$store_subs ??= {}, "$routePath", routePath);
		$: isPublicRoute = PUBLIC_ROUTE_PREFIXES.some((prefix) => currentPath === prefix || currentPath.startsWith(`${prefix}/`));
		$: homeActive = currentPath === "/";
		$: editorActive = currentPath === "/editor" || currentPath.startsWith("/editor/");
		$: viewerActive = currentPath === "/viewer" || currentPath.startsWith("/viewer/");
		$: templateBuilderActive = currentPath === "/template-builder" || currentPath.startsWith("/template-builder/");
		$: cmsActive = currentPath === "/cms" || currentPath.startsWith("/cms/");
		$: bulkImportActive = currentPath === "/bulk-actions" || currentPath.startsWith("/bulk-actions/");
		$: setupActive = currentPath === "/setup" || currentPath.startsWith("/setup/");
		$: enquiriesActive = currentPath === "/enquiries" || currentPath.startsWith("/enquiries/");
		$$renderer.push(`<div class="app-shell">`);
		if (isPublicRoute) {
			$$renderer.push(`<!--[0--><header class="public-topbar"><div class="public-nav app-frame"><a class="public-brand" href="/products" aria-label="Products home">Fan Graphs</a> <nav class="public-links" aria-label="Customer-facing navigation"><a href="/products">Products</a></nav> <button class="public-search-trigger" type="button" aria-label="Search products"><span aria-hidden="true">⌕</span> Search</button></div></header> <main class="app-frame py-0"><!--[-->`);
			slot($$renderer, $$props, "default", {}, null);
			$$renderer.push(`<!--]--></main> `);
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		} else if (!store_get($$store_subs ??= {}, "$auth", auth).ready) $$renderer.push(`<!--[1--><main class="app-frame py-5"><div class="d-flex justify-content-center"><div class="card shadow-sm" style="max-width: 420px; width: 100%;"><div class="card-body p-4 text-center"><h1 class="h4 mb-2">Internal Facing</h1> <p class="text-body-secondary mb-0">Checking your session...</p></div></div></div></main>`);
		else if (!store_get($$store_subs ??= {}, "$auth", auth).authenticated) {
			$$renderer.push(`<!--[2--><main class="app-frame py-5"><div class="d-flex justify-content-center"><div class="card shadow-sm" style="max-width: 420px; width: 100%;"><div class="card-body p-4"><div class="text-center mb-4"><h1 class="h4 mb-2">Internal Facing</h1> <p class="text-body-secondary mb-0">Enter the application password to continue.</p></div> <form class="vstack gap-3"><div><label class="form-label" for="app-username">Username</label> <input id="app-username" class="form-control" type="text"${attr("value", username)} autocomplete="username"/></div> <div><label class="form-label" for="app-password">Password</label> <input id="app-password" class="form-control" type="password"${attr("value", password)} autocomplete="current-password"/></div> `);
			if (store_get($$store_subs ??= {}, "$auth", auth).error) $$renderer.push(`<!--[0--><div class="alert alert-danger py-2 mb-0">${escape_html(store_get($$store_subs ??= {}, "$auth", auth).error)}</div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <div class="d-flex justify-content-between align-items-center gap-2"><button class="btn btn-outline-primary btn-sm" type="button">${escape_html(store_get($$store_subs ??= {}, "$theme", theme) === "dark" ? "Switch to Light" : "Switch to Dark")}</button> <button class="btn btn-primary" type="submit"${attr("disabled", store_get($$store_subs ??= {}, "$auth", auth).busy || true, true)}>${escape_html(store_get($$store_subs ??= {}, "$auth", auth).busy ? "Signing In..." : "Sign In")}</button></div></form></div></div></div></main>`);
		} else {
			$$renderer.push(`<!--[-1--><header class="topbar navbar navbar-expand-lg"><div class="container-fluid app-frame px-0 d-flex align-items-center gap-3 flex-wrap justify-content-center"><div class="topbar-brand navbar-brand mb-0 text-center text-lg-start"><div><p class="small text-uppercase text-body-secondary fw-semibold mb-1"><strong>Internal Facing</strong></p></div> <span class="small text-body-secondary">`);
			if (enquiriesActive) $$renderer.push(`<!--[0-->Enquiries`);
			else if (editorActive) $$renderer.push(`<!--[1-->Editor`);
			else if (viewerActive) $$renderer.push(`<!--[2-->Viewer`);
			else if (cmsActive || templateBuilderActive) $$renderer.push(`<!--[3-->CMS`);
			else if (setupActive) $$renderer.push(`<!--[4-->Setup`);
			else if (bulkImportActive) $$renderer.push(`<!--[5-->Bulk Actions`);
			else $$renderer.push(`<!--[-1-->Overview`);
			$$renderer.push(`<!--]--></span></div> <nav class="nav nav-underline justify-content-center mx-auto" aria-label="Primary"><a${attr_class(`nav-link ${homeActive ? "active text-body fw-medium" : "text-body-secondary"}`)} href="/"${attr("aria-current", homeActive ? "page" : void 0)}>Home</a> <a${attr_class(`nav-link ${enquiriesActive ? "active text-body fw-medium" : "text-body-secondary"}`)} href="/enquiries"${attr("aria-current", enquiriesActive ? "page" : void 0)}>Enquiries</a> <a${attr_class(`nav-link ${editorActive ? "active text-body fw-medium" : "text-body-secondary"}`)} href="/editor"${attr("aria-current", editorActive ? "page" : void 0)}>Editor</a> <a${attr_class(`nav-link ${viewerActive ? "active text-body fw-medium" : "text-body-secondary"}`)} href="/viewer"${attr("aria-current", viewerActive ? "page" : void 0)}>Viewer</a> <a${attr_class(`nav-link ${cmsActive || templateBuilderActive ? "active text-body fw-medium" : "text-body-secondary"}`)} href="/cms"${attr("aria-current", cmsActive || templateBuilderActive ? "page" : void 0)}>CMS</a> `);
			if (store_get($$store_subs ??= {}, "$auth", auth).authenticated) $$renderer.push(`<!--[0--><a${attr_class(`nav-link ${bulkImportActive ? "active text-body fw-medium" : "text-body-secondary"}`)} href="/bulk-actions"${attr("aria-current", bulkImportActive ? "page" : void 0)}>Bulk Actions</a>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <a${attr_class(`nav-link ${setupActive ? "active text-body fw-medium" : "text-body-secondary"}`)} href="/setup"${attr("aria-current", setupActive ? "page" : void 0)}>Setup</a></nav> <div class="d-flex align-items-center gap-2"><span class="small text-body-secondary d-none d-lg-inline">Signed in as ${escape_html(store_get($$store_subs ??= {}, "$auth", auth).username)}</span> <button class="btn btn-outline-primary btn-sm" type="button">${escape_html(store_get($$store_subs ??= {}, "$theme", theme) === "dark" ? "Switch to Light" : "Switch to Dark")}</button> <button class="btn btn-outline-secondary btn-sm" type="button">Sign Out</button></div></div></header> <main class="app-frame py-3"><!--[-->`);
			slot($$renderer, $$props, "default", {}, null);
			$$renderer.push(`<!--]--></main>`);
		}
		$$renderer.push(`<!--]--></div>`);
		if ($$store_subs) unsubscribe_stores($$store_subs);
	});
}
export { _layout as default };

//# sourceMappingURL=_layout.svelte.js.map