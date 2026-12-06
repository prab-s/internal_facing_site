import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'svelte/compiler';
import { rememberProductChooserState, takeProductChooserState } from '../src/lib/editor/productChooserState.js';

const source = readFileSync(new URL('../src/lib/editor/ProductWorkspace.svelte', import.meta.url), 'utf8');
const statements = parse(source).instance.content.body;
const productTypes = [{ key: 'fan', label: 'Fan' }];
const seriesRecords = [{ id: 12, name: 'AX5', product_type_key: 'fan' }];
const products = [{ id: 151, model: 'Old', series_id: 5, product_type_key: 'fan' }];
const product = { id: 151, model: 'Updated', series_id: 12, product_type_key: 'fan', parameter_groups: ['private form data'] };
const snapshot = () => ({ product, products, productTypes, seriesRecords });

test('Done carries the latest saved product into synchronously initialized dropdowns', () => {
  const done = statements.find((node) => node.type === 'FunctionDeclaration' && node.id.name === 'returnToEditorHome');
  const destinations = [];
  new Function('rememberProductChooserState', 'goto', 'currentProduct', 'products', 'productTypes', 'seriesRecords', `
    let editingProductId = 151, selectedProductId = 151, productForm = { series_id: 5 };
    ${source.slice(done.start, done.end)}
    returnToEditorHome();
  `)(rememberProductChooserState, (url) => destinations.push(url), product, products, productTypes, seriesRecords);
  assert.equal(destinations[0], '/editor/edit?product=151&series=12&selectionOnly=1');

  const names = ['restoredChooser', 'products', 'productTypes', 'seriesRecords', 'editExistingProductTypeKey', 'editExistingSeriesId'];
  const declarations = statements.filter((node) => node.type === 'VariableDeclaration' && names.includes(node.declarations[0]?.id?.name));
  const state = new Function('takeProductChooserState', `
    const initialSelectionOnly = true, initialProductId = '151';
    ${declarations.map((node) => source.slice(node.start, node.end)).join('\n')}
    return { products, productTypes, seriesRecords, editExistingProductTypeKey, editExistingSeriesId };
  `)(takeProductChooserState);
  assert.equal(state.editExistingProductTypeKey, 'fan');
  assert.equal(state.editExistingSeriesId, 12);
  assert.equal(state.products.find((item) => item.id === 151).model, 'Updated');
  assert.deepEqual(state.productTypes, productTypes);
  assert.deepEqual(state.seriesRecords, seriesRecords);
  assert.equal(state.products[0].parameter_groups, undefined);
  assert.equal(takeProductChooserState(151), null);
});

test('handoff is single use and never restores a different product', () => {
  rememberProductChooserState(snapshot());
  assert.equal(takeProductChooserState(999), null);
  assert.equal(takeProductChooserState(151), null);
});

test('products without a series keep the All series selection', () => {
  rememberProductChooserState({ ...snapshot(), product: { ...product, series_id: null } });
  const state = takeProductChooserState(151);
  assert.equal(state.seriesId, '');
  assert.equal(state.products[0].series_id, null);
});
