

export const index = 8;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/editor/_page.svelte.js')).default;
export const imports = ["_app/immutable/nodes/8.BHD3_mHT.js","_app/immutable/chunks/D_fpFEba.js","_app/immutable/chunks/BvvWcx7K.js","_app/immutable/chunks/C-dMuHUC.js"];
export const stylesheets = [];
export const fonts = [];
