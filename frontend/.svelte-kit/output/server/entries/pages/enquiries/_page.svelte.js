import { _ as escape_html, a as ensure_array_like, h as attr, o as head, r as bind_props, t as attr_class } from "../../../chunks/server2.js";
import { i as fallback } from "../../../chunks/utils.js";
import { t as ManagePageShell } from "../../../chunks/ManagePageShell.js";
import "../../../chunks/api.js";
// src/routes/enquiries/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let records, filteredRecords, totals;
		let data = fallback($$props["data"], () => ({}), true);
		let statusFilter = "all";
		let requestTypeFilter = "all";
		let searchQuery = "";
		let savingId = null;
		let deletingId = null;
		const requestPathMeta = {
			standard: {
				label: "Enquire about this item",
				badge: "text-bg-success",
				description: "Selected item"
			},
			tailored: {
				label: "Tailored product",
				badge: "text-bg-warning",
				description: "Custom specification"
			},
			unsure: {
				label: "Not sure yet",
				badge: "text-bg-info",
				description: "General enquiry"
			}
		};
		function formatDate(value) {
			if (!value) return "—";
			const parsed = new Date(value);
			return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleString();
		}
		function getRequestPathMeta(value) {
			return requestPathMeta[value] || {
				label: value || "Unknown",
				badge: "text-bg-secondary",
				description: "Unmapped path"
			};
		}
		function helperDetailLabel(key) {
			return {
				thing: "Looking for",
				room_size: "Room or space size",
				three_phase: "Three-phase power",
				constraints: "Constraints or preferences"
			}[key] || key.replaceAll("_", " ");
		}
		function filterRecords(records) {
			const needle = searchQuery.trim().toLowerCase();
			return (records || []).filter((record) => {
				if (needle) {
					if (![
						record.name,
						record.company,
						record.email,
						record.phone,
						record.page_card_title,
						record.page_title,
						record.page_type,
						record.request_type,
						record.status,
						record.email_status,
						record.acknowledgement_email_status,
						record.verification_status,
						record.page_url,
						record.short_notes,
						record.details,
						JSON.stringify(record.context_json?.enquiry_workflow || {})
					].filter(Boolean).join(" ").toLowerCase().includes(needle)) return false;
				}
				return true;
			});
		}
		$: records = Array.isArray(data.quoteRequests) ? data.quoteRequests : [];
		$: filteredRecords = filterRecords(records);
		$: totals = {
			all: records.length,
			sent: records.filter((record) => record.email_status === "sent").length,
			failed: records.filter((record) => record.email_status === "failed").length,
			verified: records.filter((record) => record.verification_status === "passed").length
		};
		head("1i9pvdi", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Enquiries — Internal Facing</title>`);
			});
		});
		ManagePageShell($$renderer, {
			eyebrow: "Customer enquiries",
			title: "Enquiries",
			description: "Review enquiry requests captured from the public site, including verification and email delivery status.",
			children: ($$renderer) => {
				$$renderer.push(`<div class="row g-3 mb-4"><div class="col-12 col-md-3"><div class="card shadow-sm h-100"><div class="card-body"><div class="small text-body-secondary text-uppercase fw-semibold mb-1">Total</div> <div class="h3 mb-0">${escape_html(totals.all)}</div></div></div></div> <div class="col-12 col-md-3"><div class="card shadow-sm h-100"><div class="card-body"><div class="small text-body-secondary text-uppercase fw-semibold mb-1">Email sent</div> <div class="h3 mb-0">${escape_html(totals.sent)}</div></div></div></div> <div class="col-12 col-md-3"><div class="card shadow-sm h-100"><div class="card-body"><div class="small text-body-secondary text-uppercase fw-semibold mb-1">Email failed</div> <div class="h3 mb-0">${escape_html(totals.failed)}</div></div></div></div> <div class="col-12 col-md-3"><div class="card shadow-sm h-100"><div class="card-body"><div class="small text-body-secondary text-uppercase fw-semibold mb-1">Verified</div> <div class="h3 mb-0">${escape_html(totals.verified)}</div></div></div></div></div> <div class="card shadow-sm mb-4"><div class="card-body"><div class="row g-3 align-items-end"><div class="col-md-6"><label class="form-label" for="quote-request-search">Search</label> <input id="quote-request-search" class="form-control" type="search"${attr("value", searchQuery)} placeholder="Name, email, product, page, note..."/></div> <div class="col-md-3"><label class="form-label" for="quote-request-status">Workflow status</label> `);
				$$renderer.select({
					id: "quote-request-status",
					class: "form-select",
					value: statusFilter
				}, ($$renderer) => {
					$$renderer.option({ value: "all" }, ($$renderer) => {
						$$renderer.push(`All statuses`);
					});
					$$renderer.option({ value: "new" }, ($$renderer) => {
						$$renderer.push(`New`);
					});
					$$renderer.option({ value: "quoted" }, ($$renderer) => {
						$$renderer.push(`Quoted`);
					});
					$$renderer.option({ value: "closed" }, ($$renderer) => {
						$$renderer.push(`Closed`);
					});
				});
				$$renderer.push(`</div> <div class="col-md-3"><label class="form-label" for="quote-request-type">Request path</label> `);
				$$renderer.select({
					id: "quote-request-type",
					class: "form-select",
					value: requestTypeFilter
				}, ($$renderer) => {
					$$renderer.option({ value: "all" }, ($$renderer) => {
						$$renderer.push(`All request types`);
					});
					$$renderer.option({ value: "standard" }, ($$renderer) => {
						$$renderer.push(`Enquire about this item`);
					});
					$$renderer.option({ value: "tailored" }, ($$renderer) => {
						$$renderer.push(`Tailored product`);
					});
					$$renderer.option({ value: "unsure" }, ($$renderer) => {
						$$renderer.push(`Not sure yet`);
					});
				});
				$$renderer.push(`</div></div></div></div> `);
				$$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> <div class="enquiries-results"><div class="d-flex justify-content-between align-items-center mb-3 px-1"><div class="fw-semibold">${escape_html(filteredRecords.length)} ${escape_html(filteredRecords.length === 1 ? "enquiry" : "enquiries")}</div> <div class="small text-body-secondary">Newest first</div></div> `);
				if (filteredRecords.length) {
					$$renderer.push(`<!--[0--><!--[-->`);
					const each_array = ensure_array_like(filteredRecords);
					for (let $$index_2 = 0, $$length = each_array.length; $$index_2 < $$length; $$index_2++) {
						let record = each_array[$$index_2];
						$$renderer.push(`<article class="card shadow-sm enquiry-card mb-3"><div class="card-body p-4"><div class="d-flex flex-wrap gap-2 justify-content-between align-items-start mb-3"><div><div class="small text-body-secondary">Received ${escape_html(formatDate(record.created_at))}</div> <h2 class="h5 mb-1">${escape_html(record.name)}</h2> <div class="text-body-secondary">${escape_html(record.company || "No company provided")}</div></div> <div class="d-flex align-items-center gap-2"><span${attr_class(`badge ${getRequestPathMeta(record.request_type).badge}`, "svelte-1i9pvdi")}>${escape_html(getRequestPathMeta(record.request_type).label)}</span> `);
						$$renderer.select({
							class: "form-select form-select-sm enquiry-card__status",
							value: record.status,
							disabled: savingId === record.id,
							"aria-label": "Enquiry status"
						}, ($$renderer) => {
							$$renderer.option({ value: "new" }, ($$renderer) => {
								$$renderer.push(`New`);
							});
							$$renderer.option({ value: "quoted" }, ($$renderer) => {
								$$renderer.push(`Quoted`);
							});
							$$renderer.option({ value: "closed" }, ($$renderer) => {
								$$renderer.push(`Closed`);
							});
						}, "svelte-1i9pvdi");
						$$renderer.push(`</div></div> <div class="enquiry-card__grid svelte-1i9pvdi"><section><div class="enquiry-card__label svelte-1i9pvdi">Contact</div><a${attr("href", `mailto:${record.email}`)}>${escape_html(record.email)}</a>`);
						if (record.phone) $$renderer.push(`<!--[0--><div>${escape_html(record.phone)}</div>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></section> <section><div class="enquiry-card__label svelte-1i9pvdi">Catalogue context</div><div class="fw-semibold">${escape_html(record.page_card_title || record.page_title || "Unknown page")}</div>`);
						if (record.context_json?.product?.model) $$renderer.push(`<!--[0--><div class="small text-body-secondary">Product: ${escape_html(record.context_json.product.model)}</div>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]-->`);
						if (record.context_json?.series?.name) $$renderer.push(`<!--[0--><div class="small text-body-secondary">Series: ${escape_html(record.context_json.series.name)}</div>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></section> <section><div class="enquiry-card__label svelte-1i9pvdi">Delivery</div><div>Team email <span${attr_class(`badge ${record.email_status === "sent" ? "text-bg-success" : record.email_status === "failed" ? "text-bg-danger" : "text-bg-secondary"}`, "svelte-1i9pvdi")}>${escape_html(record.email_status)}</span></div><div class="mt-1">Customer copy <span${attr_class(`badge ${record.acknowledgement_email_status === "sent" ? "text-bg-success" : record.acknowledgement_email_status === "failed" ? "text-bg-danger" : "text-bg-secondary"}`, "svelte-1i9pvdi")}>${escape_html(record.acknowledgement_email_status || "not sent")}</span></div></section></div> <details class="mt-3"><summary>View enquiry details</summary><div class="enquiry-card__details mt-3 svelte-1i9pvdi"><div><strong>Selected stream:</strong> ${escape_html(getRequestPathMeta(record.request_type).label)}</div><div><strong>Selected attributes:</strong> ${escape_html((record.attributes || []).join(", ") || "None")}</div>`);
						if (record.context_json?.enquiry_workflow?.performance_target?.airflow != null) $$renderer.push(`<!--[0--><div>Airflow target: ${escape_html(record.context_json.enquiry_workflow.performance_target.airflow)}</div>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]-->`);
						if (record.context_json?.enquiry_workflow?.performance_target?.pressure != null) $$renderer.push(`<!--[0--><div>Pressure target: ${escape_html(record.context_json.enquiry_workflow.performance_target.pressure)}</div>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--><!--[-->`);
						const each_array_1 = ensure_array_like(Object.values(record.context_json?.tailored_requirements || {}));
						for (let $$index = 0, $$length = each_array_1.length; $$index < $$length; $$index++) {
							let requirement = each_array_1[$$index];
							$$renderer.push(`<div>${escape_html(requirement.label)}: ${escape_html(requirement.value)}</div>`);
						}
						$$renderer.push(`<!--]--><!--[-->`);
						const each_array_2 = ensure_array_like(Object.entries(record.context_json?.help_me_choose || {}));
						for (let $$index_1 = 0, $$length = each_array_2.length; $$index_1 < $$length; $$index_1++) {
							let [key, value] = each_array_2[$$index_1];
							$$renderer.push(`<div>${escape_html(helperDetailLabel(key))}: ${escape_html(value)}</div>`);
						}
						$$renderer.push(`<!--]-->`);
						if (record.graph_image_url) $$renderer.push(`<!--[0--><figure class="enquiry-card__graph svelte-1i9pvdi"><figcaption class="enquiry-card__label svelte-1i9pvdi">Submitted performance graph</figcaption><img${attr("src", record.graph_image_url)} alt="Submitted performance graph with selected duty point" class="svelte-1i9pvdi"/></figure>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--><div class="enquiry-card__notes svelte-1i9pvdi"><strong class="svelte-1i9pvdi">Additional notes</strong><div style="white-space:pre-wrap">${escape_html(record.short_notes || record.details || "No notes provided")}</div></div></div></details> <div class="d-flex justify-content-between align-items-center mt-3 pt-3 border-top"><span${attr_class(`badge ${record.verification_status === "passed" ? "text-bg-success" : "text-bg-secondary"}`, "svelte-1i9pvdi")}>Verification: ${escape_html(record.verification_status)}</span><button class="btn btn-outline-danger btn-sm" type="button"${attr("disabled", deletingId === record.id, true)}>${escape_html(deletingId === record.id ? "Deleting..." : "Delete")}</button></div></div></article>`);
					}
					$$renderer.push(`<!--]-->`);
				} else $$renderer.push(`<!--[-1--><div class="card shadow-sm"><div class="card-body text-center text-body-secondary py-5">No enquiry records match the current filters.</div></div>`);
				$$renderer.push(`<!--]--></div>`);
			},
			$$slots: { default: true }
		});
		bind_props($$props, { data });
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map