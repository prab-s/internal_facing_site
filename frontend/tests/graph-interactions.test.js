import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { parse } from 'svelte/compiler';
import { attachCurveLabelHighlighting } from '../src/lib/curveLabelHighlighting.js';
import { filterSeriesGraphPayload, seriesGraphFilterRanges } from '../src/lib/seriesGraphFilters.js';

test('clearing targets removes filters and preserves unrelated finder state; zero remains valid', () => {
  const storage = new Map();
  const events = [];
  const window = {
    localStorage: {getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k)},
    dispatchEvent: event => events.push(event)
  };
  vm.runInNewContext(fs.readFileSync(new URL('../../customer_facing/app/static/js/performance-target-state.js', import.meta.url), 'utf8'), {
    window, URLSearchParams, CustomEvent: class {constructor(name, options) {this.detail = options.detail;}}
  });
  const target = window.CustomerFacingPerformanceTarget;
  target.write({airflow: null, pressure: null});
  assert.equal(storage.size, 0);
  target.write({airflow: 0, pressure: 20});
  assert.equal(target.read().airflow, 0);
  assert.equal(target.read().pressure, 20);
  const key = 'customerFacingFinderState';
  const query = new URLSearchParams(storage.get(key));
  query.set('search', 'fan');
  storage.set(key, query.toString());
  target.write({airflow: null, pressure: ' '});
  assert.equal(target.read().airflow, null);
  assert.equal(target.read().pressure, null);
  assert.equal(new URLSearchParams(storage.get(key)).get('search'), 'fan');
  assert.equal(new URLSearchParams(storage.get(key)).has('parameter_filters'), false);
  const count = events.length;
  target.write({});
  assert.equal(events.length, count);
});

test('missing series coordinates do not invent a zero range', () => {
  const payload = {rpmLines: [{id: 1}], rpmPoints: [{rpm_line_id: 1, airflow: null, pressure: null}, {rpm_line_id: 1, airflow: 20, pressure: 30}]};
  assert.equal(seriesGraphFilterRanges(payload).airflow.min, 20);
  assert.equal(filterSeriesGraphPayload(payload, 'both', 0, 0).rpmLines.length, 0);
  assert.equal(filterSeriesGraphPayload(payload, 'both', '', '').rpmLines.length, 1);
});

test('internal cursor hides without coordinates', () => {
  const source = fs.readFileSync(new URL('../src/lib/ECharts.svelte', import.meta.url), 'utf8');
  const fn = parse(source).instance.content.body.find(n => n.type === 'FunctionDeclaration' && n.id.name === 'buildCursorGraphicUpdate');
  const option = {graphic: [{id: 'cursor-point-marker', invisible: false}, {id: 'axis'}]};
  const build = new Function('option', 'chart', 'CURSOR_GRAPHIC_ID', `${source.slice(fn.start, fn.end)}; return buildCursorGraphicUpdate;`)(option, {convertToPixel: () => {throw Error('Hide must not convert coordinates');}}, 'cursor-point-marker');
  assert.equal(build(null, false).graphic[0].invisible, true);
  assert.equal(build(null, false).graphic[1], option.graphic[1]);
});

test('public graph hides cursor, resizes, and cleans up on filter replacement', async () => {
  const frames = new Map(), listeners = new Map(), handlers = new Map();
  let nextFrame = 0, observer, resizeCalls = 0, disposeCalls = 0;
  const updates = [];
  const old = {window: globalThis.window, document: globalThis.document, ResizeObserver: globalThis.ResizeObserver};
  globalThis.window = {
    requestAnimationFrame: fn => {frames.set(++nextFrame, fn); return nextFrame;},
    cancelAnimationFrame: id => frames.delete(id),
    addEventListener: (name, fn) => listeners.set(name, fn),
    removeEventListener: (name, fn) => {if (listeners.get(name) === fn) listeners.delete(name);}
  };
  globalThis.document = {querySelector: () => null, createElement: () => ({getContext: () => null})};
  globalThis.ResizeObserver = class {
    constructor(fn) {this.callback = fn; observer = this;}
    observe(host) {this.host = host;}
    disconnect() {this.disconnected = true;}
  };
  const flush = () => {const pending = [...frames.values()]; frames.clear(); pending.forEach(fn => fn());};
  try {
    const {renderPublicProductGraph} = await import('../src/lib/publicProductGraphRenderer.js');
    const chart = {
      setOption: o => updates.push(o),
      on() {}, off() {}, getZr: () => ({on: (n, f) => handlers.set(n, f), off: n => handlers.delete(n)}),
      convertFromPixel: (_, p) => p, convertToPixel: (_, p) => p,
      resize: () => resizeCalls++, dispose: () => disposeCalls++
    };
    const host = {};
    renderPublicProductGraph({host, payload: {graphMode:'product', rpmLines:[], efficiencyPoints:[]}, echarts:{init:()=>chart}, themeName:'light'});
    handlers.get('mousemove')({offsetX:10, offsetY:20}); flush();
    assert.equal(updates.at(-1).graphic.find(g=>g.id==='cursor-point-marker').invisible, false);
    handlers.get('globalout')(); flush();
    assert.equal(updates.at(-1).graphic.find(g=>g.id==='cursor-point-marker').invisible, true);
    assert.equal(observer.host, host);
    observer.callback(); listeners.get('resize')(); flush();
    assert.equal(resizeCalls, 1);
    observer.callback(); handlers.get('mousemove')({offsetX:1, offsetY:2});
    chart.dispose(); chart.dispose(); flush();
    assert.equal(disposeCalls, 1);
    assert.equal(resizeCalls, 1);
    assert.equal(observer.disconnected, true);
    assert.equal(handlers.size, 0);
    assert.equal(listeners.size, 0);
    assert.equal(frames.size, 0);
  } finally {
    for (const [key,value] of Object.entries(old)) {if(value === undefined) delete globalThis[key]; else globalThis[key] = value;}
  }
});


test('hover keeps the matching curve label emphasized and clears it on exit', () => {
  const handlers = new Map(), actions = [];
  const chart = {
    on: (name, fn) => handlers.set(name, fn),
    off: name => handlers.delete(name),
    dispatchAction: action => actions.push(action)
  };
  const stop = attachCurveLabelHighlighting(chart);
  handlers.get('mouseover')({componentType: 'series', seriesId: 'rpm-curve-0'});
  handlers.get('mouseover')({componentType: 'series', seriesId: 'rpm-curve-1'});
  handlers.get('globalout')();
  assert.deepEqual(actions.map(action => [action.type, ...action.batch.map(item => item.seriesId)]), [
    ['highlight', 'rpm-curve-0', 'rpm-curve-0-label'],
    ['downplay', 'rpm-curve-0', 'rpm-curve-0-label'],
    ['highlight', 'rpm-curve-1', 'rpm-curve-1-label'],
    ['downplay', 'rpm-curve-1', 'rpm-curve-1-label']
  ]);
  stop();
  assert.equal(handlers.size, 0);
});


test('rendered product and series line hovers preserve only the matching label', async () => {
  const echarts = await import('echarts');
  const {buildFullChartOption} = await import('../src/lib/fullChart.js');
  const {LIGHT_CHART_THEME} = await import('../src/lib/chartTheme.js');
  for (const graphMode of ['product', 'series']) {
    const chart = echarts.init(null, null, {renderer: 'svg', ssr: true, width: 800, height: 600});
    try {
      chart.setOption(buildFullChartOption({
        graphMode, chartTheme: LIGHT_CHART_THEME, efficiencyPoints: [],
        rpmLines: [1, 2].map(id => ({id, rpm: id * 1000, ...(graphMode === 'series' ? {line_role: 'low'} : {})})),
        rpmPoints: [1, 2].flatMap(id => [
          {rpm_line_id: id, airflow: 0, pressure: id * 50},
          {rpm_line_id: id, airflow: id * 100, pressure: 0}
        ])
      }));
      const stop = attachCurveLabelHighlighting(chart);
      const models = chart.getModel().getSeries();
      const find = id => models.find(model => model.id === id);
      const label = id => find(id).getData().getItemGraphicEl(0);
      const hover = (id, event) => chart.getZr().handler.dispatchToElement(
        {target: chart.getViewOfSeriesModel(find(id))._polyline}, event, {zrX: 50, zrY: 50}
      );
      for (const index of [0, 1]) {
        hover(`rpm-curve-${index}`, 'mouseover');
        chart._onframe();
        const active = label(`rpm-curve-${index}-label`);
        const other = label(`rpm-curve-${1-index}-label`);
        assert.ok(active.currentStates.includes('emphasis'), graphMode);
        assert.equal(active.style.opacity ?? 1, 1, graphMode);
        assert.ok(other.currentStates.includes('blur'), graphMode);
        assert.equal(other.style.opacity, 0.1, graphMode);
        hover(`rpm-curve-${index}`, 'mouseout');
        chart._onframe();
        assert.equal(active.style.opacity ?? 1, 1);
        assert.equal(other.style.opacity ?? 1, 1);
      }
      stop();
    } finally { chart.dispose(); }
  }
});
