import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/lib/api.js', import.meta.url), 'utf8')
  .replace("import { API_BASE } from '#lib/config.js';", "const API_BASE = '/api';");
let moduleId = 0;
async function api() {
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}#${moduleId++}`);
}
function responses(t, values) {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    requests.push({ path, options });
    assert.ok(values.length, `Unexpected request: ${path}`);
    const value = values.shift();
    if (value instanceof Error) throw value;
    return Response.json(value);
  });
  return requests;
}

test('workbook import uploads once, polls, and reads its final sheet report', async (t) => {
  const { runBulkWorkbookImport } = await api();
  const reportId = 'a'.repeat(32);
  const requests = responses(t, [
    { csrf_token: 'token' }, { id: 'job', status: 'running' },
    { id: 'job', status: 'completed', result_download_url: `/api/bulk-import/reports/${reportId}` },
    { created_products: 20, errors: ['Sheet 21 failed'] }
  ]);
  const updates = [];
  const report = await runBulkWorkbookImport([new File(['data'], 'AX5.xlsx')], {
    downsampleImportedCurves: true, downsamplePointCount: 5,
    manifestJson: { defaults: { series_name: 'AX5' } },
    onUpdate: (job) => updates.push(job.status)
  });
  assert.equal(report.created_products, 20);
  assert.deepEqual(report.errors, ['Sheet 21 failed']);
  assert.deepEqual(updates, ['running', 'completed']);
  assert.match(requests[1].path, /^\/api\/bulk-import\/jobs\?/);
  assert.match(requests[1].path, /downsample_imported_curves=true/);
  assert.equal(requests[1].options.body.get('files').name, 'AX5.xlsx');
  assert.equal(JSON.parse(requests[1].options.body.get('manifest_json')).defaults.series_name, 'AX5');
  assert.equal(requests[2].path, '/api/maintenance/jobs/job');
  assert.equal(requests[3].path, `/api/bulk-import/reports/${reportId}`);
});

test('failed workbook jobs surface the server error without fetching a report', async (t) => {
  const { runBulkWorkbookImport } = await api();
  const requests = responses(t, [{ csrf_token: 'token' }, { id: 'job', status: 'failed', error: 'Bad workbook' }]);
  await assert.rejects(runBulkWorkbookImport([]), /Bad workbook/);
  assert.equal(requests.length, 2);
});

test('leaving the page stops status polling without starting another import', async (t) => {
  const { runBulkWorkbookImport } = await api();
  const requests = responses(t, [{ csrf_token: 'token' }, { id: 'job', status: 'running' }]);
  await assert.rejects(runBulkWorkbookImport([], { isCancelled: () => true }), /server job continues/);
  assert.equal(requests.length, 2);
});

test('resuming a saved job survives transient read failures without another upload', async (t) => {
  const { resumeBulkWorkbookImport } = await api();
  const jobId = 'b'.repeat(32), reportId = 'c'.repeat(32);
  const requests = responses(t, [
    { id: jobId, status: 'running' },
    new TypeError('Network unavailable'),
    { id: jobId, status: 'completed', result_download_url: `/api/bulk-import/reports/${reportId}` },
    { created_products: 12, finalization_failures: [] }
  ]);
  const connection = [];
  const report = await resumeBulkWorkbookImport(jobId, { pollIntervalMs: 0, onConnectionIssue: (message) => connection.push(message) });
  assert.equal(report.created_products, 12);
  assert.equal(report.report_id, reportId);
  assert.ok(connection.some((message) => message.includes('Reconnecting')));
  assert.ok(requests.every((request) => !request.options?.method || request.options.method === 'GET'));
  assert.ok(requests.slice(0, 3).every((request) => request.path === `/api/maintenance/jobs/${jobId}`));
});

test('exhausted read retries preserve the job ID for a later reconnect', async (t) => {
  const { resumeBulkWorkbookImport } = await api();
  const jobId = 'd'.repeat(32);
  const requests = responses(t, [new TypeError('Offline'), new TypeError('Offline'), new TypeError('Offline')]);
  await assert.rejects(resumeBulkWorkbookImport(jobId, { pollIntervalMs: 0 }), (error) => {
    assert.equal(error.job.id, jobId);
    return true;
  });
  assert.equal(requests.length, 3);
});

test('authentication errors do not retry indefinitely or start an import', async (t) => {
  const { resumeBulkWorkbookImport } = await api();
  const failure = new Error('Authentication required');
  failure.status = 401;
  const requests = responses(t, [failure]);
  await assert.rejects(resumeBulkWorkbookImport('e'.repeat(32), { pollIntervalMs: 0 }), /Authentication required/);
  assert.equal(requests.length, 1);
});

test('graph retry submits only the report identifier and returns the new report', async (t) => {
  const { retryBulkWorkbookFinalization } = await api();
  const reportId = 'f'.repeat(32), nextReportId = '1'.repeat(32);
  const requests = responses(t, [
    { csrf_token: 'token' },
    { id: 'a'.repeat(32), status: 'completed', result_download_url: `/api/bulk-import/reports/${nextReportId}` },
    { created_products: 2, finalization_failures: [] }
  ]);
  const report = await retryBulkWorkbookFinalization(reportId);
  assert.equal(report.report_id, nextReportId);
  assert.equal(requests[1].path, `/api/bulk-import/reports/${reportId}/retry-finalization`);
  assert.equal(requests[1].options.method, 'POST');
  assert.equal(requests[1].options.body, undefined);
});
