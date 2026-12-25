const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = readFileSync(resolve(__dirname, '../flux/public/app.js'), 'utf8');
// Exercise the real request wrapper and Add handler without starting the app's polling loop.
const apiSource = source.slice(source.indexOf("const API = 'api/v2/';"), source.indexOf('/* ================= state'));
const addSource = source.slice(source.indexOf('async function addDialog('), source.indexOf('/* drag & drop + paste */'));
const magnet = 'magnet:?xt=urn:btih:13172EA252A5D135C62D5A1D7110A7F38DF97168&dn=Sweet%20Charity';

async function submit(response, { urls = magnet, files = [], pickedFiles, expectedRequests = 1 } = {}) {
  const fields = new Map();
  const field = selector => {
    if (!fields.has(selector)) fields.set(selector, { value: '', checked: selector === '#a-start', classList: { add() {}, remove() {} }, click() {} });
    return fields.get(selector);
  };
  const notices = [];
  const requests = [];
  let modal;
  const context = vm.createContext({
    FormData, URLSearchParams,
    fetch: async (url, options) => { requests.push({ url, options }); return response; },
    $: field,
    h: () => ({}),
    esc: String,
    I: { folder: '', x: '' },
    S: { prefs: {}, categories: {}, tags: [] },
    store: { get: () => ({}), set() {} },
    savePathSuggestions: () => [],
    dialog: options => { modal = options; },
    toast: (message, error = false) => notices.push({ message, error }),
    run: promise => promise,
  });
  vm.runInContext(`${apiSource}\nlet pendingFiles = [];\n${addSource}`, context);
  await context.addDialog({ urls, files });
  if (pickedFiles) {
    field('#a-drop').onclick();
    field('#file-in').files = pickedFiles;
    field('#file-in').onchange();
  }
  const result = await modal.actions[1].onClick();
  assert.equal(requests.length, expectedRequests);
  if (expectedRequests) {
    assert.equal(requests[0].url, 'api/v2/torrents/add');
    assert.equal(requests[0].options.body.get('urls'), urls || null);
  }
  return { result, notices, requests };
}

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('5.2 JSON success with failure_count: 0 closes the dialog and reports success', async () => {
  const { result, notices } = await submit(json({ success_count: 1, failure_count: 0, pending_count: 0, added_torrent_ids: ['13172ea252a5d135c62d5a1d7110a7f38df97168'] }));
  assert.notEqual(result, false);
  assert.deepEqual(notices, [{ message: 'Torrent added', error: false }]);
});

test('legacy Ok. remains successful', async () => {
  const { result, notices } = await submit(new Response('Ok.'));
  assert.notEqual(result, false);
  assert.deepEqual(notices, [{ message: 'Torrent added', error: false }]);
});

test('legacy Fails. keeps the dialog open', async () => {
  const { result, notices } = await submit(new Response('Fails.'));
  assert.equal(result, false);
  assert.equal(notices[0].error, true);
});

test('HTTP errors propagate without reporting success', async () => {
  await assert.rejects(submit(new Response('Conflict', { status: 409 })), error => error.status === 409);
});

test('202 pending URL submissions are reported as pending', async () => {
  const { result, notices } = await submit(json({ success_count: 0, failure_count: 0, pending_count: 1, added_torrent_ids: [] }, 202));
  assert.notEqual(result, false);
  assert.deepEqual(notices, [{ message: '1 torrent pending', error: false }]);
});

test('partial success reports actual counts instead of claiming every input was added', async () => {
  const { result, notices } = await submit(json({ success_count: 1, failure_count: 1, pending_count: 1 }), { urls: `${magnet}\ninvalid\nhttps://example.test/a.torrent` });
  assert.notEqual(result, false);
  assert.deepEqual(notices, [{ message: 'Torrent added · 1 torrent pending · 1 failed (duplicate or invalid?)', error: true }]);
});

test('JSON all-failed submissions keep the dialog open', async () => {
  const { result, notices } = await submit(json({ success_count: 0, failure_count: 1, pending_count: 0 }));
  assert.equal(result, false);
  assert.equal(notices[0].error, true);
});

test('JSON success for an uploaded torrent uses the same handler', async () => {
  const file = new File(['test fixture'], 'example.torrent');
  const { result, notices } = await submit(json({ success_count: 1, failure_count: 0, pending_count: 0 }), { urls: '', files: [file] });
  assert.notEqual(result, false);
  assert.deepEqual(notices, [{ message: 'Torrent added', error: false }]);
});

test('the picker accepts torrent filenames regardless of MIME type or extension case', async () => {
  const pickedFiles = [new File(['fixture'], 'example.torrent'), new File(['fixture'], 'SECOND.TORRENT', { type: 'application/octet-stream' })];
  const { notices, requests } = await submit(json({ success_count: 2, failure_count: 0, pending_count: 0 }), { urls: '', pickedFiles });
  assert.deepEqual(requests[0].options.body.getAll('torrents').map(f => f.name), ['example.torrent', 'SECOND.TORRENT']);
  assert.deepEqual(notices, [{ message: '2 torrents added', error: false }]);
});

test('the picker excludes other extensions while retaining valid torrent files', async () => {
  const pickedFiles = [new File(['fixture'], 'example.torrent'), new File(['fixture'], 'example.txt')];
  const { notices, requests } = await submit(json({ success_count: 1, failure_count: 0, pending_count: 0 }), { urls: '', pickedFiles });
  assert.deepEqual(requests[0].options.body.getAll('torrents').map(f => f.name), ['example.torrent']);
  assert.deepEqual(notices, [{ message: 'Only .torrent files can be added', error: true }, { message: 'Torrent added', error: false }]);
});

test('selecting only non-torrent files does not send an upload request', async () => {
  const { result, notices } = await submit(new Response('Ok.'), { urls: '', pickedFiles: [new File(['fixture'], 'example.torrent.txt')], expectedRequests: 0 });
  assert.equal(result, false);
  assert.ok(notices.some(n => n.message === 'Only .torrent files can be added' && n.error));
});
