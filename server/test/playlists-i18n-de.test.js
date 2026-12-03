'use strict';

/*
 * The Playlists page is complete in German: every key it and the components it draws use (smart
 * rules, head office slots, review bar, item conditions, the library frame, getting started) has a
 * de.js entry, plural forms included. Other locales fall back to English (AGENTS.md), so only en
 * and de are checked here.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..', 'frontend', 'js');
const FILES = [
  'views/playlists.js',
  'components/smart-rules.js',
  'components/corporate-ui.js',
  'components/corporate-slot-dialog.js',
  'components/playlist-layout.js',
  'components/campaign-editor.js',
  'components/approval-actions.js',
  'components/content-picker.js',
  'components/library/resource-library.js',
  'components/getting-started.js',
];

function usedKeys() {
  const keys = new Set();
  for (const f of FILES) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of src.matchAll(/\bt\(\s*'([a-zA-Z0-9_.-]+)'/g)) keys.add(m[1]);
    for (const m of src.matchAll(/\btn\(\s*'([a-zA-Z0-9_.-]+)'/g)) { keys.add(`${m[1]}_one`); keys.add(`${m[1]}_other`); }
  }
  return keys;
}

test('every key the Playlists page uses is in en.js and de.js', () => {
  const keys = usedKeys();
  assert.ok(keys.size > 400, `found only ${keys.size} keys`);
  for (const f of ['en.js', 'de.js']) {
    const src = fs.readFileSync(path.join(ROOT, 'i18n', f), 'utf8');
    const missing = [...keys].filter((k) => !src.includes(`'${k}':`));
    assert.deepEqual(missing, [], `${f} is missing ${missing.join(', ')}`);
  }
});

test('de.js has no key twice (a later duplicate would silently win)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'i18n', 'de.js'), 'utf8');
  const seen = new Set(); const dup = [];
  for (const m of src.matchAll(/^\s*'([^']+)':/gm)) { if (seen.has(m[1])) dup.push(m[1]); seen.add(m[1]); }
  assert.deepEqual(dup, []);
});
