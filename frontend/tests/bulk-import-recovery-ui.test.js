import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, compile } from 'svelte/compiler';
const filename = new URL('../src/routes/bulk-actions/+page.svelte', import.meta.url);
const source = readFileSync(filename, 'utf8');
const declarations = parse(source).instance.content.body.filter((node) => node.type === 'FunctionDeclaration');
const functions = (names) => declarations.filter((node) => names.includes(node.id.name)).map((node) => source.slice(node.start, node.end)).join('\n');

test('tracking remembers a user-scoped job ID and ignores updates after logout', () => {
  const writes = [];
  const state = new Function('localStorage', `
    const $auth = { authenticated: true, username: 'admin' };
    let destroyed = false, workbookJob = null, workbookConnectionMessage = '';
    ${functions(['workbookTrackingOptions'])}
    const options = workbookTrackingOptions();
    return { options, logout: () => { $auth.authenticated = false; }, state: () => workbookJob };
  `)({ setItem: (...args) => writes.push(args) });
  state.options.onUpdate({ id: 'a'.repeat(32), status: 'running' });
  assert.deepEqual(writes, [['bulk-workbook-job:admin', 'a'.repeat(32)]]);
  state.logout();
  state.options.onUpdate({ id: 'b'.repeat(32), status: 'completed' });
  assert.equal(writes.length, 1);
  assert.equal(state.options.isCancelled(), true);
});

test('selecting failed sheets excludes successful sheets without submitting anything', () => {
  const state = new Function(`
    let workbookRetrySheetNames = null;
    let workbookReport = { sheet_normalizations: [{ sheet_name: 'good' }, { sheet_name: 'bad', error: 'Invalid value' }] };
    let workbookMappings = [{ sheet_name: 'good', include_in_import: true }, { sheet_name: 'bad', include_in_import: true }];
    const showSuccess = () => {};
    ${functions(['selectFailedWorkbookSheets'])}
    selectFailedWorkbookSheets();
    return { workbookMappings, workbookRetrySheetNames };
  `)();
  assert.deepEqual(state.workbookMappings.map((row) => row.include_in_import), [false, true]);
  assert.deepEqual(state.workbookRetrySheetNames, ['bad']);
});

test('reconnect failures retain the known job for the manual status button', async () => {
  const job = { id: 'a'.repeat(32), status: 'running' };
  const state = new Function('resumeBulkWorkbookImport', `
    let workbookJob = null, workbookBusy = false, workbookError = '', workbookConnectionMessage = '', workbookReport = null, destroyed = false;
    const workbookFiles = [];
    const workbookTrackingOptions = () => ({});
    ${functions(['resumeWorkbookStatus'])}
    return { resume: () => resumeWorkbookStatus('${job.id}'), state: () => ({ workbookJob, workbookBusy, workbookError }) };
  `)(async () => { const error = new Error('Offline'); error.job = job; throw error; });
  await state.resume();
  assert.equal(state.state().workbookJob.id, job.id);
  assert.equal(state.state().workbookBusy, false);
  assert.equal(state.state().workbookError, 'Offline');
});

test('Bulk Actions page compiles with recovery controls', () => {
  assert.doesNotThrow(() => compile(source, { filename: filename.pathname, generate: 'client' }));
});
