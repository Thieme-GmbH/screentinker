'use strict';

/*
 * The Devices pages are complete in German: every key that views/dashboard.js and views/device-detail.js and the local modules they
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
const ENTRIES = ['views/dashboard.js', 'views/device-detail.js'];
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

test('every key the Devices pages uses is in en.js and de.js', () => {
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

test('the text that was hardcoded English stays translated', () => {
  const detail = read('views/device-detail.js');
  for (const s of ["alt = 'Current screen'", '>Send overlay<', '>Clear overlay<', '`Overlay sent (', "'Screen off', 'device.toast", "'Clear update cache', 'device.toast",
    '>Frame-rate diagnostic', '>Long frames<', '>Worst stall<', "'no report yet'", "'recent stalls: '"]) {
    assert.ok(!detail.includes(s), `device-detail.js: ${s}`);
  }
  assert.ok(!read('views/dashboard.js').includes('No screens shared from this server.'));
  assert.ok(!read('views/dashboard.js').includes('>Video Walls<'));
  assert.ok(!read('socket.js').includes("'Connected'"));
  assert.ok(!read('components/workspace-rename-modal.js').includes('>Rename workspace<'));
  assert.ok(!read('components/workspace-switcher.js').includes('>No workspace<'));
});
