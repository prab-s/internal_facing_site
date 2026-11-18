import { o as head } from "../../chunks/server2.js";
import "../../chunks/navigation.js";
// src/routes/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		head("1uha8ag", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Internal Facing</title>`);
			});
		});
		$$renderer.push(`<div class="mb-3"><div class="col-12 col-xxl-8"><p class="small text-uppercase text-body-secondary fw-semibold mb-1">Overview</p> <h1 class="h2 mb-2">Internal product data, records, and graph comparison in one place.</h1> <p class="text-body-secondary">Use the workspace to maintain product records, edit graph data, review key product details, and check visual outputs before they go customer-facing.</p></div></div> <div class="row g-3"><div class="col-12 col-lg-6"><div class="card shadow-sm h-100"><div class="card-body d-flex flex-column gap-2 bg-body-secondary bg-opacity-10"><p class="small text-uppercase text-body-secondary fw-semibold mb-1">Hierarchy Workspace</p> <h2 class="h4">Editor</h2> <p>Work through product types, series, and products in one accordion-based editor. Manage templates, descriptions, grouped specifications, images, and asset generation from a single surface.</p> <button class="btn btn-primary align-self-start" type="button">Open Editor</button></div></div></div> <div class="col-12 col-lg-6"><div class="card shadow-sm h-100"><div class="card-body d-flex flex-column gap-2 bg-body-secondary bg-opacity-10"><p class="small text-uppercase text-body-secondary fw-semibold mb-1">Read-Only Review</p> <h2 class="h4">Viewer</h2> <p>Review the same hierarchy in a tidier read-only surface, inspect images and grouped specifications, and trigger graph/PDF generation without dropping into edit mode.</p> <button class="btn btn-primary align-self-start" type="button">Open Viewer</button></div></div></div></div> <div class="row g-3 mt-0"><div class="col-12 col-lg-6"><div class="card shadow-sm h-100"><div class="card-body d-flex flex-column gap-2 bg-body-secondary bg-opacity-10"><p class="small text-uppercase text-body-secondary fw-semibold mb-1">Account &amp; Admin</p> <h2 class="h4">Setup</h2> <p>Manage your password and, for admins, user accounts and access to the internal application.</p> <button class="btn btn-primary align-self-start" type="button">Open Setup</button></div></div></div> <div class="col-12 col-lg-6"><div class="card shadow-sm h-100"><div class="card-body d-flex flex-column gap-2 bg-body-secondary bg-opacity-10"><p class="small text-uppercase text-body-secondary fw-semibold mb-1">Public Site Content</p> <h2 class="h4">CMS</h2> <p>Edit the About us, Contact, Engineering services, Past projects, and Enquiries modal content from one focused page editor.</p> <button class="btn btn-primary align-self-start" type="button">Open CMS</button></div></div></div></div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map