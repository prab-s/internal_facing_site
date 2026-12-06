import * as universal from '../entries/pages/editor/edit/_page.js';

export const index = 10;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/editor/edit/_page.svelte.js')).default;
export { universal };
export const universal_id = "src/routes/editor/edit/+page.js";
export const imports = ["_app/immutable/nodes/10.UzpFfSxQ.js","_app/immutable/chunks/XKyaHtl9.js","_app/immutable/chunks/B88OgJ-8.js","_app/immutable/chunks/D_6MBzHk.js","_app/immutable/chunks/D9zWX4_P.js","_app/immutable/chunks/DTFLnb3j.js","_app/immutable/chunks/D5cVfp3p.js","_app/immutable/chunks/CD_J8mOO.js","_app/immutable/chunks/CgBVpQw4.js","_app/immutable/chunks/CcgxrcSM.js","_app/immutable/chunks/CAvl_FQh.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/7wL1tRQZ.js","_app/immutable/chunks/DYrviY11.js","_app/immutable/chunks/CDXjJoQt.js","_app/immutable/chunks/w-iU36wu.js","_app/immutable/chunks/DclECHGd.js","_app/immutable/chunks/CBOjU3LF.js","_app/immutable/chunks/D7se5O6x.js","_app/immutable/chunks/NTnZQzG6.js","_app/immutable/chunks/DtTgtL_B.js","_app/immutable/chunks/5i7e4amP.js","_app/immutable/chunks/Uhj0wHCh.js"];
export const stylesheets = ["_app/immutable/assets/RichTextEditor.DdeeSqYd.css","_app/immutable/assets/ProductWorkspace.D3ATE-sg.css"];
export const fonts = [];
