'use strict';

/*
 * The Devices pages are complete in German: every key that views/dashboard.js (the screens overview)
 * and views/device-detail.js, plus the local modules they import (followed recursively), use has an
 * en.js and a de.js entry, plural forms and the device.event.* family included. Other locales fall
 * back to English (AGENTS.md). Also: the text that used to be hardcoded English stays translated.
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

test('every key the Devices pages use is in en.js and de.js', () => {
  const files = new Set([...moduleGraph('views/dashboard.js'), ...moduleGraph('views/device-detail.js')]);
  const keys = new Set();
  for (const f of files) {
    const src = read(f);
    for (const m of src.matchAll(/\bt\(\s*'([a-zA-Z0-9_.-]+)'/g)) if (!m[1].endsWith('.')) keys.add(m[1]);
    for (const m of src.matchAll(/\btn\(\s*'([a-zA-Z0-9_.-]+)'/g)) { keys.add(`${m[1]}_one`); keys.add(`${m[1]}_other`); }
  }
  // Built from a value: 'device.event.' + type, 'sv.explain.' + reason, 'dashboard.field.' + name.
  for (const m of read('i18n/en.js').matchAll(/'((?:device\.event|sv\.explain|dashboard\.field)\.[a-zA-Z0-9_.]+)':/g)) keys.add(m[1]);
  assert.ok(keys.size > 1000, `found only ${keys.size} keys`);
  for (const f of ['en.js', 'de.js']) {
    const src = read(`i18n/${f}`);
    const missing = [...keys].filter((k) => !src.includes(`'${k}':`));
    assert.deepEqual(missing, [], `${f} is missing ${missing.join(', ')}`);
  }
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

test('de.js has no key twice (a later duplicate would silently win)', () => {
  const seen = new Set(); const dup = [];
  for (const m of read('i18n/de.js').matchAll(/^\s*'([^']+)':/gm)) { if (seen.has(m[1])) dup.push(m[1]); seen.add(m[1]); }
  assert.deepEqual(dup, []);
});
