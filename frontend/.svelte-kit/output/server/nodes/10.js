import * as universal from '../entries/pages/editor/edit/_page.js';

export const index = 10;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/editor/edit/_page.svelte.js')).default;
export { universal };
export const universal_id = "src/routes/editor/edit/+page.js";
export const imports = ["_app/immutable/nodes/10.DAY0E_gc.js","_app/immutable/chunks/XKyaHtl9.js","_app/immutable/chunks/B88OgJ-8.js","_app/immutable/chunks/D_6MBzHk.js","_app/immutable/chunks/D9zWX4_P.js","_app/immutable/chunks/D_fpFEba.js","_app/immutable/chunks/BvvWcx7K.js","_app/immutable/chunks/C-dMuHUC.js","_app/immutable/chunks/DGt3BIHh.js","_app/immutable/chunks/D_CiZIyu.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/DKxjrcNK.js","_app/immutable/chunks/DYrviY11.js","_app/immutable/chunks/CZK1WXan.js","_app/immutable/chunks/B4n1Ujoz.js","_app/immutable/chunks/DclECHGd.js","_app/immutable/chunks/BcaTAF_1.js","_app/immutable/chunks/DDHlIS_2.js","_app/immutable/chunks/C5rlSCYu.js","_app/immutable/chunks/oFaMgCy6.js","_app/immutable/chunks/5i7e4amP.js","_app/immutable/chunks/Uhj0wHCh.js"];
export const stylesheets = ["_app/immutable/assets/RichTextEditor.Bx1fRyuv.css","_app/immutable/assets/ProductWorkspace.hji1JMCF.css"];
export const fonts = [];
