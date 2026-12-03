'use strict';

/*
 * The Widgets page is complete in German: every key that views/widgets.js and the local modules it
 * imports use (followed recursively: templates, the widget editors, the library frame, data sources)
 * has an en.js and a de.js entry. Keys are found three ways, because many are not spelled out in a
 * t() call: t('key') and tn('key'), a quoted literal that is an en.js key (option lists hold keys),
 * and the families built from a value (widget.type.<id>.name, menu.theme.<theme>, ...). Other
 * locales fall back to English (AGENTS.md).
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..', 'frontend', 'js');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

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

const FAMILIES = ['widget.type.', 'templates.filter_status_', 'templates.filter_orientation_', 'menu.starter.', 'menu.theme.',
  'data_sources.every_', 'data_sources.auth_', 'pos.connect_', 'data_sources.kind.', 'data_sources.tag.', 'data_sources.pitch.', 'review.status.'];

test('every key the Widgets page uses is in en.js and de.js', () => {
  const enSrc = read('i18n/en.js');
  const enKeys = new Set([...enSrc.matchAll(/^\s*'([^']+)':/gm)].map((m) => m[1]));
  const keys = new Set();
  for (const f of moduleGraph('views/widgets.js')) {
    const src = read(f);
    // A key ending in '.' is a prefix ('review.status.' + status), covered by FAMILIES.
    for (const m of src.matchAll(/\bt\(\s*'([a-zA-Z0-9_.-]+)'/g)) if (!m[1].endsWith('.')) keys.add(m[1]);
    for (const m of src.matchAll(/\btn\(\s*'([a-zA-Z0-9_.-]+)'/g)) { keys.add(`${m[1]}_one`); keys.add(`${m[1]}_other`); }
    for (const m of src.matchAll(/['"`]([a-zA-Z0-9_]+\.[a-zA-Z0-9_.-]+)['"`]/g)) if (enKeys.has(m[1])) keys.add(m[1]);
  }
  for (const k of enKeys) if (FAMILIES.some((p) => k.startsWith(p))) keys.add(k);
  assert.ok(keys.size > 1000, `found only ${keys.size} keys`);
  for (const f of ['en.js', 'de.js']) {
    const src = read(`i18n/${f}`);
    const missing = [...keys].filter((k) => !src.includes(`'${k}':`));
    assert.deepEqual(missing, [], `${f} is missing ${missing.join(', ')}`);
  }
});

test('de.js has no key twice (a later duplicate would silently win)', () => {
  const seen = new Set(); const dup = [];
  for (const m of read('i18n/de.js').matchAll(/^\s*'([^']+)':/gm)) { if (seen.has(m[1])) dup.push(m[1]); seen.add(m[1]); }
  assert.deepEqual(dup, []);
});
