import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {final4FollowUp, isCup} from '../src/kadetten/js/cup.js';
import {winterBreak} from '../src/kadetten/js/rueckblick.js';
import {renderJetzt} from '../src/kadetten/js/views/jetzt.js';

const OWN = 'Kadetten Schaffhausen';
const memory = () => {
  const m = new Map();
  return {getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k)};
};
const g = (id, date, time, home, away, score, league = 'QHL', venue = 'BBC Arena, Schaffhausen') => ({
  id,
  date,
  time,
  home,
  away,
  league,
  venue,
  ...(score ? {score} : {})
});
const CUP = 'Mobiliar-Cup M';
const KRIENS = 'Kriens Pilatus Arena, Kriens';
const season = semiScore => [
  g('q0', '2026-12-12', '18:00', OWN, 'Wacker Thun', [30, 25]),
  g('q1', '2026-12-19', '18:00', 'BSV Bern', OWN, [27, 31]),
  g('c1', '2026-12-26', '16:00', OWN, 'TSV St. Otmar St. Gallen', semiScore, CUP, KRIENS),
  g('e1', '2027-02-16', '18:45', 'Elverum Handball', OWN, null, 'EHL', 'Terningen Arena, Elverum')
];
const at = s => Date.parse(s);
const evening = at('2026-12-26T20:00:00+01:00');
const finalDay = at('2026-12-27T10:00:00+01:00');

test('Final4: nach dem Halbfinal folgt Final oder Spiel um Platz 3, bis der SHV es einträgt', () => {
  assert.ok(isCup({league: CUP}) && !isCup({league: 'QHL'}));
  assert.equal(final4FollowUp(season([30, 28]), evening).kind, 'final');
  assert.equal(final4FollowUp(season([28, 30]), evening).kind, 'platz3');
  const open = final4FollowUp(season(null), evening);
  assert.deepEqual([open.semi.id, open.date, open.kind], ['c1', '2026-12-27', null], 'Resultat noch offen');
  const live = {...season(null).find(x => x.id === 'c1'), score: [31, 29]};
  assert.equal(final4FollowUp(season(null), evening, live).kind, 'final', 'Endresultat aus dem Live-Dienst');
  assert.equal(final4FollowUp(season(null), at('2026-12-26T16:30:00+01:00')), null, 'während des Halbfinals noch nicht');
  assert.equal(final4FollowUp(season([30, 28]), finalDay).kind, 'final', 'auch am Finaltag');
  assert.equal(final4FollowUp(season([30, 28]), at('2026-12-28T08:00:00+01:00')), null, 'nach dem zweiten Turniertag vorbei');
  const listed = [...season([30, 28]), g('c2', '2026-12-27', '15:00', OWN, 'HC Kriens-Luzern', null, CUP, KRIENS)];
  assert.equal(final4FollowUp(listed, evening), null, 'Folgespiel steht im Spielplan');
  const dayTwo = [...listed.slice(0, 4), {...listed[4], score: [33, 30]}];
  assert.equal(final4FollowUp(dayTwo, at('2026-12-27T20:00:00+01:00')), null, 'zweiter Turniertag ist kein Halbfinal');
  const autumn = [g('c0', '2026-11-21', '18:00', 'HC Kriens-Luzern', OWN, [27, 30], CUP, KRIENS)];
  const atHome = season([30, 28]).map(x => (x.id === 'c1' ? {...x, venue: 'BBC Arena, Schaffhausen'} : x));
  assert.equal(final4FollowUp(atHome, evening), null, 'Cupspiel in der eigenen Halle ist kein Final4-Halbfinal');
  const unknown = season([30, 28]).filter(x => x.id !== 'q0');
  assert.equal(final4FollowUp(unknown, evening), null, 'ohne bekannte Heimhalle keine Vermutung');
  assert.equal(final4FollowUp(autumn, at('2026-11-21T22:00:00+01:00')), null, 'frühere Cuprunden zählen nicht');
});

test('Final4: «Deine Halbzeit» wartet auf den zweiten Turniertag', () => {
  assert.equal(winterBreak(season([30, 28]), finalDay), null, 'Finaltag ist noch keine Winterpause');
  assert.ok(winterBreak(season([30, 28]), at('2026-12-28T10:00:00+01:00')), 'danach beginnt sie');
  const played = [...season([30, 28]), g('c2', '2026-12-27', '15:00', OWN, 'HC Kriens-Luzern', [29, 31], CUP, KRIENS)];
  assert.equal(winterBreak(played, at('2026-12-28T10:00:00+01:00')).last.id, 'c2', 'Final ist das letzte Spiel vor der Pause');
});

test('Final4: Startseite zeigt den zweiten Turniertag statt des nächsten Spiels im Februar', () => {
  globalThis.localStorage = memory();
  const page = (games, now) =>
    parseHTML(
      '<html><body>' +
        String(renderJetzt({state: {data: {games, tables: {}}}, now, load: () => ({status: 'loading'}), api: {}, ui: {}})) +
        '</body></html>'
    ).document;
  const nach = page(season([30, 28]), evening);
  assert.equal(nach.querySelector('#j-final4').textContent, 'Morgen: Cupfinal');
  assert.match(nach.querySelector('.final4 .teaser-s').textContent, /^Kriens Pilatus Arena\. Gegner und Anspielzeit folgen\./);
  assert.equal(nach.querySelector('#j-next'), null, 'kein Hinweis auf Elverum');
  const heute = page(season([28, 30]), at('2026-12-27T13:00:00+01:00'));
  assert.equal(heute.querySelector('#j-final4').textContent, 'Heute: Spiel um Platz 3');
  assert.ok(!heute.body.textContent.includes('Elverum'), 'Elverum erst nach dem Turnier');
  const listed = [...season([30, 28]), g('c2', '2026-12-27', '15:00', OWN, 'HC Kriens-Luzern', null, CUP, KRIENS)];
  const normal = page(listed, evening);
  assert.equal(normal.querySelector('#j-final4'), null);
  assert.match(normal.querySelector('#j-next').closest('section').textContent, /Kriens/);
  assert.equal(page(season([30, 28]), at('2026-12-28T10:00:00+01:00')).querySelector('#j-final4'), null);
});
