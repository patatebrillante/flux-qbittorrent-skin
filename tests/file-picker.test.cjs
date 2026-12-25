const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = readFileSync(resolve(__dirname, '../flux/public/app.js'), 'utf8');
const configureSource = source.slice(source.indexOf('function configureFilePicker()'), source.indexOf('/* ================= icons'));
const originalAccept = '.torrent,application/x-bittorrent';

function acceptedTypes(navigator) {
  const input = { accept: originalAccept };
  vm.runInNewContext(`${configureSource}\nconfigureFilePicker();`, { navigator, $: selector => { assert.equal(selector, '#file-in'); return input; } });
  return input.accept;
}

for (const platform of ['iPhone', 'iPad']) {
  test(`${platform} omits the MIME hint like the stock qBittorrent WebUI`, () => {
    assert.equal(acceptedTypes({ platform, maxTouchPoints: 5 }), '.torrent');
  });
}

test('iPadOS reporting MacIntel gets the same compatibility override', () => {
  assert.equal(acceptedTypes({ platform: 'MacIntel', maxTouchPoints: 5 }), '.torrent');
});

test('desktop browsers retain their existing file filter', () => {
  for (const platform of ['MacIntel', 'Win32', 'Linux x86_64']) assert.equal(acceptedTypes({ platform, maxTouchPoints: 0 }), originalAccept);
});

test('the platform override supports userAgentData when available', () => {
  assert.equal(acceptedTypes({ userAgentData: { platform: 'iPhone' }, platform: '', maxTouchPoints: 5 }), '.torrent');
});

test('startup configures the file picker', () => {
  assert.match(source, /function bind\(\)\s*\{\s*configureFilePicker\(\);/);
});
