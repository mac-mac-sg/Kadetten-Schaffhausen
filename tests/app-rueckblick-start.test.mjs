// Rückblick als Ereignis auf der Startseite: Zeitfenster, leuchtender Platz, Auftakt und kurzer Link nach dem Ansehen.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {recapEvent} from '../src/kadetten/js/rueckblick.js';
import {RECAP_KEY, markRecap, recapMarks} from '../src/kadetten/js/personal.js';
import {renderJetzt} from '../src/kadetten/js/views/jetzt.js';
import {stripeArt} from '../src/kadetten/js/views/saison-streifen.js';

const OWN = 'Kadetten Schaffhausen';
const g = (id, date, home, away, score) => ({id, date, time: '18:00', home, away, league: 'QHL', ...(score ? {score} : {})});
const winter = [
  g('a', '2026-11-28', OWN, 'Pfadi Winterthur', [31, 27]),
  g('b', '2026-12-12', 'HC Kriens-Luzern', OWN, [33, 30]),
  g('c', '2026-12-19', OWN, 'BSV Bern', [36, 27]),
  g('d', '2027-02-06', OWN, 'Wacker Thun')
];
const summer = [...winter.slice(0, 3), g('e', '2027-05-20', OWN, 'BSV Bern', [30, 28])];
const at = iso => Date.parse(iso + 'T12:00:00+01:00');
const PAUSE = at('2026-12-27');

function withStorage(values, run) {
  const saved = globalThis.localStorage;
  const map = new Map(Object.entries(values).map(([k, v]) => [k, JSON.stringify(v)]));
  globalThis.localStorage = {getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k)};
  try {
    return run();
  } finally {
    globalThis.localStorage = saved;
  }
}
const start = (games, now, ui = {}) =>
  parseHTML(`<html><body>${renderJetzt({state: {data: {games, tables: {}, stories: []}}, now, ui})}</body></html>`).document;

test('Ereignis: ab dem Tag nach dem letzten Spiel vor der Winterpause bis zum nächsten Anpfiff', () => {
  assert.equal(recapEvent(winter, at('2026-12-19') + 9 * 36e5), null, 'nicht am Spieltag selbst');
  assert.deepEqual(recapEvent(winter, at('2026-12-20')), {key: 'halbzeit-2026/27', half: true});
  assert.equal(recapEvent(winter, at('2027-02-07')), null);
  assert.equal(recapEvent([], PAUSE), null);
});

test('Ereignis: Saisonende erst ab Mai und fünf Tage nach dem letzten Spiel, nicht zwischen zwei Playoff-Runden', () => {
  assert.equal(recapEvent(summer, at('2027-05-22')), null, 'die nächste Runde fehlt vielleicht noch im Plan');
  assert.deepEqual(recapEvent(summer, at('2027-05-27')), {key: 'saison-2026/27', half: false});
  const april = [...winter.slice(0, 3), g('e', '2027-04-10', OWN, 'BSV Bern', [30, 28])];
  assert.equal(recapEvent(april, at('2027-04-20')), null);
  assert.equal(recapEvent([...summer, g('f', '2027-09-01', OWN, 'BSV Bern')], at('2027-07-15')), null, 'neuer Spielplan');
});

test('Startseite: Platz 3 leuchtet bis zum Ansehen, danach Saisonstreifen mit kurzem Link; die Zahl der Plätze bleibt gleich', () =>
  withStorage({'v2:app-my-games': ['a']}, () => {
    const neu = start(winter, PAUSE);
    assert.equal(neu.querySelector('a.ev').getAttribute('href'), '#/rueckblick');
    assert.equal(neu.querySelector('#j-saison').textContent, 'Deine Halbzeit ist da.');
    assert.deepEqual(
      [...neu.querySelectorAll('.ev .ss-art rect')].map(r => r.getAttribute('class')),
      ['me', 'ot', 'ot'],
      'nur gespielte Spiele, weiss mit Hallenbesuch'
    );
    assert.equal(neu.querySelector('.au'), null, 'der Auftakt kommt nur über das Steuermodul');
    markRecap({seen: 'halbzeit-2026/27'});
    const danach = start(winter, PAUSE);
    assert.equal(danach.querySelector('.ev'), null);
    assert.ok(danach.querySelector('[data-season]'));
    assert.match(danach.querySelector('[data-season-foot] a').textContent, /Rückblick/);
    assert.equal(danach.querySelectorAll('section.sec').length, neu.querySelectorAll('section.sec').length);
    assert.match(
      start(summer, at('2027-05-27')).querySelector('.ev').textContent,
      /Deine Saison ist da\./,
      'das Saisonende ist ein neues Ereignis'
    );
    assert.equal(start(winter, at('2026-12-10')).querySelector('.ev'), null);
  }));

test('Auftakt: Dialog mit zwei Wegen; ohne Hallenbesuch keine Legende und kein blasser Streifen', () => {
  withStorage({'v2:app-my-games': ['a']}, () => {
    const d = start(winter, PAUSE, {recapIntro: 'neu'}).querySelector('.au');
    assert.equal(d.getAttribute('role'), 'dialog');
    assert.ok(d.classList.contains('enter'));
    assert.equal(d.querySelector('.au-b').getAttribute('href'), '#/rueckblick');
    assert.ok(d.querySelector('button[data-recap-later]'));
    assert.match(d.querySelector('.au-l').textContent, /Du warst in der Halle/);
  });
  withStorage({}, () => {
    const d = start(winter, PAUSE, {recapIntro: 'offen'}).querySelector('.au');
    assert.ok(!d.classList.contains('enter'));
    assert.equal(d.querySelector('.au-l'), null);
    assert.equal(d.querySelectorAll('.ot').length, 0);
  });
});

test('Merker nur auf dem Gerät; Streifen im Rückblick: Niederlagen auch auswärts unter der Linie', () => {
  withStorage({[RECAP_KEY]: ['kaputt']}, () => {
    assert.deepEqual(recapMarks(), {});
    markRecap({intro: 'x'});
    markRecap({seen: 'x'});
    assert.deepEqual(recapMarks(), {intro: 'x', seen: 'x'});
  });
  assert.equal(String(stripeArt([])), '');
  const list = winter.slice(0, 3).map(game => ({game}));
  const y = [...parseHTML(`<html><body>${stripeArt(list)}</body></html>`).document.querySelectorAll('rect')].map(r =>
    Number(r.getAttribute('y'))
  );
  assert.ok(y[0] < 52 && y[1] > 52 && y[2] < 52);
});
