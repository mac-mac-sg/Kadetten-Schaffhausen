import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {personalCards} from '../src/kadetten/js/kurz.js';
import {renderSpiel} from '../src/kadetten/js/views/spiel.js';
import {parseRoute} from '../src/kadetten/js/router.js';

const OWN = 'Kadetten Schaffhausen';
const g = (id, date, home, away, score) => ({
  id,
  date,
  time: '18:00',
  home,
  away,
  league: 'QHL',
  venue: 'BBC Arena, Schaffhausen',
  ...(score ? {score} : {})
});
const games = [
  g('1', '2027-03-07', OWN, 'Pfadi Winterthur', [30, 28]),
  g('2', '2027-03-14', OWN, 'HC Kriens-Luzern', [34, 29]),
  g('3', '2027-03-18', 'Pfadi Winterthur', OWN)
];
const now = Date.parse('2027-03-15T09:00:00+01:00');
const report = {teams: [{players: [{number: 22, name: 'Perić Josip', goals: 4, shots: 6, seven: 1}]}, {players: []}]};

test('Spieltag: persönliche Karten nur mit Daten', () => {
  assert.deepEqual(personalCards({game: games[1], now, games}), []);
  const cards = personalCards({game: games[1], report, favourite: 22, tips: {1: [30, 28], 2: [33, 29]}, visited: ['1', '2'], games, now});
  assert.deepEqual(
    cards.map(c => c.id),
    ['spieler', 'tipp', 'halle']
  );
  assert.match(cards[0].text, /4 Tore aus 6 Würfen, davon 1 vom 7-m-Punkt/);
  assert.equal(cards[1].figure, '33:29');
  assert.equal(cards[1].title, 'Richtiger Sieger');
  assert.match(cards[1].text, /Endstand 34:29\. 1 Punkt im Tippspiel\. Saison bisher: 4 Punkte/);
  assert.equal(cards[1].kicker, 'Tippspiel');
  assert.equal(cards[1].label, 'Dein Tipp');
  assert.equal(cards[1].badge, '+1 Sammelkarte');
  assert.equal(cards[2].figure, '2.');
  assert.match(cards[2].text, /2 Siege aus 2 Spielen/);
  const away = personalCards({game: {...games[1], home: 'HC Kriens-Luzern', away: OWN, score: [29, 34]}, visited: ['2'], games, now});
  assert.equal(away.length, 0, 'Hallenbesuch nur bei Heimspielen');
});

test('Spieltag in Karten: Geschichte mit Balken, Schliessen zum Spiel, letzte Karte mit Statistik und Teilen, ohne Vorschau', () => {
  const route = parseRoute('#/spiel/2/kurz');
  const render = step =>
    parseHTML(
      '<html><body>' +
        String(
          renderSpiel({
            route,
            state: {data: {games, tables: {}}, live: null},
            now,
            load: () => ({status: 'loading'}),
            api: {},
            ui: {rbStep: step}
          })
        ) +
        '</body></html>'
    ).document;
  const first = render(0);
  assert.ok(first.querySelector('.rb'));
  assert.equal(first.querySelector('.rb-close').getAttribute('href'), '#/spiel/2/bericht');
  assert.match(first.querySelector('.rb-slide').textContent, /34:29/);
  const last = render(99);
  assert.equal(last.querySelector('.rb-slide').getAttribute('data-rb-id'), 'weiter');
  assert.equal(last.querySelector('a[href="#/spiel/3"]'), null, 'keine Vorschau auf das nächste Spiel');
  assert.doesNotMatch(last.querySelector('.rb-slide').textContent, /Jetzt tippen|Weiter geht/);
  assert.equal(last.querySelector('.rb-acts a[href="#/spiel/2/bericht"]').textContent.trim(), 'Ganze Statistik');
  assert.ok(last.querySelector('[data-share-image="2"]'));
  // Sieg: erste Karte mit Stempel, Strahlen und Konfetti (nur Schmuck), Zahl gross
  assert.equal(first.querySelector('.rb-stamp').textContent, 'Sieg!');
  assert.ok(first.querySelector('.rb-burst[aria-hidden="true"]') && first.querySelector('.rb-confetti'));
  assert.ok(first.querySelector('.rb-body.rb-win'));
  assert.match(first.querySelector('.rb-head .rb-tag').textContent, /QHL/, 'kurzer Wettbewerb bleibt als Marke im Satz');
});

test('Spiel-Story: Schlagzeile nach Resultat und Ort, Tipp-Punkte in der Unterzeile', async () => {
  const {storyHeadline, storyTeaser} = await import('../src/kadetten/js/views/story.js');
  assert.equal(storyHeadline(games[1]), 'Der Sieg in der BBC Arena');
  assert.equal(
    storyHeadline({...games[1], home: 'HC Izvidac', away: OWN, score: [29, 34], venue: 'Sportska Dvorana Ljubuski, Ljubuski'}),
    'Der Sieg in Ljubuski'
  );
  assert.equal(
    storyHeadline({...games[1], home: 'Wacker Thun', away: OWN, score: [30, 28], venue: 'Lachen, Thun'}),
    'Die Niederlage in Thun'
  );
  assert.equal(storyHeadline({...games[1], score: [28, 28]}), 'Das Remis gegen Kriens-Luzern');
  const d = parseHTML('<html><body>' + String(storyTeaser(games[1])) + '</body></html>').document;
  assert.equal(d.querySelector('a.teaser').getAttribute('href'), '#/spiel/2/kurz');
  assert.equal(d.querySelector('.teaser-k').textContent, 'Spiel-Story');
  assert.match(d.querySelector('.teaser-s').textContent, /^Resultat, Wendepunkt, bester Werfer$/);
  assert.equal(String(storyTeaser(games[2])), '', 'ohne Resultat keine Kachel');
});

test('Spiel-Story im Cup: Wettbewerb steht in der Kopfzeile statt im Satz, «Weiter im Cup!», keine Siegerkarte bei Niederlage', () => {
  const cup = {
    id: 'c',
    date: '2027-03-14',
    time: '20:00',
    home: 'HC Kriens-Luzern',
    away: OWN,
    league: 'Mobiliar-Cup M',
    venue: 'Pilatus Arena, Kriens',
    score: [26, 33]
  };
  const render = game =>
    parseHTML(
      '<html><body>' +
        String(
          renderSpiel({
            route: parseRoute('#/spiel/c/kurz'),
            state: {data: {games: [game], tables: {}}, live: null},
            now,
            load: () => ({status: 'loading'}),
            api: {},
            ui: {rbStep: 0}
          })
        ) +
        '</body></html>'
    ).document;
  const won = render(cup);
  assert.match(won.querySelector('.rb-k').textContent, /Spiel-Story · .*Mobiliar-Cup$/);
  assert.equal(won.querySelector('.rb-head .rb-tag'), null, 'kein langer Name mitten im Satz');
  assert.equal(won.querySelector('.rb-stamp').textContent, 'Weiter im Cup!');
  const lost = render({...cup, score: [30, 28]});
  assert.equal(lost.querySelector('.rb-stamp'), null);
  assert.equal(lost.querySelector('.rb-body.rb-win'), null);
});

test('Spiel-Story: Tippkarte nennt das Tippspiel, den Tipp und den Endstand', () => {
  const cards = personalCards({game: games[1], report, favourite: 22, tips: {1: [30, 28], 2: [33, 29]}, visited: [], games, now});
  const tipp = cards.find(c => c.id === 'tipp');
  assert.equal(tipp.kicker, 'Tippspiel');
  assert.equal(tipp.label, 'Dein Tipp');
  assert.match(tipp.text, /^Endstand 34:29\. 1 Punkt im Tippspiel\./);
});

test('Spiel-Story ohne offiziellen Bericht: Hinweis, dass Werfer und Torverlauf folgen; unvollständiger Bericht wird bald neu geladen', async () => {
  const {reportComplete} = await import('../src/kadetten/js/views/bericht.js');
  const {createStore} = await import('../src/kadetten/js/store.js');
  const story = load =>
    parseHTML(
      '<html><body>' +
        String(
          renderSpiel({
            route: parseRoute('#/spiel/2/kurz'),
            state: {data: {games, tables: {}}, live: null},
            now,
            load,
            api: {},
            ui: {rbStep: 0}
          })
        ) +
        '</body></html>'
    ).document.querySelector('.rb-hint').textContent;
  assert.match(
    story(() => ({status: 'error'})),
    /Werfer und Torverlauf folgen/
  );
  assert.match(
    story(() => ({status: 'ready', value: {shv: null, archive: {goals: []}}})),
    /folgen/
  );
  assert.match(
    story(() => ({status: 'loading'})),
    /Spielbericht wird geladen/
  );

  const qhl = games[1];
  assert.equal(reportComplete({shv: null, archive: {goals: [{t: '1:00'}]}}, qhl), false);
  assert.equal(reportComplete({shv: {teams: [{}, {}]}, archive: {goals: [{t: '1:00'}]}}, qhl), true);
  assert.equal(reportComplete({archive: {teams: [{}, {}], goals: [{t: '1:00'}]}}, {...qhl, league: 'EHL'}), true);

  let t = 0,
    calls = 0;
  const store = createStore({api: {}, storage: null, now: () => t});
  const age = v => (v.full ? 900000 : 60000);
  const fn = async () => ({full: ++calls > 1});
  store.load('k', fn, age);
  await new Promise(r => setTimeout(r, 0));
  t = 30000;
  store.load('k', fn, age);
  assert.equal(calls, 1, 'innerhalb einer Minute kein neuer Abruf');
  t = 61000;
  store.load('k', fn, age);
  await new Promise(r => setTimeout(r, 0));
  assert.equal(calls, 2, 'unvollständiger Bericht nach einer Minute neu abgefragt');
  t = 200000;
  store.load('k', fn, age);
  assert.equal(calls, 2, 'vollständiger Bericht bleibt 15 Minuten');
});

test('Spiel-Story: kein «folgt»-Hinweis mehr bei alten Spielen ohne Bericht', () => {
  const html = String(
    renderSpiel({
      route: parseRoute('#/spiel/1/kurz'),
      state: {data: {games, tables: {}}, live: null},
      now: Date.parse('2027-03-20T09:00:00+01:00'),
      load: () => ({status: 'error'}),
      api: {},
      ui: {rbStep: 0}
    })
  );
  assert.doesNotMatch(html, /folgen, sobald/);
  assert.match(html, /Tippen für weiter/);
});
