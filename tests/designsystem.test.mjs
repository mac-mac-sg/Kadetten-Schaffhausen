import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

const read = f => readFileSync('src/kadetten/css/' + f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const FILES = ['views.css', 'components.css', 'platte.css', 'base.css'];
const tokens = read('tokens.css');

test('Schriftgrössen: Werte der Skala stehen als Token, nur layoutspezifische Zahlen sind fest', () => {
  const scale = new Map([...tokens.matchAll(/--fs-([a-z0-9]+): (\d+)px/g)].map(m => [m[2], m[1]]));
  assert.ok(scale.size >= 12, 'Skala in tokens.css');
  // Feste Grössen für Spielstand im Kopf, Diagramm-Beschriftungen und Ähnliches; eine neue Grösse ist eine bewusste Entscheidung.
  const allowed = new Set(['8', '8.5', '9', '10', '14', '16', '24', '30', '32', '38', '44', '46', '52', '64', '68', '80', '92', '96']);
  const found = [];
  for (const f of FILES)
    for (const m of read(f).matchAll(/(?<![\w-])(?:font|font-size): ([^;}]*)/g)) {
      const value = m[1].replace(/clamp\([^)]*\)/g, ''); // clamp(...) für fliessende Grössen ausgenommen
      for (const px of value.matchAll(/(?<![\w.-])(\d+(?:\.\d+)?)px/g)) found.push({file: f, size: px[1], decl: m[0].slice(0, 60)});
    }
  const duplicates = found.filter(x => scale.has(x.size));
  assert.deepEqual(duplicates, [], 'Grösse der Skala fest geschrieben, bitte var(--fs-…) verwenden');
  const unknown = found.filter(x => !allowed.has(x.size));
  assert.deepEqual(unknown, [], 'neue feste Schriftgrösse: Token ergänzen oder bewusst in die Liste aufnehmen');
});

test('Farben: keine festen Farbwerte ausser Schwarz und Weiss mit Alpha für Schatten und Masken', () => {
  const allowed = new Set(['#00000099', '#0006', '#0003', '#000', '#ffffff00', '#ededed']);
  const found = [];
  for (const f of FILES) for (const m of read(f).matchAll(/#[0-9a-fA-F]{3,8}\b/g)) found.push(f + ' ' + m[0].toLowerCase());
  assert.deepEqual(
    found.filter(x => !allowed.has(x.split(' ')[1])),
    [],
    'fester Farbwert: als Token in tokens.css anlegen'
  );
});

test('Marken und Hinweis-Kacheln: eine gemeinsame schräge Basis, gerader Text', () => {
  const components = read('components.css');
  for (const cls of ['.pill', '.tag-ink', '.rb-tag', '.sk-tag'])
    assert.ok(components.includes(cls + '::before'), cls + ' nutzt die gemeinsame schräge Form (::before)');
  const views = read('views.css');
  for (const cls of ['.rb-tag', '.sk-tag'])
    assert.doesNotMatch(views.match(new RegExp('^\\' + cls + ' \\{[^}]*\\}', 'm'))[0], /transform: skewX/, cls + ': Text bleibt gerade');
  assert.ok(
    views.includes('.teaser {') && !views.includes('rb-teaser'),
    'eine Hinweis-Kachel «teaser» für Saisonrückblick und Spiel-Story'
  );
});

const ALL = [...FILES, 'shop.css', 'glass.css'];
const rules = f => [...read(f).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({selector: m[1].trim(), body: m[2]}));

test('Radien: nur die vier Stufen der Skala, keine festen Pixelwerte', () => {
  const found = [];
  for (const f of ALL)
    for (const r of rules(f))
      for (const m of r.body.matchAll(/border(?:-[a-z]+)*-radius: ([^;]+)/g))
        if (/\d+px/.test(m[1].replace(/calc\(var\(--r-card\) - 1px\)/g, ''))) found.push(`${f} ${r.selector}: ${m[1]}`);
  assert.deepEqual(found, [], 'var(--r-card), --r-tile, --r-line oder --r-round verwenden');
});

test('Überzeilen: jede Zeile in Grossbuchstaben nutzt dieselbe Schrift und Sperrung (Ausnahme: Stempel der Story)', () => {
  const found = [];
  for (const f of ALL)
    for (const r of rules(f))
      if (
        /text-transform: uppercase/.test(r.body) &&
        !['.rb-stamp', '.rb-body p.rb-type'].includes(r.selector) &&
        !(r.body.includes('font: var(--over)') && r.body.includes('letter-spacing: var(--over-ls)'))
      )
        found.push(`${f} ${r.selector}`);
  assert.deepEqual(found, []);
});

test('Zahlen und Titel in Barlow sind kursiv; nur mitgelieferte Schriftstärken', () => {
  const upright = [],
    weights = [];
  for (const f of ALL)
    for (const r of rules(f)) {
      for (const m of r.body.matchAll(/font: ([^;]*var\(--f-display\))/g))
        if (!m[1].startsWith('italic') && r.selector !== '.crest') upright.push(`${f} ${r.selector}`);
      if (/font(?:-weight)?: [^;]*\b(?:700|800|900|bold)\b/.test(r.body)) weights.push(`${f} ${r.selector}`);
    }
  assert.deepEqual(upright, []);
  assert.deepEqual(weights, [], 'Inter gibt es als 400, 500 und 600, Barlow als 600');
});

test('Variablen: keine CSS-Variable verweist auf sich selbst, auch nicht als Ersatzwert (sonst wird sie ungültig)', () => {
  const selfReferences = readdirSync('src/kadetten/css')
    .filter(f => f.endsWith('.css'))
    .flatMap(f =>
      [...readFileSync('src/kadetten/css/' + f, 'utf8').matchAll(/(--[\w-]+)\s*:([^;{}]*)/g)]
        .filter(([, name, value]) => new RegExp('var\\(\\s*' + name + '(?![\\w-])').test(value))
        .map(([, name]) => f + ': ' + name)
    );
  assert.deepEqual(selfReferences, []);
});
