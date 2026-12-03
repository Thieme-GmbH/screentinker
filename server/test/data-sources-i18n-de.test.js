'use strict';

/*
 * The Data Sources page is complete in German: every key views/data-sources.js and the local modules
 * it imports use has an en.js and a de.js entry, including the connector names, tags and pitches it
 * builds from the connector type (data_sources.kind/tag/pitch.<type>). Other locales fall back to
 * English (AGENTS.md).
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

test('every key the Data Sources page uses is in en.js and de.js', () => {
  const enKeys = new Set([...read('i18n/en.js').matchAll(/^\s*'([^']+)':/gm)].map((m) => m[1]));
  const keys = new Set();
  for (const f of moduleGraph('views/data-sources.js')) {
    const src = read(f);
    for (const m of src.matchAll(/\bt\(\s*'([a-zA-Z0-9_.-]+)'/g)) keys.add(m[1]);
    for (const m of src.matchAll(/\btn\(\s*'([a-zA-Z0-9_.-]+)'/g)) { keys.add(`${m[1]}_one`); keys.add(`${m[1]}_other`); }
    // A quoted key in a list or map (an option table holds keys, not text).
    for (const m of src.matchAll(/['"`]([a-zA-Z0-9_]+\.[a-zA-Z0-9_.-]+)['"`]/g)) if (enKeys.has(m[1])) keys.add(m[1]);
  }
  // Built from a value: kind/tag/pitch.<type>, every_<minutes>, auth_<type>, pos.connect_<mode>.
  const FAMILIES = ['data_sources.kind.', 'data_sources.tag.', 'data_sources.pitch.', 'data_sources.every_', 'data_sources.auth_', 'pos.connect_'];
  for (const k of enKeys) if (FAMILIES.some((p) => k.startsWith(p))) keys.add(k);
  assert.ok(keys.size > 200, `found only ${keys.size} keys`);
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
