import { _ as escape_html, a as ensure_array_like, g as clsx, h as attr, n as attr_style, o as head, r as bind_props, t as attr_class } from "../../../chunks/server2.js";
import { i as fallback } from "../../../chunks/utils.js";
import "../../../chunks/navigation.js";
import { t as createEventDispatcher } from "../../../chunks/index-server.js";
import { t as RichTextEditor } from "../../../chunks/RichTextEditor.js";
import "../../../chunks/api.js";
// src/lib/editor/BackgroundControls.svelte
function BackgroundControls($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let value = fallback($$props["value"], () => ({}), true);
		let label = fallback($$props["label"], "Background");
		let compact = fallback($$props["compact"], false);
		createEventDispatcher();
		const fallbackColor = "#ffffff";
		const fallbackGradientColor = "#732323";
		let open = false;
		if (compact) {
			$$renderer.push(`<!--[0--><div class="background-toolbar-action svelte-5igxar"><button class="btn btn-sm btn-outline-secondary background-toolbar-button svelte-5igxar" type="button"${attr("aria-expanded", open)} aria-haspopup="dialog"><span class="background-toolbar-swatch svelte-5igxar"${attr_style(`background:${value.backgroundColor || "linear-gradient(135deg,#fff,#732323)"}`)} aria-hidden="true"></span> Background</button> `);
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <div class="background-metadata svelte-5igxar"><input class="form-control form-control-sm"${attr("value", value.badge || "")} placeholder="Optional badge"${attr("aria-label", `${label} badge`)}/> <input class="form-control form-control-sm"${attr("value", value.imageAlt || "")} placeholder="Image alt text"${attr("aria-label", `${label} image alt text`)}/></div></div>`);
		} else {
			$$renderer.push(`<!--[-1--><div class="background-controls svelte-5igxar"><div class="background-controls__heading svelte-5igxar"><div><strong class="svelte-5igxar">${escape_html(label)}</strong> <span class="svelte-5igxar">Choose a solid colour or a gradient.</span></div> `);
			if (value.backgroundColor) $$renderer.push(`<!--[0--><span class="background-controls__swatch svelte-5igxar"${attr_style(`background:${value.backgroundColor}`)} aria-hidden="true"></span>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div> <div class="background-controls__grid svelte-5igxar"><div class="background-controls__field background-controls__field--colour svelte-5igxar"><label${attr("for", `${label.replaceAll(" ", "-").toLowerCase()}-colour`)} class="svelte-5igxar">Colour</label> <div class="background-controls__colour-input svelte-5igxar"><input${attr("id", `${label.replaceAll(" ", "-").toLowerCase()}-colour`)} class="form-control form-control-color svelte-5igxar" type="color"${attr("value", value.backgroundColor || fallbackColor)}${attr("aria-label", `${label} colour`)}/> <input class="form-control form-control-sm" type="text"${attr("value", value.backgroundColor || "")} placeholder="#ffffff"${attr("aria-label", `${label} colour value`)}/></div></div> <div class="background-controls__field svelte-5igxar"><label${attr("for", `${label.replaceAll(" ", "-").toLowerCase()}-opacity`)} class="svelte-5igxar">Opacity <output class="svelte-5igxar">${escape_html(Math.round((value.backgroundOpacity ?? 1) * 100))}%</output></label> <input${attr("id", `${label.replaceAll(" ", "-").toLowerCase()}-opacity`)} class="form-range" type="range" min="0" max="1" step="0.05"${attr("value", value.backgroundOpacity ?? 1)}${attr("aria-label", `${label} opacity`)}/></div></div> <label class="background-controls__toggle svelte-5igxar"><input class="form-check-input" type="checkbox"${attr("checked", value.gradientEnabled === true, true)}/> <span class="svelte-5igxar"><strong class="svelte-5igxar">Use a gradient</strong><small class="svelte-5igxar">Blend this colour into a second colour.</small></span></label> `);
			if (value.gradientEnabled) $$renderer.push(`<!--[0--><div class="background-controls__gradient svelte-5igxar"><div class="background-controls__field background-controls__field--colour svelte-5igxar"><label${attr("for", `${label.replaceAll(" ", "-").toLowerCase()}-gradient-colour`)} class="svelte-5igxar">Second colour</label> <div class="background-controls__colour-input svelte-5igxar"><input${attr("id", `${label.replaceAll(" ", "-").toLowerCase()}-gradient-colour`)} class="form-control form-control-color svelte-5igxar" type="color"${attr("value", value.gradientColor || fallbackGradientColor)}${attr("aria-label", `${label} second colour`)}/> <input class="form-control form-control-sm" type="text"${attr("value", value.gradientColor || "")} placeholder="#732323"${attr("aria-label", `${label} second colour value`)}/></div></div> <div class="background-controls__field svelte-5igxar"><label${attr("for", `${label.replaceAll(" ", "-").toLowerCase()}-gradient-angle`)} class="svelte-5igxar">Angle <output class="svelte-5igxar">${escape_html(value.gradientAngle || 90)}°</output></label> <input${attr("id", `${label.replaceAll(" ", "-").toLowerCase()}-gradient-angle`)} class="form-control form-control-sm" type="number" min="0" max="360"${attr("value", value.gradientAngle || 90)}/></div></div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div>`);
		}
		$$renderer.push(`<!--]-->`);
		bind_props($$props, {
			value,
			label,
			compact
		});
	});
}
// src/lib/editor/ActionEditor.svelte
function ActionEditor($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let action;
		let value = fallback($$props["value"], null);
		let label = fallback($$props["label"], "Action");
		let compact = fallback($$props["compact"], false);
		createEventDispatcher();
		const actionTypes = [
			{
				value: "none",
				label: "No action"
			},
			{
				value: "page",
				label: "Open CMS page"
			},
			{
				value: "modal",
				label: "Open modal"
			},
			{
				value: "external_url",
				label: "Open external URL"
			},
			{
				value: "email",
				label: "Email address"
			},
			{
				value: "event",
				label: "Dispatch event"
			}
		];
		$: action = {
			type: "none",
			...value || {}
		};
		$$renderer.push(`<div${attr_class("action-editor svelte-40nju0", void 0, { "action-editor-compact": compact })}><label class="form-label svelte-40nju0"${attr("for", `${label.replace(/[^a-z0-9]/gi, "-").toLowerCase()}-type`)}>${escape_html(label)}</label> `);
		$$renderer.select({
			id: `${label.replace(/[^a-z0-9]/gi, "-").toLowerCase()}-type`,
			class: "form-select form-select-sm",
			value: action.type
		}, ($$renderer) => {
			$$renderer.push(`<!--[-->`);
			const each_array = ensure_array_like(actionTypes);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let type = each_array[$$index];
				$$renderer.option({ value: type.value }, ($$renderer) => {
					$$renderer.push(`${escape_html(type.label)}`);
				});
			}
			$$renderer.push(`<!--]-->`);
		});
		$$renderer.push(` `);
		if (action.type === "page") $$renderer.push(`<!--[0--><input class="form-control form-control-sm mt-2"${attr("value", action.target || "")} placeholder="/page-slug"${attr("aria-label", `${label} page path`)}/>`);
		else if (action.type === "modal") {
			$$renderer.push("<!--[1-->");
			$$renderer.select({
				class: "form-select form-select-sm mt-2",
				value: action.target || "quoteRequestModal",
				"aria-label": `${label} modal`
			}, ($$renderer) => {
				$$renderer.option({ value: "quoteRequestModal" }, ($$renderer) => {
					$$renderer.push(`Enquiries modal`);
				});
			});
			$$renderer.push(` `);
			$$renderer.select({
				class: "form-select form-select-sm mt-2",
				value: action.defaultType || "",
				"aria-label": `${label} enquiry type`
			}, ($$renderer) => {
				$$renderer.option({ value: "" }, ($$renderer) => {
					$$renderer.push(`Default enquiry type`);
				});
				$$renderer.option({ value: "standard" }, ($$renderer) => {
					$$renderer.push(`Quote this item`);
				});
				$$renderer.option({ value: "tailored" }, ($$renderer) => {
					$$renderer.push(`Tailored product`);
				});
				$$renderer.option({ value: "unsure" }, ($$renderer) => {
					$$renderer.push(`Help me choose`);
				});
			});
			$$renderer.push(` <div class="action-context-fields mt-2 svelte-40nju0"><span class="small text-body-secondary">Pass through to enquiry</span><label class="svelte-40nju0"><input type="checkbox"${attr("checked", action.contextFields?.airflow !== false, true)}/> Airflow</label><label class="svelte-40nju0"><input type="checkbox"${attr("checked", action.contextFields?.pressure !== false, true)}/> Pressure</label></div>`);
		} else if (action.type === "external_url" || action.type === "email" || action.type === "event") $$renderer.push(`<!--[2--><input class="form-control form-control-sm mt-2"${attr("value", action.target || "")}${attr("placeholder", action.type === "event" ? "event-name" : action.type === "email" ? "mailto:team@example.com" : "https://example.com")}${attr("aria-label", `${label} target`)}/>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
		bind_props($$props, {
			value,
			label,
			compact
		});
	});
}
// src/lib/editor/SectionAppearanceControls.svelte
function SectionAppearanceControls($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let isCardGrid, isCarousel, isAccordion, sectionImageEnabled, cardImagesEnabled, canHaveImageSettings, hasActions;
		let value = fallback($$props["value"], () => ({}), true);
		createEventDispatcher();
		$: isCardGrid = value.type === "cards";
		$: isCarousel = value.type === "carousel";
		$: isAccordion = value.type === "accordion";
		$: sectionImageEnabled = value.type === "image-text" && (value.showImage === true || Boolean(value.image && value.showImage !== false));
		$: cardImagesEnabled = (isCardGrid || isCarousel) && (value.showCardImages === true || Boolean((value.cards || []).some((card) => card.image) && value.showCardImages !== false));
		$: canHaveImageSettings = sectionImageEnabled || cardImagesEnabled;
		$: hasActions = value.type === "cta" || Boolean(value.actionLabel || value.secondaryActionLabel || value.action || value.secondaryAction);
		$$renderer.push(`<div class="appearance-controls svelte-1ufmzqy"><section class="svelte-1ufmzqy"><h3 class="svelte-1ufmzqy">Layout and surface</h3> <div class="control-grid svelte-1ufmzqy"><label class="svelte-1ufmzqy">Section width`);
		$$renderer.select({
			class: "form-select form-select-sm",
			value: value.width || "auto"
		}, ($$renderer) => {
			$$renderer.option({ value: "auto" }, ($$renderer) => {
				$$renderer.push(`Auto`);
			});
			$$renderer.option({ value: "full" }, ($$renderer) => {
				$$renderer.push(`Full`);
			});
			$$renderer.option({ value: "half" }, ($$renderer) => {
				$$renderer.push(`Half`);
			});
			$$renderer.option({ value: "third" }, ($$renderer) => {
				$$renderer.push(`Third`);
			});
		});
		$$renderer.push(`</label> <label class="svelte-1ufmzqy">Style`);
		$$renderer.select({
			class: "form-select form-select-sm",
			value: value.surface || "card"
		}, ($$renderer) => {
			$$renderer.option({ value: "card" }, ($$renderer) => {
				$$renderer.push(`Card`);
			});
			$$renderer.option({ value: "plain" }, ($$renderer) => {
				$$renderer.push(`Plain`);
			});
		});
		$$renderer.push(`</label> <label class="svelte-1ufmzqy">Tone`);
		$$renderer.select({
			class: "form-select form-select-sm",
			value: value.tone || "default"
		}, ($$renderer) => {
			$$renderer.option({ value: "default" }, ($$renderer) => {
				$$renderer.push(`Default`);
			});
			$$renderer.option({ value: "soft" }, ($$renderer) => {
				$$renderer.push(`Soft`);
			});
			$$renderer.option({ value: "dark" }, ($$renderer) => {
				$$renderer.push(`Dark`);
			});
			$$renderer.option({ value: "brand" }, ($$renderer) => {
				$$renderer.push(`Brand`);
			});
		});
		$$renderer.push(`</label> <label class="svelte-1ufmzqy">Spacing`);
		$$renderer.select({
			class: "form-select form-select-sm",
			value: value.spacing || "md"
		}, ($$renderer) => {
			$$renderer.option({ value: "none" }, ($$renderer) => {
				$$renderer.push(`None`);
			});
			$$renderer.option({ value: "sm" }, ($$renderer) => {
				$$renderer.push(`Small`);
			});
			$$renderer.option({ value: "md" }, ($$renderer) => {
				$$renderer.push(`Medium`);
			});
			$$renderer.option({ value: "lg" }, ($$renderer) => {
				$$renderer.push(`Large`);
			});
		});
		$$renderer.push(`</label> <label class="svelte-1ufmzqy">Text alignment`);
		$$renderer.select({
			class: "form-select form-select-sm",
			value: value.textAlign || "start"
		}, ($$renderer) => {
			$$renderer.option({ value: "start" }, ($$renderer) => {
				$$renderer.push(`Left`);
			});
			$$renderer.option({ value: "center" }, ($$renderer) => {
				$$renderer.push(`Centre`);
			});
			$$renderer.option({ value: "end" }, ($$renderer) => {
				$$renderer.push(`Right`);
			});
		});
		$$renderer.push(`</label> <label class="svelte-1ufmzqy">Heading size`);
		$$renderer.select({
			class: "form-select form-select-sm",
			value: value.headingSize || "normal"
		}, ($$renderer) => {
			$$renderer.option({ value: "normal" }, ($$renderer) => {
				$$renderer.push(`Normal`);
			});
			$$renderer.option({ value: "display" }, ($$renderer) => {
				$$renderer.push(`Display`);
			});
		});
		$$renderer.push(`</label> <label class="svelte-1ufmzqy">Corner radius`);
		$$renderer.select({
			class: "form-select form-select-sm",
			value: value.radius || "lg"
		}, ($$renderer) => {
			$$renderer.option({ value: "none" }, ($$renderer) => {
				$$renderer.push(`None`);
			});
			$$renderer.option({ value: "sm" }, ($$renderer) => {
				$$renderer.push(`Small`);
			});
			$$renderer.option({ value: "lg" }, ($$renderer) => {
				$$renderer.push(`Large`);
			});
		});
		$$renderer.push(`</label> <label class="svelte-1ufmzqy">Shadow`);
		$$renderer.select({
			class: "form-select form-select-sm",
			value: value.shadow || "none"
		}, ($$renderer) => {
			$$renderer.option({ value: "none" }, ($$renderer) => {
				$$renderer.push(`None`);
			});
			$$renderer.option({ value: "sm" }, ($$renderer) => {
				$$renderer.push(`Small`);
			});
			$$renderer.option({ value: "lg" }, ($$renderer) => {
				$$renderer.push(`Large`);
			});
		});
		$$renderer.push(`</label></div> <label class="toggle svelte-1ufmzqy"><input type="checkbox"${attr("checked", value.border === true, true)} class="svelte-1ufmzqy"/> Show border</label></section> `);
		if (isCardGrid) {
			$$renderer.push(`<!--[0--><section class="svelte-1ufmzqy"><h3 class="svelte-1ufmzqy">Card grid</h3> <div class="control-grid svelte-1ufmzqy"><label class="svelte-1ufmzqy">Tablet columns`);
			$$renderer.select({
				class: "form-select form-select-sm",
				value: value.tabletColumns || 2
			}, ($$renderer) => {
				$$renderer.option({ value: "1" }, ($$renderer) => {
					$$renderer.push(`One`);
				});
				$$renderer.option({ value: "2" }, ($$renderer) => {
					$$renderer.push(`Two`);
				});
				$$renderer.option({ value: "3" }, ($$renderer) => {
					$$renderer.push(`Three`);
				});
				$$renderer.option({ value: "4" }, ($$renderer) => {
					$$renderer.push(`Four`);
				});
			});
			$$renderer.push(`</label> <label class="svelte-1ufmzqy">Card style`);
			$$renderer.select({
				class: "form-select form-select-sm",
				value: value.cardStyle || "raised"
			}, ($$renderer) => {
				$$renderer.option({ value: "raised" }, ($$renderer) => {
					$$renderer.push(`Raised`);
				});
				$$renderer.option({ value: "outline" }, ($$renderer) => {
					$$renderer.push(`Outline`);
				});
				$$renderer.option({ value: "minimal" }, ($$renderer) => {
					$$renderer.push(`Minimal`);
				});
			});
			$$renderer.push(`</label></div></section>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (isCardGrid || isCarousel) {
			$$renderer.push(`<!--[0--><section class="svelte-1ufmzqy"><h3 class="svelte-1ufmzqy">Card images</h3> <label class="toggle svelte-1ufmzqy"><input type="checkbox"${attr("checked", cardImagesEnabled, true)} class="svelte-1ufmzqy"/> Show images in ${escape_html(isCarousel ? "slides" : "cards")}</label> `);
			if (!cardImagesEnabled) $$renderer.push(`<!--[0--><p class="hint svelte-1ufmzqy">Turn this on to add an image URL to each ${escape_html(isCarousel ? "slide" : "card")}.</p>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></section>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (value.type === "image-text") {
			$$renderer.push(`<!--[0--><section class="svelte-1ufmzqy"><h3 class="svelte-1ufmzqy">Section image</h3> <label class="toggle svelte-1ufmzqy"><input type="checkbox"${attr("checked", sectionImageEnabled, true)} class="svelte-1ufmzqy"/> Include an image alongside the text</label> `);
			if (!sectionImageEnabled) $$renderer.push(`<!--[0--><p class="hint svelte-1ufmzqy">Turn this on to add and position an image. Your text-only section will remain unchanged until then.</p>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></section>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (canHaveImageSettings) {
			$$renderer.push(`<!--[0--><section class="svelte-1ufmzqy"><h3 class="svelte-1ufmzqy">${escape_html(sectionImageEnabled ? "Image display" : "Card images")}</h3> <div class="control-grid svelte-1ufmzqy"><label class="svelte-1ufmzqy">Image fit`);
			$$renderer.select({
				class: "form-select form-select-sm",
				value: value.imageFit || "cover"
			}, ($$renderer) => {
				$$renderer.option({ value: "cover" }, ($$renderer) => {
					$$renderer.push(`Crop to fill`);
				});
				$$renderer.option({ value: "contain" }, ($$renderer) => {
					$$renderer.push(`Fit whole image`);
				});
			});
			$$renderer.push(`</label> <label class="svelte-1ufmzqy">Image ratio`);
			$$renderer.select({
				class: "form-select form-select-sm",
				value: value.imageRatio || "square"
			}, ($$renderer) => {
				$$renderer.option({ value: "wide" }, ($$renderer) => {
					$$renderer.push(`Wide`);
				});
				$$renderer.option({ value: "square" }, ($$renderer) => {
					$$renderer.push(`Square`);
				});
				$$renderer.option({ value: "portrait" }, ($$renderer) => {
					$$renderer.push(`Portrait`);
				});
			});
			$$renderer.push(`</label> `);
			if (sectionImageEnabled) {
				$$renderer.push(`<!--[0--><label class="svelte-1ufmzqy">Image position`);
				$$renderer.select({
					class: "form-select form-select-sm",
					value: value.imagePosition || "right"
				}, ($$renderer) => {
					$$renderer.option({ value: "left" }, ($$renderer) => {
						$$renderer.push(`Left`);
					});
					$$renderer.option({ value: "right" }, ($$renderer) => {
						$$renderer.push(`Right`);
					});
				});
				$$renderer.push(`</label>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div> `);
			if (sectionImageEnabled) $$renderer.push(`<!--[0--><label class="svelte-1ufmzqy">Image alt text<input class="form-control form-control-sm"${attr("value", value.imageAlt || "")}/></label> <label class="svelte-1ufmzqy">Image caption<input class="form-control form-control-sm"${attr("value", value.imageCaption || "")}/></label>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></section>`);
		} else if (isCardGrid || isCarousel) $$renderer.push(`<!--[1--><p class="hint svelte-1ufmzqy">Add an image in the content editor to reveal its display settings.</p>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (isAccordion) {
			$$renderer.push(`<!--[0--><section class="svelte-1ufmzqy"><h3 class="svelte-1ufmzqy">Accordion behaviour</h3> <label class="toggle svelte-1ufmzqy"><input type="checkbox"${attr("checked", value.openFirst === true, true)} class="svelte-1ufmzqy"/> Open the first item initially</label> <label class="toggle svelte-1ufmzqy"><input type="checkbox"${attr("checked", value.alwaysOpen === true, true)} class="svelte-1ufmzqy"/> Keep one item open</label> <label class="svelte-1ufmzqy">Items (JSON)<textarea class="form-control form-control-sm" rows="5">`);
			const $$body = escape_html(JSON.stringify(value.cards || [], null, 2));
			if ($$body) $$renderer.push(`${$$body}`);
			$$renderer.push(`</textarea></label></section>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (hasActions) {
			$$renderer.push(`<!--[0--><section class="svelte-1ufmzqy"><h3 class="svelte-1ufmzqy">Secondary action</h3> <label class="svelte-1ufmzqy">Secondary button style`);
			$$renderer.select({
				class: "form-select form-select-sm",
				value: value.secondaryButtonVariant || "outline-secondary"
			}, ($$renderer) => {
				$$renderer.option({ value: "primary" }, ($$renderer) => {
					$$renderer.push(`Primary`);
				});
				$$renderer.option({ value: "outline-secondary" }, ($$renderer) => {
					$$renderer.push(`Outline`);
				});
				$$renderer.option({ value: "light" }, ($$renderer) => {
					$$renderer.push(`Light`);
				});
				$$renderer.option({ value: "outline-light" }, ($$renderer) => {
					$$renderer.push(`Light outline`);
				});
			});
			$$renderer.push(`</label> <label class="svelte-1ufmzqy">Button size`);
			$$renderer.select({
				class: "form-select form-select-sm",
				value: value.buttonSize || "lg"
			}, ($$renderer) => {
				$$renderer.option({ value: "sm" }, ($$renderer) => {
					$$renderer.push(`Small`);
				});
				$$renderer.option({ value: "md" }, ($$renderer) => {
					$$renderer.push(`Medium`);
				});
				$$renderer.option({ value: "lg" }, ($$renderer) => {
					$$renderer.push(`Large`);
				});
			});
			$$renderer.push(`</label> <label class="svelte-1ufmzqy">Secondary button label<input class="form-control form-control-sm"${attr("value", value.secondaryActionLabel || "")}/></label> <div class="action-field svelte-1ufmzqy">`);
			ActionEditor($$renderer, {
				label: "Secondary button action",
				compact: true,
				value: value.secondaryAction || { type: "none" }
			});
			$$renderer.push(`<!----></div></section>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
		bind_props($$props, { value });
	});
}
// src/routes/cms/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let protectedPage, activePageSlug, activeContent;
		let pageNames = [
			"About Us",
			"Contact",
			"Engineering Services",
			"Past Projects"
		];
		const sectionTypes = [
			{
				value: "rich-text",
				label: "Rich text"
			},
			{
				value: "cards",
				label: "Cards / grid"
			},
			{
				value: "image-text",
				label: "Image and text"
			},
			{
				value: "carousel",
				label: "Carousel"
			},
			{
				value: "accordion",
				label: "Accordion"
			},
			{
				value: "cta",
				label: "Enquiry CTA"
			}
		];
		const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
		const rich = (title, text) => ({
			id: makeId(),
			type: "rich-text",
			title,
			width: "full",
			columns: 1,
			content: `<h2>${title}</h2><p>${text}</p>`
		});
		const enquiryAction = (defaultType = "") => ({
			type: "modal",
			target: "quoteRequestModal",
			...defaultType ? { defaultType } : {}
		});
		const cards = (title, items, width = "full", columns = 3) => ({
			id: makeId(),
			type: "cards",
			title,
			width,
			columns,
			content: "",
			cards: items.map(([cardTitle, text, image = ""]) => ({
				id: makeId(),
				title: cardTitle,
				content: `<p>${text}</p>`,
				image
			}))
		});
		const cta = (title, text) => ({
			id: makeId(),
			type: "cta",
			title,
			width: "full",
			columns: 1,
			content: `<h2>${title}</h2><p>${text}</p>`,
			actionLabel: "Make an enquiry",
			action: enquiryAction()
		});
		function pageSections(page) {
			if (page === "About Us") return [
				rich("Engineering better air movement", "Practical products, thoughtful engineering, and people who care about the details."),
				rich("Our story", "Vent-Tech was established to help customers find dependable air-management and ventilation products without unnecessary complexity."),
				cards("What matters to us", [
					["Be useful", "Make product information clear and keep the next step easy to understand."],
					["Build with care", "Pay attention to materials, measurements, finishes, and the small details."],
					["Keep improving", "Learn from every project and keep refining the customer experience."]
				]),
				cards("The people behind the work", [
					["Team member one", "Placeholder role and biography."],
					["Team member two", "Placeholder role and biography."],
					["Team member three", "Placeholder role and biography."]
				], "half", 3),
				cards("How we help", [
					["Listen", "Understand the application, constraints, and desired outcome."],
					["Recommend", "Point customers toward suitable products or services."],
					["Support", "Provide documentation, technical context, and practical guidance."],
					["Follow through", "Keep communication clear from enquiry through delivery."]
				], "half", 2),
				cta("Have a question about a product, project, or custom requirement?", "Invite the customer to open the Enquiries modal.")
			];
			if (page === "Contact") return [
				rich("Talk to Vent-Tech about selection, pricing, or project support", "Use the team below for direct help with product selection, quoting, and documentation."),
				cards("Request a quote and visit us", [["Request a quote", "Send the project details through and the team can point you to the right next step."], [
					"Vent-Tech 2018 Ltd.",
					"576c Fergusson Drive, Upper Hutt 5018, Wellington.",
					"/static/media/venttech_shop_front.jpg"
				]], "half", 2),
				cards("Direct contacts", [
					["Admin", "Shop — general · admin@venttech.co.nz · 04 595 1403"],
					["Gerald Keown", "Managing Director · gerald@venttech.co.nz"],
					["Nilesh Patel", "Design / Technical / Sales · nilesh@venttech.co.nz"],
					["Alex Keown", "Operations Manager · alex@venttech.co.nz"],
					["Mahendra Dahya", "Technical / Sales · mahendra@venttech.co.nz"]
				], "full", 3),
				cta("Need help choosing the right route?", "Open the Enquiries modal and tell us what you need.")
			];
			if (page === "Engineering Services") return [
				rich("Fabrication support for custom metalwork and project build-outs", "Our engineering services cover the practical workshop processes that turn flat material into usable parts."),
				cards("Workshop capabilities", [["Workshop capabilities", "Laser cutting<br>Brake pressing<br>Rolling<br>Flanging"]], "half", 1),
				rich("Reliable workshop processes that support fabrication and product development", "Engineering services are often the bridge between design intent and a finished component. We can help with one-off parts and custom fabrication requirements."),
				cards("Our service areas", [
					[
						"Laser cutting",
						"Repeatable cut profiles and efficient sheet utilisation.",
						"/static/media/laser-cutter.svg"
					],
					[
						"Brake pressing",
						"Accurate bends and formed panels.",
						"/static/media/brake-press.svg"
					],
					[
						"Rolling",
						"Controlled curved sections and repeatable radii.",
						"/static/media/roller.svg"
					],
					[
						"Flanging",
						"Stiffened component edges and neat assembly details.",
						"/static/media/flanger.svg"
					]
				], "full", 4),
				cta("Need something made for a specific space, duty, or application?", "Share your dimensions, drawings, photos, or performance requirements with the team.")
			];
			if (page === "Past Projects") return [
				rich("A quick look at previous project highlights", "Finished jobs, case studies, before-and-after examples, and the outcomes customers can expect."),
				cards("Project collage", [
					[
						"Laser cutting",
						"Precision sheet work and repeatable cut profiles.",
						"/static/media/laser-cutter.svg"
					],
					[
						"Brake pressing",
						"Clean folds, returns, and formed sections.",
						"/static/media/brake-press.svg"
					],
					[
						"Rolling",
						"Curved sections and controlled radii.",
						"/static/media/roller.svg"
					],
					[
						"Flanging",
						"Stiffened edges and tidy assembly details.",
						"/static/media/flanger.svg"
					]
				], "full", 4),
				cards("Project context", [
					["Short, visual summaries", "The problem to solve and the finished result."],
					["Examples by sector", "Ventilation, fabrication support, commercial builds, and custom engineering."],
					["A few useful details", "Project goals, fabrication steps, and notable outcomes."]
				], "full", 3),
				cta("Want to discuss a similar project?", "Open the Enquiries modal and tell us about the job.")
			];
			if (page !== "Enquiries modal") return [rich(page, "Add the approved content for this new page."), cta("Ready to talk?", "Invite customers to open the Enquiries modal.")];
			return [
				rich("Tell us what you need", "Choose the option that best describes what you need and we’ll route your enquiry to the right person."),
				cards("How should we quote this?", [
					["Quote this item", "Use the current product or series as the starting point."],
					["Tailored product", "I need something that does not exist in the current catalogue."],
					["Help me choose", "Answer a few quick questions and we’ll point you in the right direction."]
				], "full", 3),
				rich("Your enquiry will be sent directly to the Vent-Tech team.", "The form collects your contact details and any project context you can share.")
			];
		}
		let activePage = pageNames[0];
		let sections = Object.fromEntries(pageNames.map((name) => [name, pageSections(name)]))[activePage];
		let undoStack = [];
		let sectionDropTarget = null;
		let selectedSectionId = sections[0].id;
		let cmsPages = [];
		let cmsPageData = {};
		let pageContentDrafts = {};
		let navigation = [];
		let eventLog = [];
		let savingPage = false;
		let previewMode = false;
		function paintStyle(item) {
			const color = item?.backgroundColor;
			if (!color) return "";
			const opacity = Math.max(0, Math.min(1, Number(item.backgroundOpacity ?? 1)));
			const first = `color-mix(in srgb, ${color} ${opacity * 100}%, transparent)`;
			if (item.gradientEnabled && item.gradientColor) {
				const second = `color-mix(in srgb, ${item.gradientColor} ${opacity * 100}%, transparent)`;
				return `background:linear-gradient(${Number(item.gradientAngle || 90)}deg, ${first}, ${second});`;
			}
			return `background:${first};`;
		}
		function sectionLabel(type) {
			return sectionTypes.find((item) => item.value === type)?.label || "Section";
		}
		const slugForPage = (name) => cmsPages.find((page) => page.label === name)?.slug || {
			"About Us": "about-us",
			Contact: "contact",
			"Engineering Services": "engineering-services",
			"Past Projects": "past-projects"
		}[name];
		$: protectedPage = activePage === "Enquiries modal";
		$: activePageSlug = slugForPage(activePage);
		$: activeContent = pageContentDrafts[activePageSlug] || cmsPageData[activePageSlug]?.draft_content || {};
		head("17dfpeu", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>CMS — Internal Facing</title>`);
			});
		});
		$$renderer.push(`<div class="experiment-page svelte-17dfpeu"><div class="experiment-heading svelte-17dfpeu"><div><p class="eyebrow mb-2 svelte-17dfpeu">Content management</p><h1 class="svelte-17dfpeu">CMS page builder</h1><p class="text-body-secondary mb-0">Edit page sections, save drafts, publish content, and manage CMS navigation.</p></div><div class="d-flex gap-2 align-items-center"><button class="btn btn-outline-secondary" type="button">${escape_html("Preview page")}</button><button class="btn btn-outline-danger" type="button"${attr("disabled", !undoStack.length, true)}>Undo</button><button class="btn btn-outline-primary" type="button"${attr("disabled", savingPage, true)}>${escape_html("Save as draft")}</button><button class="btn btn-primary" type="button"${attr("disabled", savingPage, true)}>Publish</button></div></div> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="alert alert-info small"><strong>CMS editor.</strong> Drafts are saved per page. Publishing makes the page available publicly.</div> `);
		if (protectedPage && true) $$renderer.push(`<!--[0--><div class="card mb-3 p-3"><div class="d-flex justify-content-between align-items-start gap-3 flex-wrap"><div><h2 class="h6 mb-1">Enquiry context</h2> <p class="small text-body-secondary mb-0">Choose which live performance values the enquiry workflow should capture when this modal is submitted.</p></div> <span class="badge text-bg-light">Workflow settings</span></div> <div class="row g-3 mt-1"><div class="col-md-6"><label class="context-toggle svelte-17dfpeu"><input type="checkbox"${attr("checked", activeContent.context_fields?.airflow !== false, true)} class="svelte-17dfpeu"/> <span><strong class="svelte-17dfpeu">Airflow</strong><small class="svelte-17dfpeu">Capture the current airflow target or filter value.</small></span></label></div> <div class="col-md-6"><label class="context-toggle svelte-17dfpeu"><input type="checkbox"${attr("checked", activeContent.context_fields?.pressure !== false, true)} class="svelte-17dfpeu"/> <span><strong class="svelte-17dfpeu">Pressure</strong><small class="svelte-17dfpeu">Capture the current pressure target or filter value.</small></span></label></div></div></div>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="builder-toolbar card svelte-17dfpeu"><div class="toolbar-page-picker svelte-17dfpeu"><label class="form-label mb-1" for="builder-page">Editing page</label>`);
		$$renderer.select({
			id: "builder-page",
			class: "form-select",
			value: activePage
		}, ($$renderer) => {
			$$renderer.push(`<!--[-->`);
			const each_array = ensure_array_like(pageNames);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let name = each_array[$$index];
				$$renderer.option({ value: name }, ($$renderer) => {
					$$renderer.push(`${escape_html(name)}`);
				});
			}
			$$renderer.push(`<!--]-->`);
		});
		$$renderer.push(`<button class="btn btn-sm btn-outline-primary mt-2" type="button">+ New page</button>`);
		if (!protectedPage) $$renderer.push(`<!--[0--><button class="btn btn-sm btn-outline-danger mt-2 ms-2" type="button">Delete page</button>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div><div class="toolbar-statuses svelte-17dfpeu"><strong>CMS page status</strong><div class="status-list svelte-17dfpeu"><!--[-->`);
		const each_array_1 = ensure_array_like(cmsPages);
		for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
			let page = each_array_1[$$index_1];
			$$renderer.push(`<span${attr_class("status-item svelte-17dfpeu", void 0, { "status-live": page.status === "published" })}><span>${escape_html(page.label)}</span><b class="svelte-17dfpeu">${escape_html(page.status === "published" ? "Published" : "Draft")}</b></span>`);
		}
		$$renderer.push(`<!--]--></div></div><div class="toolbar-navigation svelte-17dfpeu"><strong>Page visibility and order</strong>`);
		if (navigation.length) {
			$$renderer.push(`<!--[0--><div class="nav-order-list svelte-17dfpeu"><!--[-->`);
			const each_array_2 = ensure_array_like(navigation);
			for (let index = 0, $$length = each_array_2.length; index < $$length; index++) {
				let item = each_array_2[index];
				$$renderer.push(`<span class="nav-order-item svelte-17dfpeu"><span>${escape_html(index + 1)}. ${escape_html(item.label)}`);
				if (item.slug) $$renderer.push(`<!--[0--><small class="text-body-secondary d-block">/${escape_html(item.slug)}</small>`);
				else $$renderer.push(`<!--[-1--><small class="text-primary d-block">custom action</small>`);
				$$renderer.push(`<!--]--></span><span class="nav-visibility svelte-17dfpeu"><label class="svelte-17dfpeu"><input type="checkbox"${attr("checked", item.show_in_nav !== false, true)}/> Nav</label><label class="svelte-17dfpeu"><input type="checkbox"${attr("checked", item.show_in_footer === true, true)}/> Quick links</label></span><span><button class="btn btn-sm btn-link svelte-17dfpeu" type="button"${attr("disabled", index === 0, true)}${attr("aria-label", `Move ${item.label} up`)}>↑</button><button class="btn btn-sm btn-link svelte-17dfpeu" type="button"${attr("disabled", index === navigation.length - 1, true)}${attr("aria-label", `Move ${item.label} down`)}>↓</button></span></span>`);
			}
			$$renderer.push(`<!--]--></div><button class="btn btn-sm btn-outline-primary mt-2" type="button">+ Add Enquiries item</button><button class="btn btn-sm btn-outline-primary mt-2 ms-2" type="button">Save visibility and order</button>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div><div class="toolbar-help svelte-17dfpeu"><strong class="svelte-17dfpeu">Auto layout</strong><span>Auto sections pack two-across where possible while preserving their order.</span></div></div> <div${attr_class("builder-layout svelte-17dfpeu", void 0, { "preview-layout": previewMode })}><aside class="template-panel card svelte-17dfpeu"><div class="card-body svelte-17dfpeu">`);
		if (sections.find((item) => item.id === selectedSectionId)) {
			$$renderer.push("<!--[0-->");
			const selectedTypeSection = sections.find((item) => item.id === selectedSectionId);
			$$renderer.push(`<div class="selected-type-control svelte-17dfpeu"><label class="form-label small mb-1">Selected section type</label>`);
			$$renderer.select({
				class: "form-select form-select-sm",
				value: selectedTypeSection.type || "rich-text",
				disabled: previewMode
			}, ($$renderer) => {
				$$renderer.option({ value: "rich-text" }, ($$renderer) => {
					$$renderer.push(`Rich text`);
				});
				$$renderer.option({ value: "cards" }, ($$renderer) => {
					$$renderer.push(`Cards`);
				});
				$$renderer.option({ value: "image-text" }, ($$renderer) => {
					$$renderer.push(`Image and text`);
				});
				$$renderer.option({ value: "carousel" }, ($$renderer) => {
					$$renderer.push(`Carousel`);
				});
				$$renderer.option({ value: "accordion" }, ($$renderer) => {
					$$renderer.push(`Accordion`);
				});
				$$renderer.option({ value: "cta" }, ($$renderer) => {
					$$renderer.push(`Call to action`);
				});
			});
			$$renderer.push(`</div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--><h2 class="h6 svelte-17dfpeu">Add a section</h2><p class="small text-body-secondary svelte-17dfpeu">${escape_html(protectedPage ? "The Enquiries modal structure is protected." : "Choose a fixed template, then customise its cards and content.")}</p><!--[-->`);
		const each_array_3 = ensure_array_like(sectionTypes);
		for (let $$index_3 = 0, $$length = each_array_3.length; $$index_3 < $$length; $$index_3++) {
			let template = each_array_3[$$index_3];
			$$renderer.push(`<button class="template-button svelte-17dfpeu" type="button"${attr("disabled", protectedPage, true)}><span class="template-icon svelte-17dfpeu">${escape_html(template.value === "cards" ? "▦" : template.value === "carousel" ? "◫" : template.value === "cta" ? "↗" : template.value === "image-text" ? "▤" : "≡")}</span><span><strong class="svelte-17dfpeu">${escape_html(template.label)}</strong><small class="svelte-17dfpeu">${escape_html(template.value === "cards" ? "Configurable grid" : template.value === "carousel" ? "Image slides" : template.value === "cta" ? "Opens enquiries" : "Rich text content")}</small></span><span>+</span></button>`);
		}
		$$renderer.push(`<!--]--><hr class="svelte-17dfpeu"/><p class="small text-body-secondary mb-0 svelte-17dfpeu"><strong>${escape_html(sections.length)}</strong> sections · <strong>${escape_html(undoStack.length)}</strong> undo step${escape_html(undoStack.length === 1 ? "" : "s")}</p></div></aside> <main class="svelte-17dfpeu"><div class="page-canvas-header svelte-17dfpeu"><div><span class="small text-body-secondary">${escape_html("Draft canvas")}</span><h2 class="svelte-17dfpeu">${escape_html(activePage)}</h2></div><span class="canvas-status svelte-17dfpeu">${escape_html("Session draft")}</span></div>`);
		if (sections.find((item) => item.id === selectedSectionId)) {
			$$renderer.push("<!--[0-->");
			const selectedSection = sections.find((item) => item.id === selectedSectionId);
			$$renderer.push(`<div class="card mb-3 p-3"><div class="row g-2 align-items-end"><div class="col-md-5"><label class="form-label" for="selected-section-action-label">Selected section action label</label><input id="selected-section-action-label" class="form-control form-control-sm"${attr("value", selectedSection.actionLabel || "")}/></div><div class="col-md-7">`);
			ActionEditor($$renderer, {
				label: "Selected section action",
				compact: true,
				value: selectedSection.action || { type: "none" }
			});
			$$renderer.push(`<!----></div></div></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
		{
			$$renderer.push(`<!--[-1--><div class="page-canvas svelte-17dfpeu">`);
			if (sections.length === 0) $$renderer.push(`<!--[0--><div class="empty-canvas svelte-17dfpeu"><h3 class="svelte-17dfpeu">No sections yet</h3><p class="svelte-17dfpeu">Choose a template to start building this page.</p></div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <!--[-->`);
			const each_array_7 = ensure_array_like(sections);
			for (let sectionIndex = 0, $$length = each_array_7.length; sectionIndex < $$length; sectionIndex++) {
				let section = each_array_7[sectionIndex];
				$$renderer.push(`<div${attr_class(`builder-section section-${section.width} ${selectedSectionId === section.id ? "selected" : ""} ${void 0 === sectionIndex && sectionDropTarget.position === "before" ? "drop-before" : ""} ${void 0 === sectionIndex && sectionDropTarget.position === "after" ? "drop-after" : ""}`, "svelte-17dfpeu")}${attr_style(paintStyle(section))} role="button" tabindex="0"${attr("aria-label", `Select ${section.title} section`)} draggable="true"><div class="section-controls svelte-17dfpeu"><div class="svelte-17dfpeu"><span class="drag-handle svelte-17dfpeu" title="Drag to reorder">⠿</span><span class="section-type svelte-17dfpeu">${escape_html(sectionLabel(section.type))}</span></div><div class="d-flex gap-2 align-items-center svelte-17dfpeu"><button class="btn btn-sm btn-outline-danger svelte-17dfpeu" type="button"${attr("disabled", protectedPage, true)}>Remove</button></div></div> <div class="section-fields svelte-17dfpeu"><div class="row g-2 mb-3"><div${attr_class(clsx(section.type === "cards" || section.type === "carousel" || section.type === "accordion" ? "col-md-5" : "col-md-6"))}><label class="form-label svelte-17dfpeu"${attr("for", `title-${section.id}`)}>${escape_html(section.type === "cards" || section.type === "carousel" || section.type === "accordion" ? "Section heading" : "Editor label")}</label><input${attr("id", `title-${section.id}`)} class="form-control svelte-17dfpeu"${attr("value", section.title)}/>`);
				if (section.type !== "cards" && section.type !== "carousel" && section.type !== "accordion") $$renderer.push(`<!--[0--><div class="form-text svelte-17dfpeu">Edit the visible heading in the rich text below.</div>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div><div${attr_class(clsx(section.type === "cards" || section.type === "carousel" || section.type === "accordion" ? "col-md-4" : "col-md-6"))}><label class="form-label svelte-17dfpeu"${attr("for", `eyebrow-${section.id}`)}>Eyebrow</label><input${attr("id", `eyebrow-${section.id}`)} class="form-control svelte-17dfpeu" placeholder="Optional label above the heading"${attr("value", section.eyebrow || "")}/></div>`);
				if (section.type === "cards") {
					$$renderer.push(`<!--[0--><div class="col-md-3"><label class="form-label svelte-17dfpeu"${attr("for", `columns-${section.id}`)}>Card grid</label>`);
					$$renderer.select({
						id: `columns-${section.id}`,
						class: "form-select",
						value: section.columns
					}, ($$renderer) => {
						$$renderer.option({ value: "1" }, ($$renderer) => {
							$$renderer.push(`1 column`);
						});
						$$renderer.option({ value: "2" }, ($$renderer) => {
							$$renderer.push(`2 columns`);
						});
						$$renderer.option({ value: "3" }, ($$renderer) => {
							$$renderer.push(`3 columns`);
						});
						$$renderer.option({ value: "4" }, ($$renderer) => {
							$$renderer.push(`4 columns`);
						});
					});
					$$renderer.push(`</div>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div> `);
				if (section.type === "cards" || section.type === "carousel") {
					$$renderer.push("<!--[0-->");
					BackgroundControls($$renderer, {
						value: section,
						label: "Section background",
						compact: true
					});
					$$renderer.push(`<!---->`);
					if (section.type === "carousel") $$renderer.push(`<!--[0--><label class="form-check small mb-3 svelte-17dfpeu"><input class="form-check-input svelte-17dfpeu" type="checkbox"${attr("checked", section.autoplay !== false, true)}/> Auto-advance slides</label>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--><div${attr_class("card-list svelte-17dfpeu", void 0, { "carousel-editor": section.type === "carousel" })}${attr_style(`--card-columns:${section.type === "carousel" ? 1 : section.columns || 3}`)}><!--[-->`);
					const each_array_8 = ensure_array_like(section.cards || []);
					for (let cardIndex = 0, $$length = each_array_8.length; cardIndex < $$length; cardIndex++) {
						let card = each_array_8[cardIndex];
						$$renderer.push(`<div class="sub-card svelte-17dfpeu"${attr_style(paintStyle(card))} role="listitem" draggable="true"><div class="sub-card-toolbar svelte-17dfpeu"><span class="drag-handle svelte-17dfpeu">⠿</span><strong class="svelte-17dfpeu">${escape_html(section.type === "carousel" ? `Slide ${cardIndex + 1}` : `Card ${cardIndex + 1}`)}</strong><button class="btn btn-sm btn-link text-danger svelte-17dfpeu" type="button"${attr("disabled", protectedPage || (section.cards || []).length <= 1, true)}>Remove</button></div><label class="form-label small mb-1 svelte-17dfpeu"${attr("for", `card-title-${card.id}`)}>${escape_html(section.type === "carousel" ? "Slide heading" : "Card heading")}</label><input${attr("id", `card-title-${card.id}`)} class="form-control mb-2 svelte-17dfpeu"${attr("value", card.title)}/>`);
						if (section.showCardImages === true || Boolean((section.cards || []).some((item) => item.image) && section.showCardImages !== false)) {
							$$renderer.push("<!--[0-->");
							if (card.image) $$renderer.push(`<!--[0--><img class="card-image-preview svelte-17dfpeu"${attr("src", card.image)} alt=""/>`);
							else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]--><input class="form-control form-control-sm mb-2 svelte-17dfpeu" aria-label="Card image URL" placeholder="Image URL"${attr("value", card.image || "")}/>`);
						} else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]-->`);
						RichTextEditor($$renderer, {
							id: `card-${card.id}`,
							rows: 3,
							value: card.content,
							$$slots: { "toolbar-end": ($$renderer) => {
								BackgroundControls($$renderer, {
									slot: "toolbar-end",
									value: card,
									label: section.type === "carousel" ? `Slide ${cardIndex + 1} background` : `Card ${cardIndex + 1} background`,
									compact: true
								});
							} }
						});
						$$renderer.push(`<!----><input class="form-control form-control-sm mt-2 svelte-17dfpeu" aria-label="Card enquiry button label" placeholder="Optional enquiry button label"${attr("value", card.ctaLabel || "")}/>`);
						if (card.ctaLabel) $$renderer.push(`<!--[0--><button class="btn btn-sm btn-primary mt-2 svelte-17dfpeu" type="button">${escape_html(card.ctaLabel)}</button>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></div>`);
					}
					$$renderer.push(`<!--]--></div><button class="btn btn-sm btn-outline-primary mt-3 svelte-17dfpeu" type="button"${attr("disabled", protectedPage, true)}>+ Add ${escape_html(section.type === "carousel" ? "slide" : "card")}</button>`);
				} else {
					$$renderer.push("<!--[-1-->");
					RichTextEditor($$renderer, {
						id: `section-${section.id}`,
						rows: 5,
						value: section.content,
						$$slots: { "toolbar-end": ($$renderer) => {
							BackgroundControls($$renderer, {
								slot: "toolbar-end",
								value: section,
								label: "Section background",
								compact: true
							});
						} }
					});
					$$renderer.push(`<!---->`);
					if (section.type === "image-text") {
						$$renderer.push("<!--[0-->");
						if (section.showImage === true || Boolean(section.image && section.showImage !== false)) $$renderer.push(`<!--[0--><div class="mt-3"><label class="form-label svelte-17dfpeu"${attr("for", `image-${section.id}`)}>Section image URL</label><input${attr("id", `image-${section.id}`)} class="form-control svelte-17dfpeu" placeholder="Image URL"${attr("value", section.image || "")}/></div>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]-->`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]-->`);
				}
				$$renderer.push(`<!--]--></div></div>`);
			}
			$$renderer.push(`<!--]--></div>`);
		}
		$$renderer.push(`<!--]--></main> `);
		$$renderer.push(`<!--[0--><aside class="inspector-panel card svelte-17dfpeu">`);
		if (sections.find((item) => item.id === selectedSectionId)) {
			$$renderer.push("<!--[0-->");
			const appearanceSection = sections.find((item) => item.id === selectedSectionId);
			$$renderer.push(`<div class="card-body"><p class="eyebrow mb-1 svelte-17dfpeu">Section inspector</p> <h2 class="h6 mb-2">Appearance and behaviour</h2> <p class="small text-body-secondary mb-3">These settings affect only the selected section. Options appear when they can change what visitors see.</p> `);
			SectionAppearanceControls($$renderer, { value: appearanceSection });
			$$renderer.push(`<!----></div>`);
		} else $$renderer.push(`<!--[-1--><div class="card-body text-body-secondary small">Select a section on the canvas to adjust its appearance.</div>`);
		$$renderer.push(`<!--]--></aside>`);
		$$renderer.push(`<!--]--></div> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <details class="cms-events card svelte-17dfpeu"><summary class="svelte-17dfpeu">CMS builder messages (${escape_html(eventLog.length)})</summary><div class="cms-events-body svelte-17dfpeu">`);
		if (eventLog.length) {
			$$renderer.push(`<!--[0--><!--[-->`);
			const each_array_10 = ensure_array_like(eventLog);
			for (let $$index_10 = 0, $$length = each_array_10.length; $$index_10 < $$length; $$index_10++) {
				let event = each_array_10[$$index_10];
				$$renderer.push(`<div class="svelte-17dfpeu"><time class="svelte-17dfpeu">${escape_html(event.time)}</time><span>${escape_html(event.message)}</span></div>`);
			}
			$$renderer.push(`<!--]-->`);
		} else $$renderer.push(`<!--[-1--><span class="text-body-secondary">Builder events will appear here.</span>`);
		$$renderer.push(`<!--]--></div></details></div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map