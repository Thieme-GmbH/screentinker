'use strict';

/*
 * The Settings page is complete in German: every key that views/settings.js and the local modules they
 * import (followed recursively) use has an en.js and a de.js entry. Keys are found three ways, because
 * many are not spelled out in a t() call: t('key') and tn('key') (both plural forms), a quoted literal
 * that is an en.js key (option lists and maps hold keys), and the families the code builds from a
 * value ('review.status.' + status, `slides.kind.${kind}`), counted when the code names the prefix.
 * Other locales fall back to English (AGENTS.md).
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..', 'frontend', 'js');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const ENTRIES = ['views/settings.js'];
const FAMILIES = ['widget.type.', 'templates.filter_status_', 'templates.filter_orientation_', 'menu.starter.', 'menu.theme.',
  'data_sources.every_', 'data_sources.auth_', 'pos.connect_', 'data_sources.kind.', 'data_sources.tag.', 'data_sources.pitch.',
  'review.status.', 'device.event.', 'sv.explain.', 'dashboard.field.', 'slides.kind.', 'slides.aspect.'];

// The views and every local module they pull in, statically or with import().
function moduleGraph(entries) {
  const seen = new Set();
  const stack = [...entries];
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

test('every key the Settings page uses is in en.js and de.js', () => {
  const enKeys = new Set([...read('i18n/en.js').matchAll(/^\s*'([^']+)':/gm)].map((m) => m[1]));
  const files = moduleGraph(ENTRIES);
  const keys = new Set();
  let all = '';
  for (const f of files) {
    const src = read(f);
    all += src;
    // A key ending in '.' is a prefix ('review.status.' + status), covered by FAMILIES.
    for (const m of src.matchAll(/\bt\(\s*'([a-zA-Z0-9_.-]+)'/g)) if (!m[1].endsWith('.')) keys.add(m[1]);
    for (const m of src.matchAll(/\btn\(\s*'([a-zA-Z0-9_.-]+)'/g)) { keys.add(`${m[1]}_one`); keys.add(`${m[1]}_other`); }
    for (const m of src.matchAll(/['"`]([a-zA-Z0-9_]+\.[a-zA-Z0-9_.-]+)['"`]/g)) if (enKeys.has(m[1])) keys.add(m[1]);
  }
  const used = FAMILIES.filter((p) => all.includes(p) || all.includes(`${p.slice(0, -1)}_\${`) || all.includes(`${p}\${`));
  for (const k of enKeys) if (used.some((p) => k.startsWith(p))) keys.add(k);
  assert.ok(keys.size > 900, `found only ${keys.size} keys`);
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

/*
 * Text that was hardcoded English. Left in English on purpose: the widget sandbox disable dialog (its
 * exact wording is a security warning, guarded by widget-sandbox-ui-guardrails), the hosted AI credits
 * section, and Platform > System's instance storage card (mountInstanceStorage).
 */
test('the Settings text that was hardcoded English stays translated', () => {
  const settings = read('views/settings.js');
  for (const s of ['<h3>Documents</h3>', '<h3>Security</h3>', '<h3>Install statistics</h3>', 'PDF import resolution</div>',
    "'Isolation enabled'", 'Share install statistics', "showToast('No active workspace'"]) {
    assert.ok(!settings.includes(s), `settings.js: ${s}`);
  }
  const m365 = read('components/m365-settings.js');
  for (const s of ['Client secret value</label>', "showToast('Microsoft 365 saved'", 'Service account JSON key</label>', "showToast('Google Drive saved'"]) {
    assert.ok(!m365.includes(s), `m365-settings.js: ${s}`);
  }
  // The Settings card and the add/edit form; Platform > System's instance card is out of scope.
  const storage = read('components/storage-settings.js');
  const instance = storage.indexOf('export async function mountInstanceStorage');
  const outside = storage.slice(0, instance) + storage.slice(storage.indexOf('async function testProfile('));
  for (const s of ['<h3>Where media is stored</h3>', '>Add storage profile<', "'Copy started'", 'Belongs to</label>', 'Read priority <span']) {
    assert.ok(!outside.includes(s), `storage-settings.js: ${s}`);
  }
});
