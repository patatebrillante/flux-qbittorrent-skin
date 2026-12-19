const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const { Script } = require('node:vm');

const root = resolve(__dirname, '..');
const demo = readFileSync(resolve(root, 'docs/index.html'), 'utf8');

test('the generated demo embeds the current app and mock sources verbatim', () => {
  for (const name of ['app.js', 'mock.js']) {
    const source = readFileSync(resolve(root, 'flux/public', name), 'utf8');
    assert.ok(demo.includes(source), `${name} must be embedded without rewriting dollar signs or other source text`);
  }
});

test('all inline scripts in the generated demo parse successfully', () => {
  const scripts = [...demo.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)];
  assert.ok(scripts.length >= 2, 'expected embedded mock and app scripts');
  for (const [index, match] of scripts.entries()) {
    assert.doesNotThrow(() => new Script(match[1], { filename: `docs/index.html:script-${index + 1}` }));
  }
});
