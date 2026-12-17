import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {highlightFor, highlightBlock} from '../src/kadetten/js/views/highlights.js';

const doc = h => parseHTML(`<!doctype html><html><body>${String(h)}</body></html>`).document;
const game = {id: '508409', date: '2026-12-09', home: 'Handball Stäfa', away: 'Kadetten Schaffhausen', league: 'QHL', score: [24, 34]};
const data = {youtube: {highlights: {508409: {id: 'UffmrhL8d3s', title: 'Highlights …', published: '2026-12-10T16:00:00+00:00'}}}};

test('Highlights: Vorschaubild von YouTube und Link aufs Video, ohne Player und ohne style-Attribut', () => {
  const d = doc(highlightBlock(game, data));
  assert.equal(d.querySelector('h2').textContent, 'Highlights');
  const a = d.querySelector('a.card.hl');
  assert.equal(a.getAttribute('href'), 'https://www.youtube.com/watch?v=UffmrhL8d3s');
  assert.equal(a.getAttribute('target'), '_blank');
  assert.equal(a.getAttribute('rel'), 'noopener noreferrer');
  assert.equal(d.querySelector('img').getAttribute('src'), 'https://i.ytimg.com/vi/UffmrhL8d3s/mqdefault.jpg');
  assert.equal(d.querySelector('iframe'), null, 'kein eingebetteter Player');
  assert.equal(d.querySelector('[style]'), null);
  assert.match(d.body.textContent, /YouTube/);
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
