import * as universal from '../entries/pages/products/_page.js';

export const index = 24;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/products/_page.svelte.js')).default;
export { universal };
export const universal_id = "src/routes/products/+page.js";
export const imports = ["_app/immutable/nodes/24.BrK7p9sz.js","_app/immutable/chunks/XKyaHtl9.js","_app/immutable/chunks/B88OgJ-8.js","_app/immutable/chunks/D_6MBzHk.js","_app/immutable/chunks/D9zWX4_P.js","_app/immutable/chunks/CDXjJoQt.js","_app/immutable/chunks/DYrviY11.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/DTFLnb3j.js","_app/immutable/chunks/D5cVfp3p.js"];
export const stylesheets = ["_app/immutable/assets/24.DMnd0bie.css"];
export const fonts = [];
