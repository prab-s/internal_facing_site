import * as universal from '../entries/pages/products/_product_/_page.js';

export const index = 25;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/products/_product_/_page.svelte.js')).default;
export { universal };
export const universal_id = "src/routes/products/[product]/+page.js";
export const imports = ["_app/immutable/nodes/25.BJ6PydHt.js","_app/immutable/chunks/XKyaHtl9.js","_app/immutable/chunks/B88OgJ-8.js","_app/immutable/chunks/D_6MBzHk.js","_app/immutable/chunks/D9zWX4_P.js","_app/immutable/chunks/CDXjJoQt.js","_app/immutable/chunks/DYrviY11.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/DTFLnb3j.js","_app/immutable/chunks/D5cVfp3p.js","_app/immutable/chunks/w-iU36wu.js","_app/immutable/chunks/DclECHGd.js","_app/immutable/chunks/5i7e4amP.js"];
export const stylesheets = ["_app/immutable/assets/25.D263fAf7.css"];
export const fonts = [];
