import * as universal from '../entries/pages/quotes/_page.js';

export const index = 27;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/quotes/_page.svelte.js')).default;
export { universal };
export const universal_id = "src/routes/quotes/+page.js";
export const imports = ["_app/immutable/nodes/27.BCt3wTgN.js","_app/immutable/chunks/XKyaHtl9.js","_app/immutable/chunks/B88OgJ-8.js","_app/immutable/chunks/D_6MBzHk.js","_app/immutable/chunks/D9zWX4_P.js","_app/immutable/chunks/D_fpFEba.js","_app/immutable/chunks/BvvWcx7K.js"];
export const stylesheets = [];
export const fonts = [];
