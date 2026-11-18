import { s as noop, t as subscribe_to_store } from "./utils.js";
// node_modules/svelte/src/internal/client/reactivity/equality.js
/**
* @param {unknown} a
* @param {unknown} b
* @returns {boolean}
*/
function safe_not_equal(a, b) {
	return a != a ? b == b : a !== b || a !== null && typeof a === "object" || typeof a === "function";
}
// node_modules/svelte/src/store/shared/index.js
/** @import { Readable, StartStopNotifier, Subscriber, Unsubscriber, Updater, Writable } from '../public.js' */
/** @import { Stores, StoresValues, SubscribeInvalidateTuple } from '../private.js' */
/**
* @type {Array<SubscribeInvalidateTuple<any> | any>}
*/
var subscriber_queue = [];
/**
* Create a `Writable` store that allows both updating and reading by subscription.
*
* @template T
* @param {T} [value] initial value
* @param {StartStopNotifier<T>} [start]
* @returns {Writable<T>}
*/
function writable(value, start = noop) {
	/** @type {Unsubscriber | null} */
	let stop = null;
	/** @type {Set<SubscribeInvalidateTuple<T>>} */
	const subscribers = /* @__PURE__ */ new Set();
	/**
	* @param {T} new_value
	* @returns {void}
	*/
	function set(new_value) {
		if (safe_not_equal(value, new_value)) {
			value = new_value;
			if (stop) {
				const run_queue = !subscriber_queue.length;
				for (const subscriber of subscribers) {
					subscriber[1]();
					subscriber_queue.push(subscriber, value);
				}
				if (run_queue) {
					for (let i = 0; i < subscriber_queue.length; i += 2) subscriber_queue[i][0](subscriber_queue[i + 1]);
					subscriber_queue.length = 0;
				}
			}
		}
	}
	/**
	* @param {Updater<T>} fn
	* @returns {void}
	*/
	function update(fn) {
		set(fn(value));
	}
	/**
	* @param {Subscriber<T>} run
	* @param {() => void} [invalidate]
	* @returns {Unsubscriber}
	*/
	function subscribe(run, invalidate = noop) {
		/** @type {SubscribeInvalidateTuple<T>} */
		const subscriber = [run, invalidate];
		subscribers.add(subscriber);
		if (subscribers.size === 1) stop = start(set, update) || noop;
		run(value);
		return () => {
			subscribers.delete(subscriber);
			if (subscribers.size === 0 && stop) {
				stop();
				stop = null;
			}
		};
	}
	return {
		set,
		update,
		subscribe
	};
}
/**
* Get the current value from a store by subscribing and immediately unsubscribing.
*
* @template T
* @param {Readable<T>} store
* @returns {T}
*/
function get(store) {
	let value;
	subscribe_to_store(store, (_) => value = _)();
	return value;
}
// node_modules/svelte/src/store/index-server.js
/** @import { Readable, Writable } from './public.js' */
/**
* @template V
* @overload
* @param {() => V} get
* @param {(v: V) => void} set
* @returns {Writable<V>}
*/
/**
* @template V
* @overload
* @param {() => V} get
* @returns {Readable<V>}
*/
/**
* Create a store from a function that returns state, and (to make a writable store), an
* optional second function that sets state.
*
* ```ts
* import { toStore } from 'svelte/store';
*
* let count = $state(0);
*
* const store = toStore(() => count, (v) => (count = v));
* ```
* @template V
* @param {() => V} get
* @param {(v: V) => void} [set]
* @returns {Writable<V> | Readable<V>}
*/
function toStore(get, set) {
	const store = writable(get());
	if (set) return {
		set,
		update: (fn) => set(fn(get())),
		subscribe: store.subscribe
	};
	return { subscribe: store.subscribe };
}
// src/lib/config.js
/**
* Centralised API base URL. Change this for deployment (e.g. to relative /api or full URL).
*/
var API_BASE = "/api";
var GLOBAL_UNIT_OPTIONS = [
	"A",
	"Hz",
	"kg",
	"kW",
	"L/s",
	"m3/h",
	"mm",
	"Pa",
	"RPM",
	"V",
	"°C"
];
var FAN_ACOUSTIC_DEFAULT_SOUND_POWER_COLUMNS = [
	"63",
	"125",
	"250",
	"500",
	"1k",
	"2k",
	"4k",
	"8k"
];
var PERMISSIBLE_USE_MODE_OPTIONS = [
	{
		value: "dedicated",
		label: "1) Dedicated grey permissible-use line"
	},
	{
		value: "upper",
		label: "2) Upper efficiency line only"
	},
	{
		value: "lower",
		label: "3) Lower efficiency line only"
	},
	{
		value: "both",
		label: "4) Both efficiency lines"
	},
	{
		value: "none",
		label: "5) No permissible-use shading"
	}
];
function emptyProductForm() {
	return {
		model: "",
		product_type_key: "fan",
		series_id: null,
		series_name: "",
		printed_template_id: "",
		online_template_id: "",
		descriptionSections: [{
			key: "description1_html",
			title: "Description 1",
			html: ""
		}],
		show_rpm_band_shading: true,
		permissible_use_mode: "both",
		band_graph_background_color: "#ffffff",
		band_graph_label_text_color: "#000000"
	};
}
var theme = writable("light");
function initTheme() {}
export { emptyProductForm as a, toStore as c, PERMISSIBLE_USE_MODE_OPTIONS as i, get as l, FAN_ACOUSTIC_DEFAULT_SOUND_POWER_COLUMNS as n, initTheme as o, GLOBAL_UNIT_OPTIONS as r, theme as s, API_BASE as t, writable as u };

//# sourceMappingURL=config.js.map