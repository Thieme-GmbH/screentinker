'use strict';

/*
 * The slide editor's inspector (views/slides.js renderProps and renderMiniTimeline) is translatable.
 *
 *   - every key it uses, including the labels of the effect, easing and QR-level lists, exists in
 *     every locale (with _one/_other for the plural one)
 *   - no hardcoded English label is left in the inspector's row/group/slider builders
 *   - tHtml escapes the translation and inserts only the caller's markup, so a locale file never
 *     carries HTML and a translation cannot inject any
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..', 'frontend', 'js');
const VIEW = fs.readFileSync(path.join(ROOT, 'views', 'slides.js'), 'utf8');
const LOCALES = fs.readdirSync(path.join(ROOT, 'i18n')).filter((f) => f.endsWith('.js'));

function body(name) {
  const start = VIEW.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} not found`);
  const next = VIEW.indexOf('\nfunction ', start + 10);
  return VIEW.slice(start, next < 0 ? undefined : next);
}
const INSPECTOR = body('renderProps') + body('renderMiniTimeline');

test('every inspector key exists in every locale', () => {
  const keys = new Set([...VIEW.matchAll(/'(slides\.(?:props|motion)\.[a-z0-9_]+)'/g)].map((m) => m[1]));
  // Built from a value rather than spelled out.
  for (const a of ['left', 'center', 'right']) keys.add(`slides.props.align_${a}`);
  keys.delete('slides.motion.overrun');
  keys.add('slides.motion.overrun_one');
  keys.add('slides.motion.overrun_other');
  assert.ok(keys.size > 70, `found only ${keys.size} keys`);
  for (const f of LOCALES) {
    const src = fs.readFileSync(path.join(ROOT, 'i18n', f), 'utf8');
    const missing = [...keys].filter((k) => !src.includes(`'${k}':`));
    assert.deepEqual(missing, [], `${f} is missing inspector strings`);
  }
});

test('no hardcoded English label is left in the inspector', () => {
  // A label is the first argument of these builders; X and Y are coordinates, not words.
  const literal = [...INSPECTOR.matchAll(/\b(row|grp|grpM|pair|pairM)\('([^']*)'/g)]
    .filter((m) => !['X', 'Y'].includes(m[2]));
  assert.deepEqual(literal.map((m) => `${m[1]}('${m[2]}'`), []);
  // Option lists carry i18n keys, not English.
  assert.doesNotMatch(VIEW, /none: 'None'|'ease-out': 'Ease out'|'L — smallest'/);
  assert.doesNotMatch(INSPECTOR, />(Fill the box|Fit inside|Decorative|↑ Forward|Upload a font|Delete)</);
});

test('tHtml escapes the translation and inserts only the caller\'s markup', () => {
  const src = VIEW.match(/function tHtml\(key, html\) \{[\s\S]*?\n\}/);
  assert.ok(src, 'tHtml not found');
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const strings = { k: 'Lands <b>at</b> {time} & {time}.' };
  const t = (key, vars) => strings[key].replace(/\{(\w+)\}/g, (m, v) => (v in vars ? vars[v] : m));
  // eslint-disable-next-line no-new-func
  const tHtml = new Function('t', 'esc', `${src[0]}; return tHtml;`)(t, esc);
  assert.equal(tHtml('k', { time: '<strong>2.30s</strong>' }),
    'Lands &lt;b&gt;at&lt;/b&gt; <strong>2.30s</strong> &amp; <strong>2.30s</strong>.');
});

/*
 * The rest of the Slides page (deck list, editor header, toolbar, status, toasts, AI buttons) is
 * translatable too, and German is complete for it. Other locales fall back to English (AGENTS.md).
 */
test('every key the Slides page uses is in en.js and de.js', async () => {
  const keys = new Set([...VIEW.matchAll(/\bt\(\s*'([a-z0-9_.]+)'/g)].map((m) => m[1]));
  for (const m of VIEW.matchAll(/\btn\(\s*'([a-z0-9_.]+)'/g)) { keys.add(`${m[1]}_one`); keys.add(`${m[1]}_other`); }
  // kindLabel() and the shape list build their keys from a value.
  for (const k of ['head', 'body', 'stat', 'image', 'video', 'rule', 'box', 'clock', 'date', 'countdown', 'qr', 'lettering']) keys.add(`slides.kind.${k}`);
  for (const m of VIEW.matchAll(/'(slides\.aspect\.[a-z0-9_]+)'/g)) keys.add(m[1]);
  for (const f of ['en.js', 'de.js']) {
    const src = fs.readFileSync(path.join(ROOT, 'i18n', f), 'utf8');
    const missing = [...keys].filter((k) => !src.includes(`'${k}':`));
    assert.deepEqual(missing, [], `${f} is missing ${missing.join(', ')}`);
  }
});

test('no hardcoded English is left in the deck list, editor header and status', () => {
  for (const s of ['>Slides</h1>', 'No decks yet', '+ Add slide', 'Generate background</button>', 'Generate layers</button>',
    "'Saved'", "'Could not save'", 'Some motion never finishes', 'Unsaved changes', '— none —</option>', "label: 'Headline'",
    "'Landscape 16:9'", 'Leave without saving']) {
    assert.ok(!VIEW.includes(s), `hardcoded: ${s}`);
  }
});

// A 56px label column cut "Anzeigedauer" (Dwell) off under its slider in German.
test('inspector labels have room and wrap instead of running under the control', () => {
  const rule = VIEW.match(/\.sl-row \{[^}]*\}/)[0];
  const col = Number(rule.match(/grid-template-columns:(\d+)px/)[1]);
  assert.ok(col >= 72, `label column is ${col}px`);
  assert.match(VIEW, /\.sl-row > label \{[^}]*overflow-wrap:anywhere/);
});
