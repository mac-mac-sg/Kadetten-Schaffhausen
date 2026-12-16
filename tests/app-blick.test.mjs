import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {blickBlock, detailsBlock} from '../src/kadetten/js/views/blick.js';

const doc = h => parseHTML(`<!doctype html><html><body>${String(h)}</body></html>`).document;
const own = {team: 'Kadetten Schaffhausen', rank: 2, points: 28, played: 16, goalsFor: 570},
  opp = {team: 'HC Kriens-Luzern', rank: 1, points: 32, played: 16, goalsFor: 550};
const pre = {
  win: 0.73,
  draw: 0.07,
  loss: 0.2,
  cup: false,
  opponent: 'HC Kriens-Luzern',
  home: 1.5,
  strength: [6, 5.7],
  ownForm: [],
  oppForm: [],
  margin: 3
};

test('Leitblock: Tabelle, Siegchance und Tore pro Spiel, Balken und Form; leer ohne Zahlen', () => {
  const d = doc(blickBlock({own, opp, ownForm: ['S', 'U', 'N'], pre}));
  assert.equal(d.querySelector('h2').textContent, 'Auf einen Blick');
  const figs = [...d.querySelectorAll('.blick-f')].map(
    f => `${f.querySelector('b').textContent} | ${f.querySelector('small').textContent}`
  );
  assert.deepEqual(figs, ['2. – 1. | Tabelle', '73 % | Siegchance', '35,6 | Tore pro Spiel']);
  assert.ok(d.querySelector('.gs-bar'), 'Balken des Gewinnscores');
  assert.equal(d.querySelector('.blick-form [role="img"]').getAttribute('aria-label'), 'Form: Sieg, Unentschieden, Niederlage');
  assert.equal(String(blickBlock({})), '');
  const cup = doc(blickBlock({pre: {...pre, cup: true, draw: 0}}));
  assert.match(cup.body.textContent, /Weiterkommen/);
  assert.equal(cup.querySelectorAll('.blick-f').length, 1, 'nur vorhandene Zahlen');
});

test('Details: Ausgangslage, Gegner-Check und Rechnung aufklappbar, flacher Abschnitt; leer ohne Inhalt', () => {
  const d = doc(detailsBlock({lage: '<div class="card list">L</div>', check: '<div class="card list">C</div>', pre}));
  const sec = d.querySelector('section.sec.flat');
  assert.ok(sec, 'flach, ohne Karte');
  assert.deepEqual(
    [...sec.querySelectorAll('details')].map(x => x.id),
    ['g-lage', 'g-check', 'g-score-more']
  );
  assert.match(d.querySelector('#g-score-more').textContent, /Heimvorteil/);
  assert.equal(String(detailsBlock({})), '');
});
