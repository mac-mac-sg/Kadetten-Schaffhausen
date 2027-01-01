// Saisonstreifen der Startseite: Auswahl der Spiele, Bilanz, Zeichnung und Bedienung.
import test from 'node:test';
import assert from 'node:assert/strict';
import {tableTile} from '../src/kadetten/js/views/jetzt.js';
import {parseHTML} from 'linkedom';
import {
  seasonGames,
  seasonModel,
  seasonFoot,
  seasonStrip,
  stripeAt,
  stripeText,
  markerX
} from '../src/kadetten/js/views/saison-streifen.js';

const OWN = 'Kadetten Schaffhausen';
const g = (id, date, home, away, score, league = 'QHL') => ({id, date, time: '18:00', home, away, league, ...(score ? {score} : {})});
const games = [
  g('alt', '2026-05-20', OWN, 'BSV Bern', [30, 20]),
  g('test', '2026-08-01', OWN, 'BSV Bern', [30, 20], 'Testspiel'),
  g('falken', '2026-08-10', OWN, 'BSV Bern', [28, 28], 'Falkencup'),
  g('s1', '2026-09-01', OWN, 'BSV Bern', [35, 25]),
  g('n1', '2026-09-08', 'HC Kriens-Luzern', OWN, [38, 32]),
  g('u1', '2026-09-15', OWN, 'Wacker Thun', [30, 30], 'EHL'),
  g('s2', '2026-10-01', 'Handball Emmen', OWN, [34, 45], 'Mobiliar-Cup M'),
  g('neu', '2026-12-01', OWN, 'Pfadi Winterthur', null)
];
const now = Date.parse('2026-11-01T12:00:00Z');
const doc = x => parseHTML(`<html><body>${x}</body></html>`).document;

test('Saisonstreifen: nur Pflichtspiele der laufenden Saison, ohne Testspiele und Falkencup', () => {
  assert.deepEqual(
    seasonGames(games, now).map(x => x.id),
    ['s1', 'n1', 'u1', 's2', 'neu']
  );
  assert.deepEqual(
    seasonGames(games, Date.parse('2026-06-10T12:00:00Z'))
      .map(x => x.id)
      .slice(0, 1),
    ['alt'],
    'im Juni zählt noch die alte Saison'
  );
});

test('Saisonstreifen: Bilanz, offene Spiele und Marke beim letzten oder laufenden Spiel', () => {
  const m = seasonModel({games, now});
  assert.deepEqual([m.wins, m.draws, m.losses, m.left, m.current], [2, 1, 1, 1, 3]);
  const live = seasonModel({games, now: Date.parse('2026-12-01T17:30:00Z'), liveId: 'neu'});
  assert.deepEqual([live.left, live.current, live.list[4].kind], [0, 4, 'live']);
});

test('Saisonstreifen: Siege über, Niederlagen unter der Linie; höhere Siege sind höher', () => {
  const d = doc(seasonStrip({games, tables: {}, now}));
  const bars = [...d.querySelectorAll('rect')];
  assert.deepEqual(
    bars.map(b => b.getAttribute('class')),
    ['wi', 'lo', 'dr', 'wi', 'fu']
  );
  const [y, h] = ['y', 'height'].map(k => bars.map(b => Number(b.getAttribute(k))));
  assert.ok(y[0] + h[0] <= 52.1 && y[1] >= 52, 'Richtung zeigt das Resultat auch ohne Farbe');
  assert.ok(h[3] > h[0], 'elf Tore Unterschied höher als zehn');
  const slider = d.querySelector('[role="slider"]');
  assert.deepEqual(
    ['aria-valuemin', 'aria-valuemax', 'aria-valuenow'].map(a => slider.getAttribute(a)),
    ['1', '5', '4']
  );
  assert.match(slider.getAttribute('aria-valuetext'), /gegen Handball Emmen, Mobiliar-Cup, auswärts, Sieg 34:45/);
  assert.equal(slider.getAttribute('tabindex'), '0');
});

test('Saisonstreifen: gewähltes Spiel bleibt beim Neuzeichnen und führt zum Spiel', () => {
  const d = doc(seasonStrip({games, tables: {}, now, pick: 'n1'}));
  const link = d.querySelector('[data-season-foot] a');
  assert.equal(link.getAttribute('href'), '#/spiel/n1');
  assert.match(link.textContent, /38:32.*Kriens.* – Kadetten.*QHL · Niederlage/);
  assert.equal(d.querySelector('[role="slider"]').getAttribute('aria-valuenow'), '2');
  const m = seasonModel({games, now});
  assert.match(doc(seasonFoot(m, null, now)).body.textContent, /2 Siege1 Remis1 Niederlage$/);
  assert.match(doc(seasonStrip({games, now})).querySelector('.hs-h').textContent, /noch 1 Spiel$/);
  assert.match(stripeText(m.list[4], now), /gegen Pfadi Winterthur, QHL, Heim, 18:00 Uhr/);
});

test('Saisonstreifen: Berührung trifft den Streifen darunter, auch an den Rändern', () => {
  for (const count of [1, 5, 40, 52])
    for (let i = 0; i < count; i++) assert.equal(stripeAt((markerX(i, count) + 8) / 342, count), i, `${i} von ${count}`);
  assert.equal(stripeAt(-0.2, 40), 0);
  assert.equal(stripeAt(1.4, 40), 39);
});

test('Saisonstreifen: ohne Spiele bleibt der Hinweis, der Rang steht in der Tabellen-Kachel', () => {
  assert.match(String(seasonStrip({games: [], now})), /Spielplan der neuen Saison folgt/);
  assert.equal(String(tableTile({}, null)), '', 'ohne Tabelle keine Kachel');
  assert.match(String(tableTile({QHL: [[OWN, 0, 0, 0, 0]]}, null)), />1\.<[\s\S]*0 Punkte/);
});
