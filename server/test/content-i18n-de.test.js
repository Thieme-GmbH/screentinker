'use strict';

/*
 * The Content page is complete in German: every key that views/content-library.js and the local
 * modules it imports (followed recursively: library frame, add content, inspector, uploads, Canva,
 * history, cloud folders) use has an en.js and a de.js entry, plural forms included. Other locales
 * fall back to English (AGENTS.md). Also: the Cloud folders modal has no hardcoded English left.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..', 'frontend', 'js');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// The view and every local module it pulls in, statically or with import().
function moduleGraph(entry) {
  const seen = new Set();
  const stack = [entry];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    for (const m of read(f).matchAll(/(?:from|import\()\s*'(\.{1,2}\/[^']+\.js)'/g)) {
      const r = path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1]));
      if (r === 'i18n.js' || r === 'api.js' || r === 'app.js' || r.startsWith('i18n/')) continue;
      if (fs.existsSync(path.join(ROOT, r))) stack.push(r);
    }
  }
  return [...seen];
}

test('every key the Content page uses is in en.js and de.js', () => {
  const files = moduleGraph('views/content-library.js');
  assert.ok(files.includes('components/m365-settings.js'), 'the cloud folders modal is part of the page');
  const keys = new Set();
  for (const f of files) {
    const src = read(f);
    for (const m of src.matchAll(/\bt\(\s*'([a-zA-Z0-9_.-]+)'/g)) if (!m[1].endsWith('.')) keys.add(m[1]);
    for (const m of src.matchAll(/\btn\(\s*'([a-zA-Z0-9_.-]+)'/g)) { keys.add(`${m[1]}_one`); keys.add(`${m[1]}_other`); }
  }
  // history-modal builds 'review.status.' + status.
  for (const m of read('i18n/en.js').matchAll(/'(review\.status\.[a-z_]+)':/g)) keys.add(m[1]);
  assert.ok(keys.size > 500, `found only ${keys.size} keys`);
  for (const f of ['en.js', 'de.js']) {
    const src = read(`i18n/${f}`);
    const missing = [...keys].filter((k) => !src.includes(`'${k}':`));
    assert.deepEqual(missing, [], `${f} is missing ${missing.join(', ')}`);
  }
});

test('the Cloud folders modal has no hardcoded English left', () => {
  const src = read('components/m365-settings.js');
  const modal = src.slice(src.indexOf('function summaryLine('));
  for (const s of ['Cloud folders</h3>', '>Close<', 'Loading…', 'No folders yet', 'Sync now<', 'Stop syncing<', 'Add folder<',
    "'Syncing…'", 'Folder link<', 'Seconds per image', "'Waiting for the first sync…'", '} added`']) {
    assert.ok(!modal.includes(s), `hardcoded: ${s}`);
  }
  // when() names a missing timestamp; it is shown in the modal's sync line.
  assert.ok(!src.includes(": 'never')"), 'when() still says never in English');
});

test('de.js has no key twice (a later duplicate would silently win)', () => {
  const seen = new Set(); const dup = [];
  for (const m of read('i18n/de.js').matchAll(/^\s*'([^']+)':/gm)) { if (seen.has(m[1])) dup.push(m[1]); seen.add(m[1]); }
  assert.deepEqual(dup, []);
});
