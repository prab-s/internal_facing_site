import { m as ssr_context } from "./server2.js";
import { s as noop } from "./utils.js";
// node_modules/svelte/src/index-server.js
/** @import { SSRContext } from '#server' */
/** @import { Renderer } from './internal/server/renderer.js' */
/** @param {() => void} fn */
function onDestroy(fn) {
	/** @type {Renderer} */ ssr_context.r.on_destroy(fn);
}
function createEventDispatcher() {
	return noop;
}
export { onDestroy as n, createEventDispatcher as t };

//# sourceMappingURL=index-server.js.map