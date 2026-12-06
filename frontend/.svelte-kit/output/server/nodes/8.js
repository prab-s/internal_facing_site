

export const index = 8;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/editor/_page.svelte.js')).default;
export const imports = ["_app/immutable/nodes/8.ENYywlCU.js","_app/immutable/chunks/DTFLnb3j.js","_app/immutable/chunks/D5cVfp3p.js","_app/immutable/chunks/CD_J8mOO.js"];
export const stylesheets = [];
export const fonts = [];
