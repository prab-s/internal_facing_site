function e(e){return String(e||``).replaceAll(`&`,`&amp;`).replaceAll(`"`,`&quot;`).replaceAll(`<`,`&lt;`).replaceAll(`>`,`&gt;`)}function t(){return[...document.querySelectorAll(`.gjs-sm-sector`)].find(e=>e.textContent.includes(`HTML Attributes`))?.querySelector(`.gjs-sm-properties`)}function n(e,t,n){let r=e.querySelector(`[data-html-attr-field="${t}"]`);r&&n!=null&&(r.value=n)}function r(e){let t=e.querySelector(`[data-sm-property="data-gjs-attr-editor-placeholder"]`);t&&(t.style.display=`none`)}function i(e,t){let r=t.getSelected();if(!r)return;let i=r.getAttributes(),a=r.get(`tagName`)||``,o=String(a||``).toLowerCase()===`img`||r.is?.(`image`);n(e,`tag`,a),n(e,`src`,i.src||``),n(e,`href`,i.href||``),n(e,`alt`,i.alt||``),n(e,`title`,i.title||``),n(e,`target`,i.target||``);let s=e.querySelector(`[data-html-attr-upload-image]`);s&&(s.hidden=!o)}function a(e=`image/*`){return new Promise(t=>{let n=document.createElement(`input`);n.type=`file`,n.accept=e,n.addEventListener(`change`,()=>{let e=n.files?.[0];if(!e){t(null);return}let r=new FileReader;r.onload=()=>{t({file:e,dataUrl:r.result})},r.readAsDataURL(e)}),n.click()})}function o(t,n,o={}){let s=typeof o.uploadImageAsset==`function`?o.uploadImageAsset:null,c=n.getSelected();if(!c)return;if(t.querySelector(`[data-html-attribute-builder]`)){r(t),i(t,n);return}let l=c.getAttributes(),u=c.get(`tagName`)||``,d=String(u||``).toLowerCase()===`img`||c.is?.(`image`);r(t);let f=document.createElement(`div`);f.setAttribute(`data-html-attribute-builder`,`true`),f.style.padding=`8px`,f.style.width=`100%`,f.style.boxSizing=`border-box`,f.innerHTML=`
    <div class="vstack gap-2">
      <div class="small text-body-secondary">
        Edit the selected component's HTML attributes without leaving the canvas.
      </div>

      <label class="form-label mb-0">Tag</label>
      <input class="form-control form-control-sm" data-html-attr-field="tag" readonly value="${e(u)}">

      <label class="form-label mb-0">src</label>
      <input class="form-control form-control-sm" data-html-attr-field="src" value="${e(l.src||``)}">
      <button type="button" class="btn btn-sm btn-outline-secondary" data-html-attr-upload-image>
        Choose Image File
      </button>

      <label class="form-label mb-0">href</label>
      <input class="form-control form-control-sm" data-html-attr-field="href" value="${e(l.href||``)}">

      <label class="form-label mb-0">alt</label>
      <input class="form-control form-control-sm" data-html-attr-field="alt" value="${e(l.alt||``)}">

      <label class="form-label mb-0">title</label>
      <input class="form-control form-control-sm" data-html-attr-field="title" value="${e(l.title||``)}">

      <label class="form-label mb-0">target</label>
      <select class="form-select form-select-sm" data-html-attr-field="target">
        <option value="">Same tab</option>
        <option value="_blank">New tab</option>
      </select>

      <button type="button" class="btn btn-sm btn-outline-primary" data-html-attr-apply>
        Apply HTML Attributes
      </button>
    </div>
  `,t.appendChild(f);let p=f.querySelector(`[data-html-attr-upload-image]`);p&&(p.hidden=!d||!s);let m=f.querySelector(`[data-html-attr-field="target"]`);m&&(m.value=l.target||``),f.querySelector(`[data-html-attr-apply]`)?.addEventListener(`click`,()=>{let e=n.getSelected();if(!e)return;let r={...e.getAttributes()};f.querySelectorAll(`[data-html-attr-field]`).forEach(e=>{let t=e.getAttribute(`data-html-attr-field`);if(!t||t===`tag`)return;let n=e.value.trim();n?r[t]=n:delete r[t]}),e.setAttributes(r),n.StyleManager.render(),n.refresh(),i(t,n)}),p?.addEventListener(`click`,async()=>{if(!s)return;let e=n.getSelected();if(!e){alert(`Select an image first.`);return}if(String(e.get(`tagName`)||``).toLowerCase()!==`img`){alert(`Select an image element first.`);return}let r=await a(`image/*`);if(!r)return;let o=await s(r.file,r.dataUrl);if(!o?.file_url){alert(`Image upload failed`);return}let c=f.querySelector(`[data-html-attr-field="src"]`);c&&(c.value=o.file_url),e.setAttributes({...e.getAttributes(),src:o.file_url}),n.StyleManager.render(),n.refresh(),i(t,n)})}function s(e,n={}){let r=()=>{window.setTimeout(()=>{let r=t();r&&o(r,e,n)},100)};e.StyleManager.addSector(`html-attributes`,{name:`HTML Attributes`,open:!0,properties:[{name:`Selected element`,property:`data-gjs-attr-editor-placeholder`,type:`text`,defaults:``,full:!0}]}),e.StyleManager.render(),e.on(`component:selected`,r),e.on(`style:target`,r),e.on(`load`,r),r()}export{s as installHtmlAttributeControls};