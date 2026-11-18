function e(e,t,n,r){let i=Number(e);return Number.isNaN(i)?r:Math.max(t,Math.min(n,i))}function t(t,n){let r=String(t||``).replace(`#`,``),i=r.length===3?r.split(``).map(e=>e+e).join(``):r.padEnd(6,`0`),a=e(n,0,100,100)/100,o=Number.parseInt(i,16);return`rgba(${o>>16&255}, ${o>>8&255}, ${o&255}, ${a})`}function n(e,t,n){return`#${[e,t,n].map(e=>Number(e).toString(16).padStart(2,`0`)).join(``)}`}function r(e){let n=e.querySelector(`[data-gradient-field="type"]`)?.value||`linear`,r=e.querySelector(`[data-gradient-field="angle"]`)?.value||`135`,i=e.querySelector(`[data-gradient-field="direction"]`)?.value||``,a=e.querySelector(`[data-gradient-field="radialShape"]`)?.value||`circle`,o=e.querySelector(`[data-gradient-field="radialPosition"]`)?.value||`center`,s=e.querySelector(`[data-gradient-field="colour1"]`)?.value||`#ffffff`,c=e.querySelector(`[data-gradient-field="opacity1"]`)?.value||`100`,l=e.querySelector(`[data-gradient-field="stop1"]`)?.value||`0`,u=e.querySelector(`[data-gradient-field="colour2"]`)?.value||`#000000`,d=e.querySelector(`[data-gradient-field="opacity2"]`)?.value||`100`,f=e.querySelector(`[data-gradient-field="stop2"]`)?.value||`100`,p=t(s,c),m=t(u,d);return n===`radial`?`radial-gradient(${a} at ${o}, ${p} ${l}%, ${m} ${f}%)`:`linear-gradient(${i||`${r}deg`}, ${p} ${l}%, ${m} ${f}%)`}function i(e,t,n){let r=e.querySelector(`[data-gradient-field="${t}"]`);r&&n!=null&&(r.value=n)}function a(e,t,r,a,o,s){let c=String(e||``).match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)/);if(c){let e=c[1],l=c[2],u=c[3],d=c[4]===void 0?1:Number(c[4]);i(r,a,n(e,l,u)),i(r,o,Math.round(d*100)),i(r,s,t);return}let l=String(e||``).match(/#[0-9a-fA-F]{3,8}/);l&&(i(r,a,l[0]),i(r,o,100),i(r,s,t))}function o(e,t){if(!t)return;let n=`(rgba?\\([^)]*\\)|#[0-9a-fA-F]{3,8})\\s+(\\d+)%`,r=RegExp(`linear-gradient\\((.*?),\\s*${n}\\s*,\\s*${n}\\s*\\)`),o=String(t).match(r);if(o){let t=o[1];i(e,`type`,`linear`),t.endsWith(`deg`)?(i(e,`direction`,``),i(e,`angle`,t.replace(`deg`,``))):i(e,`direction`,t),a(o[2],o[3],e,`colour1`,`opacity1`,`stop1`),a(o[4],o[5],e,`colour2`,`opacity2`,`stop2`);return}let s=RegExp(`radial-gradient\\((circle|ellipse)\\s+at\\s+(.*?),\\s*${n}\\s*,\\s*${n}\\s*\\)`),c=String(t).match(s);c&&(i(e,`type`,`radial`),i(e,`radialShape`,c[1]),i(e,`radialPosition`,c[2]),a(c[3],c[4],e,`colour1`,`opacity1`,`stop1`),a(c[5],c[6],e,`colour2`,`opacity2`,`stop2`))}function s(e){let t=()=>{let t=[...document.querySelectorAll(`.gjs-sm-sector`)].find(e=>e.textContent.includes(`Advanced Gradient`))?.querySelector(`.gjs-sm-properties`);if(!t||t.querySelector(`[data-gradient-builder]`))return;let n=document.createElement(`div`);n.setAttribute(`data-gradient-builder`,`true`),n.style.padding=`8px`,n.style.width=`100%`,n.style.boxSizing=`border-box`,n.innerHTML=`
      <div class="vstack gap-2">
        <label class="form-label mb-0">Gradient type</label>
        <select class="form-select form-select-sm" data-gradient-field="type">
          <option value="linear">Linear</option>
          <option value="radial">Radial</option>
        </select>
        <div class="row g-2">
          <div class="col-6">
            <label class="form-label mb-0">Angle</label>
            <input class="form-control form-control-sm" type="number" data-gradient-field="angle" value="135" />
          </div>
          <div class="col-6">
            <label class="form-label mb-0">Direction</label>
            <input class="form-control form-control-sm" data-gradient-field="direction" />
          </div>
        </div>
        <div class="row g-2">
          <div class="col-6">
            <label class="form-label mb-0">Radial shape</label>
            <select class="form-select form-select-sm" data-gradient-field="radialShape">
              <option value="circle">Circle</option>
              <option value="ellipse">Ellipse</option>
            </select>
          </div>
          <div class="col-6">
            <label class="form-label mb-0">Radial position</label>
            <input class="form-control form-control-sm" data-gradient-field="radialPosition" value="center" />
          </div>
        </div>
        <div class="row g-2">
          <div class="col-4">
            <label class="form-label mb-0">Colour 1</label>
            <input class="form-control form-control-color w-100" type="color" data-gradient-field="colour1" value="#ffffff" />
          </div>
          <div class="col-4">
            <label class="form-label mb-0">Opacity 1</label>
            <input class="form-control form-control-sm" type="number" min="0" max="100" step="1" data-gradient-field="opacity1" value="100" />
          </div>
          <div class="col-4">
            <label class="form-label mb-0">Stop 1</label>
            <input class="form-control form-control-sm" type="number" min="0" max="100" step="1" data-gradient-field="stop1" value="0" />
          </div>
        </div>
        <div class="row g-2">
          <div class="col-4">
            <label class="form-label mb-0">Colour 2</label>
            <input class="form-control form-control-color w-100" type="color" data-gradient-field="colour2" value="#000000" />
          </div>
          <div class="col-4">
            <label class="form-label mb-0">Opacity 2</label>
            <input class="form-control form-control-sm" type="number" min="0" max="100" step="1" data-gradient-field="opacity2" value="100" />
          </div>
          <div class="col-4">
            <label class="form-label mb-0">Stop 2</label>
            <input class="form-control form-control-sm" type="number" min="0" max="100" step="1" data-gradient-field="stop2" value="100" />
          </div>
        </div>
        <label class="form-label mb-0">Generated CSS</label>
        <input class="form-control form-control-sm" data-gradient-output readonly />
        <button type="button" class="btn btn-sm btn-outline-primary" data-gradient-apply>Apply Gradient</button>
      </div>
    `,t.appendChild(n);let i=()=>{let e=n.querySelector(`[data-gradient-output]`);e&&(e.value=r(n))};n.querySelectorAll(`input, select`).forEach(e=>{e.addEventListener(`input`,i),e.addEventListener(`change`,i)}),n.querySelector(`[data-gradient-apply]`)?.addEventListener(`click`,()=>{let t=e.getSelected();if(!t){window.alert(`Select an element first.`);return}let a=r(n);t.addStyle({"background-image":a}),e.refresh(),i()});let a=e.getSelected();if(a){let e=a.getStyle()[`background-image`]||``;e&&o(n,e)}i()};e.StyleManager.addSector(`advanced-gradient`,{name:`Advanced Gradient`,open:!0,properties:[{name:`Background image`,property:`background-image`,type:`text`,full:!0,defaults:``}]}),e.on(`style:target`,()=>{window.setTimeout(t,100)}),e.on(`component:selected`,()=>{window.setTimeout(t,100)}),e.on(`load`,()=>{window.setTimeout(t,300)})}export{s as installAdvancedGradientControls};