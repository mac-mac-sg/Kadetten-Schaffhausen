import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import fs from 'node:fs';
import {highlightFor, highlightBlock} from '../src/kadetten/js/views/highlights.js';
import {createVideo} from '../src/kadetten/js/controllers/video.js';

const doc = h => parseHTML(`<!doctype html><html><body>${String(h)}</body></html>`).document;
const game = {id: '508409', date: '2026-12-09', home: 'Handball Stäfa', away: 'Kadetten Schaffhausen', league: 'QHL', score: [24, 34]};
const data = {youtube: {highlights: {508409: {id: 'UffmrhL8d3s', title: 'Highlights …', published: '2026-12-10T16:00:00+00:00'}}}};

test('Highlights: zuerst nur Vorschaubild als Knopf, kein Player, Link auf YouTube, ohne style-Attribut', () => {
  const d = doc(highlightBlock(game, data));
  assert.equal(d.querySelector('h2').textContent, 'Highlights');
  const play = d.querySelector('button.hl-start');
  assert.equal(play.getAttribute('data-hl-play'), 'UffmrhL8d3s');
  assert.ok(play.getAttribute('aria-label'));
  assert.equal(d.querySelector('img').getAttribute('src'), 'https://i.ytimg.com/vi/UffmrhL8d3s/mqdefault.jpg');
  assert.equal(d.querySelector('iframe'), null, 'vor dem Antippen lädt nichts von YouTube ausser dem Vorschaubild');
  const a = d.querySelector('a.hl-ext');
  assert.equal(a.getAttribute('href'), 'https://www.youtube.com/watch?v=UffmrhL8d3s');
  assert.equal(a.getAttribute('target'), '_blank');
  assert.equal(a.getAttribute('rel'), 'noopener noreferrer');
  assert.match(a.textContent, /Auf YouTube ansehen/);
  assert.equal(d.querySelector('[style]'), null);
});

test('Highlights: nach dem Antippen spielt der Player von youtube-nocookie.com an derselben Stelle', () => {
  const d = doc(highlightBlock(game, data, {hlPlaying: 'UffmrhL8d3s'}));
  assert.equal(d.querySelector('button.hl-start'), null);
  const frame = d.querySelector('iframe[data-hl-player]');
  assert.equal(frame.getAttribute('src'), 'https://www.youtube-nocookie.com/embed/UffmrhL8d3s?autoplay=1&playsinline=1&rel=0');
  assert.ok(frame.hasAttribute('allowfullscreen'));
  assert.ok(frame.getAttribute('title'));
  assert.match(frame.getAttribute('allow'), /autoplay/);
  assert.ok(d.querySelector('a.hl-ext'), 'der Link auf YouTube bleibt');
  // Ein anderes Video in ui.hlPlaying startet hier nichts.
  assert.equal(doc(highlightBlock(game, data, {hlPlaying: 'xxxxxxxxxxx'})).querySelector('iframe'), null);
});

test('Highlights: CSP erlaubt als Rahmen nur youtube-nocookie.com', () => {
  const html = fs.readFileSync('src/kadetten/index.html', 'utf8');
  const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(csp, /frame-src https:\/\/www\.youtube-nocookie\.com;/);
  assert.doesNotMatch(csp, /frame-src[^;]*(\*|https:(?!\/\/www\.youtube-nocookie\.com))/);
});

test('Highlights: Antippen setzt das Video, Ansichtswechsel nimmt es wieder weg', () => {
  const ui = {};
  let renders = 0;
  globalThis.document ??= {querySelector: () => null};
  const c = createVideo({ui, render: () => renders++});
  const [attr, run] = c.actions[0];
  assert.equal(attr, 'data-hl-play');
  run({dataset: {hlPlay: 'UffmrhL8d3s'}});
  assert.equal(ui.hlPlaying, 'UffmrhL8d3s');
  assert.equal(renders, 1);
  c.onEnter();
  assert.equal(ui.hlPlaying, '');
});

test('Hülle: Neuzeichnen durch Daten und Zeitgeber wartet, solange ein Highlights-Player sichtbar ist', () => {
  const src = fs.readFileSync('src/kadetten/js/shell.js', 'utf8');
  assert.match(src, /requestAnimationFrame\(scheduledRender\)/);
  assert.match(src, /key === lastView && app\.querySelector\('\[data-hl-player\]'\)/);
});

test('Highlights: nichts ohne Video, ohne Resultat oder mit ungültiger Video-ID', () => {
  assert.equal(String(highlightBlock(game, {})), '');
  assert.equal(highlightFor({...game, score: undefined}, data), null);
  const bad = {youtube: {highlights: {508409: {id: 'x" onerror="1', published: ''}}}};
  assert.equal(highlightFor(game, bad), null);
});

test('Spielbericht: kein Link «Tabelle danach» mehr am Ende', async () => {
  const {renderBericht} = await import('../src/kadetten/js/views/bericht.js');
  const out = renderBericht({
    game,
    data: {stories: []},
    entry: {status: 'ok', value: {shv: null, archive: null}},
    ui: {},
    normalized: null
  });
  const d = doc(out);
  assert.doesNotMatch(d.body.textContent, /Tabelle danach/);
  assert.equal(d.querySelector('a[href="#/saison/tabellen"]'), null);
});
