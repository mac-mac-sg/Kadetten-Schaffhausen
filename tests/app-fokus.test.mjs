import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {ownTopScorer, opponentTopScorer, fokusBlock} from '../src/kadetten/js/views/fokus.js';
import {renderSpiel} from '../src/kadetten/js/views/spiel.js';
import {parseRoute} from '../src/kadetten/js/router.js';

const OWN = 'Kadetten Schaffhausen';
const qhl = {
  id: 'q1',
  date: '2026-12-16',
  time: '19:15',
  home: OWN,
  away: 'HC Kriens-Luzern',
  league: 'QHL',
  venue: 'BBC Arena, Schaffhausen'
};
const ehl = {
  id: 'extra-ehl-po-20270216-elverum-kadetten',
  date: '2027-02-16',
  time: '18:45',
  home: 'Elverum Handball',
  away: OWN,
  league: 'EHL',
  venue: 'Terningen Arena, Elverum'
};
const data = {
  games: [qhl, ehl],
  tables: {},
  playerSeason: {
    players: {
      6: {shvPlayerId: 341559, goals: 105, games: 14, sevenMeterGoals: 45},
      8: {shvPlayerId: 1, goals: 76, games: 17, sevenMeterGoals: 0}
    }
  },
  ehlPlayerSeason: {players: {6: {goals: 53}, 20: {goals: 34}}, others: []},
  topScorers: {
    'QHL|Kadetten Schaffhausen': {
      league: 'QHL',
      team: OWN,
      playerId: 341559,
      name: 'Odinn Ríkharðsson',
      goals: 122,
      games: 16,
      perGame: 7.6,
      sevenMeterGoals: 48
    },
    'QHL|HC Kriens-Luzern': {
      league: 'QHL',
      team: 'HC Kriens-Luzern',
      name: 'Mykola Bilyk',
      goals: 102,
      games: 18,
      perGame: 5.7,
      sevenMeterGoals: 0
    },
    'EHL|Elverum Handball': {league: 'EHL', team: 'Elverum Handball', name: 'Kevin Gulliksen', goals: 48, shirtNumber: 34}
  }
};
const doc = out => parseHTML('<!doctype html><html><body>' + String(out) + '</body></html>').document;
const text = el =>
  [...el.querySelectorAll('.fokus-k, .fokus-n, .fokus-v, .fokus-s')].map(e => e.textContent.trim()).join(' ') || el.textContent.trim();

test('Im Fokus: Kadetten aus derselben Quelle wie der Gegner, dem Kader zugeordnet', () => {
  assert.deepEqual(ownTopScorer(qhl, data), {nr: 6, name: 'Odinn Rikhardsson', goals: 122, games: 16, perGame: 7.6, sevenMeterGoals: 48});
  assert.deepEqual(ownTopScorer(ehl, data), {nr: 6, name: 'Odinn Rikhardsson', goals: 53});
  assert.equal(ownTopScorer({...qhl, league: 'Mobiliar-Cup M'}, data), null);
  const unknown = {
    ...data,
    topScorers: {...data.topScorers, 'QHL|Kadetten Schaffhausen': {...data.topScorers['QHL|Kadetten Schaffhausen'], playerId: 7}}
  };
  assert.equal(ownTopScorer(qhl, unknown), null, 'SHV-Spieler ohne Kaderprofil');
  assert.equal(opponentTopScorer(qhl, data).name, 'Mykola Bilyk');
  assert.equal(opponentTopScorer({...qhl, away: 'BSV Bern'}, data), null);
});

test('Im Fokus: zwei Kacheln, Kadetten mit Foto und Profil-Link, Gegner mit Wappen', () => {
  const d = doc(fokusBlock(qhl, data));
  assert.equal(d.querySelector('#g-fokus').textContent, 'Im Fokus');
  const [own, opp] = d.querySelectorAll('.fokus-p');
  assert.equal(own.tagName, 'A');
  assert.equal(own.getAttribute('href'), '#/team/6');
  assert.equal(own.querySelector('img').getAttribute('src'), 'assets/players/6.webp');
  assert.match(text(own), /Kadetten · #6 Odinn Rikhardsson 122 Tore · 7,6 pro Spiel 48 vom 7-m-Punkt/);
  assert.equal(opp.tagName, 'DIV');
  assert.ok(opp.querySelector('.crest'));
  assert.match(text(opp), /Kriens-Luzern Mykola Bilyk 102 Tore · 5,7 pro Spiel alle aus dem Feld/);
  assert.match(text(d.querySelector('.fine')), /Werte des SHV \(QHL und Cup\)/);
  assert.doesNotMatch(String(fokusBlock(qhl, data)), /style=/, 'keine Stilattribute');
});

test('Im Fokus EHL: Tore in der European League, Rückennummer des Gegners', () => {
  const d = doc(fokusBlock(ehl, data));
  const [own, opp] = d.querySelectorAll('.fokus-p');
  assert.match(text(own), /Odinn Rikhardsson 53 Tore in der European League/);
  assert.match(text(opp), /Elverum · #34 Kevin Gulliksen 48 Tore in der European League/);
  assert.match(text(d.querySelector('.fine')), /Werte der EHF/);
});

test('Im Fokus fehlt ohne Gegnerwerte und steht sonst zuunterst in der Vorschau', () => {
  assert.equal(String(fokusBlock(qhl, {...data, topScorers: {}})), '');
  const d = doc(
    renderSpiel({
      route: parseRoute('#/spiel/q1'),
      state: {data, live: null},
      now: Date.parse('2026-12-15T10:00:00+01:00'),
      load: () => ({status: 'loading'}),
      api: {},
      ui: {}
    })
  );
  const sections = [...d.querySelectorAll('section.sec')].filter(s => s.querySelector('h2'));
  assert.equal(sections.at(-1).querySelector('h2').id, 'g-fokus', 'letzter Abschnitt mit Titel');
});
