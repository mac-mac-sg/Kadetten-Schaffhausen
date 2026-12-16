import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {isKnockoutLeg, tieFor, aggregate, aggregateText} from '../src/kadetten/js/duell.js';
import {renderSpiel, duellBlock, scoreFor} from '../src/kadetten/js/views/spiel.js';
import {parseRoute} from '../src/kadetten/js/router.js';

const OWN = 'Kadetten Schaffhausen',
  ELV = 'Elverum Handball';
const leg = (id, date, home, away, score) => ({
  id,
  date,
  time: '18:45',
  home,
  away,
  league: 'EHL',
  venue: home === OWN ? 'BBC Arena, Schaffhausen' : 'Terningen Arena, Elverum',
  ...(score ? {score} : {})
});
const first = (score, extra = {}) => ({...leg('extra-ehl-po-20270216-elverum-kadetten', '2027-02-16', ELV, OWN, score), ...extra});
const second = score => leg('extra-ehl-po-20270302-kadetten-elverum', '2027-03-02', OWN, ELV, score);
const group = [
  leg('extra-ehl-20261124-kadetten-chambery', '2026-11-24', OWN, 'Chambery Savoie Mont Blanc HB', [30, 25]),
  leg('extra-ehl-20261013-chambery-kadetten', '2026-10-13', 'Chambery Savoie Mont Blanc HB', OWN, [28, 31])
];
const doc = out => parseHTML('<!doctype html><html><body>' + String(out) + '</body></html>').document;

test('Hin- und Rückspiel: nur K.-o.-Spiele der European League bilden eine Paarung', () => {
  assert.equal(isKnockoutLeg(first()), true);
  assert.equal(isKnockoutLeg(group[0]), false, 'Gruppenspiel');
  assert.equal(isKnockoutLeg({...first(), league: 'QHL'}), false);
  assert.equal(tieFor(group, group[0]), null, 'Hin- und Rückspiel der Gruppe sind keine Paarung');
  const games = [...group, first(), second()];
  const tie = tieFor(games, second());
  assert.deepEqual([tie.leg, tie.first.date, tie.second.date, tie.opponent], [2, '2027-02-16', '2027-03-02', ELV]);
  assert.equal(tieFor(games, first()).leg, 1);
  assert.equal(tieFor([first()], first()), null, 'Rückspiel fehlt');
});

test('Gesamtstand aus Sicht der Kadetten: vor, während und nach dem Rückspiel', () => {
  const games = s => [first([31, 29]), second(s)];
  const before = aggregate(tieFor(games(), second()));
  assert.deepEqual(before, {own: 29, opp: 31, diff: -2, state: 'vorher'});
  assert.equal(aggregateText(before, 'Elverum'), 'Die Kadetten müssen im Rückspiel 2 Tore aufholen.');
  const live = aggregate(tieFor(games(), second()), [20, 17]);
  assert.deepEqual(live, {own: 49, opp: 48, diff: 1, state: 'live'});
  assert.equal(aggregateText(live, 'Elverum'), 'Stand jetzt wären die Kadetten weiter.');
  const lost = aggregate(tieFor(games([30, 29]), second()));
  assert.deepEqual([lost.own, lost.opp, lost.state], [59, 60, 'final']);
  assert.equal(aggregateText(lost, 'Elverum'), 'Elverum ist weiter.');
  const level = aggregate(tieFor(games([31, 29]), second()));
  assert.equal(aggregateText(level, 'Elverum'), 'Gesamtstand ausgeglichen.');
  assert.equal(
    aggregateText(aggregate(tieFor([first([29, 30]), second()], first())), 'Elverum'),
    'Die Kadetten gehen mit 1 Tor Vorsprung ins Rückspiel.'
  );
  assert.equal(aggregate(tieFor([first(), second()], second())), null, 'Hinspiel noch nicht gespielt');
});

test('Karte «Hin- und Rückspiel»: Termine vor dem Hinspiel, Gesamtstand danach, live im Rückspiel', () => {
  const pre = doc(duellBlock(first(), [first(), second()]));
  assert.equal(pre.querySelector('#g-duell').textContent, 'Hin- und Rückspiel');
  const rows = [...pre.querySelectorAll('.rl')];
  assert.equal(rows.length, 2, 'ohne Resultat kein Gesamtstand');
  assert.match(rows[0].textContent, /Hinspiel · dieses Spiel[\s\S]*16\.02\.2027 · Terningen Arena · 18:45/);
  assert.match(rows[1].textContent, /Rückspiel[\s\S]*02\.03\.2027 · BBC Arena · 18:45/);
  assert.match(rows[1].getAttribute('href'), /extra-ehl-po-20270302/, 'anderes Spiel verlinkt');

  const games = [first([31, 29]), second()];
  const live = doc(duellBlock(second(), games, [20, 17]));
  assert.match(live.querySelector('.duell-total').textContent, /Gesamt[\s\S]*Stand jetzt wären die Kadetten weiter\.[\s\S]*49:48/);
  assert.match(live.querySelectorAll('.rl')[1].textContent, /Rückspiel · live[\s\S]*20:17/);
  assert.equal(String(duellBlock(group[0], group)), '', 'Gruppenspiel ohne Karte');
  assert.doesNotMatch(String(duellBlock(second(), games)), /style=/, 'keine Stilattribute');
});

test('Spielseite zeigt die Karte in der Vorschau und nach dem Spiel', () => {
  const render = (games, id, now) =>
    doc(
      renderSpiel({
        route: parseRoute('#/spiel/' + id),
        state: {data: {games, tables: {}}, live: null},
        now: Date.parse(now),
        load: () => ({status: 'loading'}),
        api: {},
        ui: {}
      })
    );
  const vorschau = render([first([31, 29]), second()], second().id, '2027-02-20T10:00:00+01:00');
  assert.match(vorschau.querySelector('.duell-total').textContent, /2 Tore aufholen[\s\S]*29:31/);
  const fertig = render([first([31, 29]), second([33, 30])], second().id, '2027-03-05T10:00:00+01:00');
  assert.match(fertig.querySelector('.duell-total').textContent, /Die Kadetten sind weiter\.[\s\S]*62:61/);
});

test('Live-Stand folgt dem Spielplan, auch wenn der Feed die Seiten tauscht', () => {
  const game = second();
  assert.deepEqual(scoreFor(game, {home: OWN, away: 'Elverum Håndball', score: [20, 17]}), [20, 17]);
  assert.deepEqual(scoreFor(game, {home: 'Elverum Håndball', away: OWN, score: [17, 20]}), [20, 17]);
  assert.equal(scoreFor(game, {home: 'HC Izvidac', away: OWN, score: [17, 20]}), null, 'anderes Spiel');
  assert.equal(scoreFor(game, {home: OWN, away: ELV}), null, 'ohne Stand');
});

test('Karte: das angezeigte Spiel ohne Pfeil, das andere mit Link und Pfeil', () => {
  const out = doc(duellBlock(first(), [first(), second()]));
  const [own, other] = out.querySelectorAll('.rl');
  assert.equal(own.tagName, 'DIV');
  assert.equal(own.querySelector('svg'), null, 'kein Pfeil ohne Link');
  assert.equal(other.tagName, 'A');
  assert.ok(other.querySelector('svg'), 'Pfeil beim verlinkten Spiel');
});

test('Vorschau: direkte Duelle nennen den Wettbewerb', () => {
  const qhl = (id, date, home, away, score) => ({...leg(id, date, home, away, score), league: 'QHL'});
  const game = qhl('q1', '2026-12-16', OWN, 'HC Kriens-Luzern');
  const duels = {
    games: [
      {id: '9', date: '2026-11-21', home: 'HC Kriens-Luzern', away: OWN, score: [26, 33], competition: 'Cup'},
      {id: '8', date: '2026-09-20', home: 'HC Kriens-Luzern', away: OWN, score: [38, 32], competition: 'QHL'}
    ]
  };
  const out = doc(
    renderSpiel({
      route: parseRoute('#/spiel/q1'),
      state: {data: {games: [game], tables: {}}, live: null},
      now: Date.parse('2026-12-15T10:00:00+01:00'),
      load: key => (key.startsWith('duel:') ? {status: 'ok', value: duels} : {status: 'loading'}),
      api: {},
      ui: {}
    })
  );
  const rows = [...out.querySelector('#g-duel').closest('section').querySelectorAll('.rl')].map(r =>
    r.textContent.replace(/\s+/g, ' ').trim()
  );
  assert.match(rows[0], /Kriens-Luzern – Kadetten ?21\.11\.2026 · Cup ?26:33/);
  assert.match(rows[1], /20\.09\.2026 · QHL ?38:32/);
});
