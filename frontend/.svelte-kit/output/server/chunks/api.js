import { t as API_BASE } from "./config.js";
// src/lib/api.js
function url(path) {
	return `${API_BASE}${path}`;
}
var csrfToken = "";
async function ensureCsrfToken(fetchImpl, force = false) {
	if (csrfToken && !force) return;
	const response = await fetchImpl(url("/auth/session"), { credentials: "include" });
	if (response.ok) csrfToken = (await response.json())?.csrf_token || "";
}
async function apiFetch(path, options = {}, fetchImpl = fetch) {
	const method = String(options.method || "GET").toUpperCase();
	if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS" && !path.endsWith("/auth/session")) await ensureCsrfToken(fetchImpl);
	const headers = new Headers(options.headers || {});
	if (!headers.has("Accept")) headers.set("Accept", "application/json");
	if (csrfToken && method !== "GET" && method !== "HEAD" && method !== "OPTIONS") headers.set("X-CSRF-Token", csrfToken);
	let response = await fetchImpl(url(path), {
		...options,
		credentials: "include",
		headers
	});
	if (response.status === 403 && method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
		let detail = "";
		try {
			detail = (await response.clone().json())?.detail || "";
		} catch {
			detail = "";
		}
		if (detail === "CSRF validation failed.") {
			csrfToken = "";
			await ensureCsrfToken(fetchImpl, true);
			if (csrfToken) headers.set("X-CSRF-Token", csrfToken);
			response = await fetchImpl(url(path), {
				...options,
				credentials: "include",
				headers
			});
		}
	}
	if (!response.ok) {
		const contentType = response.headers.get("content-type") || "";
		const rawText = await response.text();
		const fallbackMessage = "The request could not be completed. Please try again.";
		let message = "";
		if (contentType.includes("application/json")) try {
			const payload = JSON.parse(rawText);
			if (typeof payload?.detail === "string") message = payload.detail;
			else if (Array.isArray(payload?.detail)) message = payload.detail.map((item) => {
				const location = Array.isArray(item?.loc) ? item.loc.filter(Boolean).join(".") : "";
				return `${location ? `${location}: ` : ""}${item?.msg || "Invalid value"}`;
			}).join("; ");
			else if (typeof payload?.message === "string") message = payload.message;
		} catch {
			message = "";
		}
		else if (!contentType.includes("text/html")) message = rawText;
		message = String(message || fallbackMessage).trim();
		if (/<\/?[a-z][^>]*>/i.test(message)) message = fallbackMessage;
		const error = new Error(message.slice(0, 500));
		error.status = response.status;
		throw error;
	}
	return response;
}
async function getAuthSession() {
	const payload = await (await apiFetch("/auth/session")).json();
	csrfToken = payload?.csrf_token || csrfToken;
	return payload;
}
async function login(username, password) {
	csrfToken = "";
	const payload = await (await apiFetch("/auth/login", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			username,
			password
		})
	})).json();
	csrfToken = payload?.csrf_token || csrfToken;
	return payload;
}
async function logout() {
	const payload = await (await apiFetch("/auth/logout", { method: "POST" })).json();
	csrfToken = payload?.csrf_token || "";
	return payload;
}
async function getProducts(params = {}) {
	const sp = new URLSearchParams(params).toString();
	return (await apiFetch("/products" + (sp ? "?" + sp : ""))).json();
}
async function getProductSelectorOptions(params = {}) {
	const sp = new URLSearchParams(params).toString();
	return (await apiFetch("/products/selector" + (sp ? "?" + sp : ""))).json();
}
async function getProductTypes() {
	return (await apiFetch("/product-types")).json();
}
async function getProductTypePdfContext(id) {
	return (await apiFetch(`/product-types/${id}/pdf-context`)).json();
}
async function getTemplates() {
	return (await apiFetch("/templates")).json();
}
async function getCmsPages() {
	return (await apiFetch("/cms/pages")).json();
}
async function getCmsNavigation() {
	return (await apiFetch("/cms/navigation")).json();
}
async function getSeries(params = {}) {
	const sp = new URLSearchParams(params).toString();
	return (await apiFetch("/series" + (sp ? "?" + sp : ""))).json();
}
async function getQuoteRequestNotificationSettings() {
	return (await apiFetch("/settings/quote-request-notifications")).json();
}
async function getSmtpSettings() {
	return (await apiFetch("/settings/smtp")).json();
}
async function getSeriesById(id) {
	return (await apiFetch(`/series/${encodeURIComponent(String(id))}`)).json();
}
async function getPublicSeries(seriesIdentifier, fetchImpl = fetch) {
	return (await apiFetch(`/public/series/${encodeURIComponent(seriesIdentifier)}`, {}, fetchImpl)).json();
}
async function getPublicProductTypes(fetchImpl = fetch) {
	return (await apiFetch("/public/product-types", {}, fetchImpl)).json();
}
async function getPublicProducts(params = {}, fetchImpl = fetch) {
	const sp = new URLSearchParams(params).toString();
	return (await apiFetch("/public/products" + (sp ? `?${sp}` : ""), {}, fetchImpl)).json();
}
async function getPublicProduct(productIdentifier, fetchImpl = fetch) {
	return (await apiFetch(`/public/products/${encodeURIComponent(productIdentifier)}`, {}, fetchImpl)).json();
}
async function uploadSeriesImages(seriesId, files) {
	const formData = new FormData();
	for (const file of files) formData.append("files", file);
	return (await apiFetch(`/series/${seriesId}/series-images`, {
		method: "POST",
		body: formData
	})).json();
}
async function reorderSeriesImages(seriesId, imageIds) {
	return (await apiFetch(`/series/${seriesId}/series-images/reorder`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ image_ids: imageIds })
	})).json();
}
async function deleteSeriesImage(seriesId, imageId) {
	return (await apiFetch(`/series/${seriesId}/series-images/${imageId}`, { method: "DELETE" })).json();
}
function associatedDocumentsPath(ownerType, ownerId, documentId = "") {
	return `/${{
		product: "products",
		product_type: "product-types",
		series: "series"
	}[ownerType] || ownerType}/${ownerId}/documents${documentId ? `/${documentId}` : ""}`;
}
async function getAssociatedDocuments(ownerType, ownerId) {
	return (await apiFetch(associatedDocumentsPath(ownerType, ownerId))).json();
}
async function getProduct(id) {
	return (await apiFetch(`/products/${id}`)).json();
}
async function updateProduct(id, body) {
	return (await apiFetch(`/products/${id}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body)
	})).json();
}
async function getRpmLines(productId) {
	return (await apiFetch(`/products/${productId}/rpm-lines`)).json();
}
async function getRpmPoints(productId) {
	return (await apiFetch(`/products/${productId}/rpm-points`)).json();
}
async function getEfficiencyPoints(productId) {
	return (await apiFetch(`/products/${productId}/efficiency-points`)).json();
}
async function refreshGraphImage(productId) {
	return (await apiFetch(`/products/${productId}/graph-image/refresh`, { method: "POST" })).json();
}
async function startRefreshProductPdfJob(productId) {
	return (await apiFetch(`/maintenance/jobs/products/${productId}/pdf/refresh`, { method: "POST" })).json();
}
async function getProductChartData(productId) {
	const [rpmLines, rpmPoints, efficiencyPoints] = await Promise.all([
		getRpmLines(productId),
		getRpmPoints(productId),
		getEfficiencyPoints(productId)
	]);
	return {
		rpmLines,
		rpmPoints,
		efficiencyPoints
	};
}
async function uploadProductImages(productId, files) {
	const formData = new FormData();
	for (const file of files) formData.append("files", file);
	return (await apiFetch(`/products/${productId}/product-images`, {
		method: "POST",
		body: formData
	})).json();
}
async function reorderProductImages(productId, imageIds) {
	return (await apiFetch(`/products/${productId}/product-images/reorder`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ image_ids: imageIds })
	})).json();
}
async function deleteProductImage(productId, imageId) {
	return (await apiFetch(`/products/${productId}/product-images/${imageId}`, { method: "DELETE" })).json();
}
async function startRegenerateEverythingJob() {
	return (await apiFetch("/maintenance/jobs/regenerate-everything", { method: "POST" })).json();
}
async function startDeleteAllGraphImagesJob() {
	return (await apiFetch("/maintenance/jobs/graph-images/clear", { method: "POST" })).json();
}
async function listFileManagerEntries(rootName, path = "") {
	const sp = new URLSearchParams();
	if (path) sp.set("path", path);
	return (await apiFetch(`/file-manager/${rootName}` + (sp.toString() ? `?${sp.toString()}` : ""))).json();
}
async function getMaintenanceJob(jobId) {
	return (await apiFetch(`/maintenance/jobs/${jobId}`)).json();
}
async function getRegenerationOverview() {
	return (await apiFetch("/maintenance/regeneration/overview")).json();
}
async function cancelMaintenanceJob(jobId) {
	return (await apiFetch(`/maintenance/jobs/${jobId}/cancel`, { method: "POST" })).json();
}
async function downloadMaintenanceJobFile(jobId) {
	const r = await apiFetch(`/maintenance/jobs/${jobId}/download`);
	return {
		blob: await r.blob(),
		filename: (r.headers.get("content-disposition") || "").match(/filename=\"?([^\";]+)\"?/i)?.[1] || "internal_facing_backup.zip"
	};
}
async function getUsers() {
	return (await apiFetch("/users")).json();
}
export { listFileManagerEntries as A, uploadProductImages as B, getRpmLines as C, getSmtpSettings as D, getSeriesById as E, reorderSeriesImages as F, startDeleteAllGraphImagesJob as I, startRefreshProductPdfJob as L, logout as M, refreshGraphImage as N, getTemplates as O, reorderProductImages as P, startRegenerateEverythingJob as R, getRegenerationOverview as S, getSeries as T, uploadSeriesImages as V, getPublicProduct as _, getAssociatedDocuments as a, getPublicSeries as b, getCmsPages as c, getProduct as d, getProductChartData as f, getProducts as g, getProductTypes as h, downloadMaintenanceJobFile as i, login as j, getUsers as k, getEfficiencyPoints as l, getProductTypePdfContext as m, deleteProductImage as n, getAuthSession as o, getProductSelectorOptions as p, deleteSeriesImage as r, getCmsNavigation as s, cancelMaintenanceJob as t, getMaintenanceJob as u, getPublicProductTypes as v, getRpmPoints as w, getQuoteRequestNotificationSettings as x, getPublicProducts as y, updateProduct as z };

//# sourceMappingURL=api.js.map