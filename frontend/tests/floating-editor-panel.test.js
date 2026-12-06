import test from 'node:test';
import assert from 'node:assert/strict';
import { floatingEditorPanel } from '../src/lib/editor/floatingEditorPanel.js';

function environment(t) {
  const originals = Object.fromEntries(['document', 'window', 'ResizeObserver'].map((key) => [key, globalThis[key]]));
  const padding = new Map();
  const spacers = [];
  const listeners = new Map();
  let resize, disconnected = false;
  const body = { append() {}, prepend() {} };
  const main = { prepend(node) { main.spacer = node; } };
  globalThis.document = {
    body,
    documentElement: { style: { getPropertyValue: (key) => padding.get(key) || '', setProperty: (key, value) => padding.set(key, value) } },
    querySelector: () => ({ getBoundingClientRect: () => ({ bottom: 104 }) }),
    createElement: () => {
      const spacer = { style: {}, setAttribute() {}, remove() { spacer.removed = true; } };
      spacers.push(spacer);
      return spacer;
    }
  };
  globalThis.window = { innerHeight: 800, addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: (name) => listeners.delete(name) };
  globalThis.ResizeObserver = class { constructor(fn) { resize = fn; } observe() {} disconnect() { disconnected = true; } };
  t.after(() => { for (const [key, value] of Object.entries(originals)) { if (value === undefined) delete globalThis[key]; else globalThis[key] = value; } });
  const node = { style: {}, classList: { add() {} }, closest: () => main, getBoundingClientRect: () => ({ height: 60, top: 120, bottom: 784 }), remove() { node.removed = true; } };
  return { node, padding, spacers, main, listeners, resize: () => resize(), disconnected: () => disconnected };
}

test('bottom toolbar reserves more space when buttons wrap and restores scrolling on removal', (t) => {
  const env = environment(t);
  env.padding.set('scroll-padding-bottom', '12px');
  const panel = floatingEditorPanel(env.node);
  assert.equal(env.spacers[0].style.height, '92px');
  env.node.getBoundingClientRect = () => ({ height: 144, bottom: 784 });
  env.resize();
  assert.equal(env.spacers[0].style.height, '176px');
  assert.equal(env.padding.get('scroll-padding-bottom'), '176px');
  panel.destroy();
  assert.equal(env.padding.get('scroll-padding-bottom'), '12px');
  assert.equal(env.disconnected(), true);
  assert.equal(env.listeners.size, 0);
  assert.equal(env.spacers[0].removed, true);
  assert.equal(env.node.removed, true);
});

test('notifications stay below the header and reserve space inside main content', (t) => {
  const env = environment(t);
  const panel = floatingEditorPanel(env.node, 'top');
  assert.equal(env.node.style.top, '120px');
  assert.equal(env.main.spacer, env.spacers[0]);
  assert.equal(env.padding.get('scroll-padding-top'), '196px');
  panel.destroy();
});
