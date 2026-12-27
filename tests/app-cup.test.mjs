import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {final4FollowUp, isCup, cupRun, withCupStages} from '../src/kadetten/js/cup.js';
import {winterBreak, recap} from '../src/kadetten/js/rueckblick.js';
import {renderRueckblick, recapTiles} from '../src/kadetten/js/views/rueckblick.js';
import {renderJetzt} from '../src/kadetten/js/views/jetzt.js';

import {createStore} from '../src/kadetten/js/store.js';
import {storyHeadline, storyWinDecor} from '../src/kadetten/js/views/story.js';
import {matchImageModel} from '../src/kadetten/js/share-image.js';
import {gameRow} from '../src/kadetten/js/views/parts.js';
import {leadStory} from '../src/kadetten/js/vorschau.js';
import {cupStakes} from '../src/kadetten/js/views/vorschau.js';
import {gewinnscore} from '../src/kadetten/js/gewinnscore.js';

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

// Cupweg im Rückblick: zwei echte Runden der Saison 2026/27, Final4 als Testfall.
const cupSeason = (semi, second) => [
  g('q0', '2026-12-12', '18:00', OWN, 'Wacker Thun', [30, 25]),
  g('r1', '2026-10-31', '20:00', 'Handball Emmen', OWN, [34, 45], CUP, 'Emmen Rossmoos, Emmen'),
  g('r2', '2026-11-21', '20:00', 'HC Kriens-Luzern', OWN, [26, 33], CUP, KRIENS),
  g('c1', '2026-12-26', '16:00', OWN, 'TSV St. Otmar St. Gallen', semi, CUP, KRIENS),
  ...(second ? [g('c2', '2026-12-27', '15:00', 'Pfadi Winterthur', OWN, second, CUP, KRIENS)] : []),
  g('e1', '2027-02-16', '18:45', 'Elverum Handball', OWN, null, 'EHL', 'Terningen Arena, Elverum')
];
const afterF4 = at('2026-12-28T10:00:00+01:00');

test('Cupweg: Ausgang des Final4 nur aus den Resultaten', () => {
  const won = cupRun(cupSeason([31, 28], [27, 30]), afterF4, ['c2']);
  assert.equal(won.result, 'sieger');
  assert.equal(won.place, 'Kriens');
  assert.equal(won.seenFinal4, true);
  assert.deepEqual(
    won.rows.map(r => [r.label, r.score.join(':'), r.outcome, r.seen]),
    [
      ['Emmen', '45:34', 'S', false],
      ['Kriens', '33:26', 'S', false],
      ['Halbfinal', '31:28', 'S', false],
      ['Final', '30:27', 'S', true]
    ]
  );
  assert.equal(cupRun(cupSeason([31, 28], [30, 27]), afterF4).result, 'final');
  const third = cupRun(cupSeason([28, 31], [27, 30]), afterF4);
  assert.deepEqual([third.result, third.rows.at(-1).label], ['platz3', 'Spiel um Platz 3']);
  assert.equal(cupRun(cupSeason([28, 31], [30, 27]), afterF4).result, 'platz4');
  assert.equal(cupRun(cupSeason([30, 30], [27, 30]), afterF4).result, null, 'unentschieden: kein Titel');
  assert.equal(cupRun(cupSeason([31, 28], null), afterF4).result, null, 'zweiter Tag fehlt');
  assert.equal(cupRun(cupSeason(null, null), afterF4), null, 'ohne gespieltes Final4 kein Cupweg');
});

test('Cupweg in «Deine Halbzeit»: Pokal-Moment nur beim Cupsieg, Stufen bei jedem Ausgang', () => {
  globalThis.localStorage = memory();
  const slides = r => r.slides.map(s => s.id);
  const won = recap({data: {games: cupSeason([31, 28], [27, 30]), tables: {}}, now: afterF4, visited: ['c1'], s: memory()});
  assert.equal(won.half, true);
  assert.deepEqual(slides(won).slice(0, 4), ['intro', 'bilanz', 'pokal', 'cupweg']);
  assert.equal(won.slides[0].trophy, true);
  assert.deepEqual([won.slides[2].theme, won.slides[3].theme], ['or', 'bk']);
  assert.deepEqual(recapTiles(won)[0], ['Cupsieger', 'Mobiliar-Cup 2026/27']);
  const third = recap({data: {games: cupSeason([28, 31], [27, 30]), tables: {}}, now: afterF4, visited: [], s: memory()});
  assert.deepEqual(slides(third).slice(0, 3), ['intro', 'bilanz', 'cupweg']);
  assert.equal(third.slides[0].trophy, false);
  assert.notEqual(recapTiles(third)[0]?.[0], 'Cupsieger');

  const page = (games, step) =>
    parseHTML(
      '<html><body>' +
        String(renderRueckblick({state: {data: {games, tables: {}}}, now: afterF4, ui: {rbStep: step, rbAuto: false}})) +
        '</body></html>'
    ).document;
  globalThis.localStorage = memory();
  localStorage.setItem('v2:app-my-games', JSON.stringify(['c2']));
  const games = cupSeason([31, 28], [27, 30]);
  assert.match(page(games, 0).querySelector('.rb-body').textContent, /Mit Pokal in die Pause\./);
  const pokal = page(games, 2);
  assert.ok(pokal.querySelector('.rb.rb-or'));
  assert.match(pokal.querySelector('h2').textContent, /Cup\u00adsieger\./);
  assert.match(pokal.body.textContent, /30:27[\s\S]*Final gegen Pfadi Winterthur, 27\.12\., Kriens\./);
  assert.deepEqual(
    [...pokal.querySelectorAll('.rb-path li')].map(li => li.textContent),
    ['Emmen', 'Kriens', 'Halbfinal', 'Final']
  );
  assert.equal(pokal.querySelector('.rb-body .rb-tag').textContent, 'Du warst in Kriens dabei.');
  const weg = page(games, 3);
  assert.ok(weg.querySelector('.rb.rb-bk'));
  const steps = [...weg.querySelectorAll('.rb-steps li')];
  assert.equal(steps.length, 4);
  assert.ok(steps[0].classList.contains('top'), 'das letzte Spiel steht oben');
  assert.match(steps[0].textContent, /27\.12\. · Final[\s\S]*Pfadi Winterthur · Sieg[\s\S]*Du warst dabei[\s\S]*30:27/);
  assert.match(steps[3].textContent, /31\.10\. · Emmen[\s\S]*45:34/);
  assert.equal(weg.querySelectorAll('.rb-steps em').length, 1);
  const lost = page(cupSeason([28, 31], [30, 27]), 2);
  assert.equal(lost.querySelector('h2').textContent, 'Platz 4.');
});

// Echte Spiele vom Final4 2026: Der SHV nennt beide Tage nur «Mobiliar-Cup M».
const final4 = (semi, second) => [
  g('q0', '2026-12-12', '18:00', OWN, 'Wacker Thun', [30, 25]),
  g('v', '2026-11-21', '20:00', 'HC Kriens-Luzern', OWN, [26, 33], CUP, KRIENS),
  g('c1', '2026-12-26', '16:00', OWN, 'TSV St. Otmar St. Gallen', semi, CUP, KRIENS),
  g('c2', '2026-12-27', '19:00', OWN, 'Handball Stäfa', second, CUP, KRIENS)
];
const stage = (games, id) => withCupStages(games).find(x => x.id === id).cupStage;

test('Final4: Halbfinal, Final und Spiel um Platz 3 werden am Spiel vermerkt', () => {
  assert.equal(stage(final4([34, 23], [42, 26]), 'c1'), 'halbfinal');
  assert.equal(stage(final4([34, 23], null), 'c2'), 'final', 'auch vor dem Anpfiff');
  assert.equal(stage(final4([23, 34], null), 'c2'), 'platz3');
  assert.equal(stage(final4(null, null), 'c2'), 'final4', 'Halbfinal noch ohne Resultat');
  assert.equal(stage(final4([34, 23], null), 'v'), undefined, 'Viertelfinal bleibt ein normales Cupspiel');
  assert.equal(stage(final4([34, 23], null), 'q0'), undefined);
});

test('Datenstand: die Stufe steht nach dem Laden und aus dem Gerätespeicher bereit', async () => {
  const storage = memory();
  const api = {data: async () => ({games: final4([34, 23], [42, 26]), tables: {}})};
  const a = createStore({api, storage});
  await a.refresh();
  const b = createStore({api, storage});
  for (const s of [a, b]) assert.equal(s.state.data.games.find(x => x.id === 'c2').cupStage, 'final');
});

test('Cupfinal: Titelseite, Spiel-Story, Teilen-Bild und Spielplan nennen den Cupsieg', () => {
  const games = withCupStages(final4([34, 23], [42, 26]));
  const final = games.find(x => x.id === 'c2');
  const now = at('2026-12-27T21:30:00+01:00');
  const d = parseHTML(
    `<html><body>${renderJetzt({state: {data: {games, tables: {}, stories: []}, live: {finished: {...final}}}, now, load: () => ({status: 'loading'}), api: {}, ui: {}})}</body></html>`
  ).document;
  assert.match(d.querySelector('.match-score').textContent, /Cupfinal/);
  assert.doesNotMatch(d.body.textContent, /Mobiliar-Cup M/);
  assert.equal(storyHeadline(final), 'Der Cupsieg in Kriens');
  assert.equal(storyHeadline({...final, score: [26, 42]}), 'Die Niederlage im Cupfinal');
  assert.match(String(storyWinDecor(final)), /Cupsieger!/);
  assert.match(String(storyWinDecor(games.find(x => x.id === 'c1'))), /Im Cupfinal!/);
  const image = matchImageModel({kind: 'end', game: final, outcome: 'S'});
  assert.equal(image.stamp, 'Cupsieger!');
  assert.match(image.tag, /^Cupfinal · /);
  const row = String(gameRow(final, now));
  assert.match(row, /Cupfinal/);
  assert.doesNotMatch(row, /Heim/, 'neutraler Ort');
});

test('Cupfinal: Vorschau spricht vom Pokal, ohne Heimspiel und Heimvorteil', () => {
  const final = withCupStages(final4([34, 23], null)).find(x => x.id === 'c2');
  const lead = leadStory({game: final});
  assert.equal(lead.headline, 'Wer gewinnt, holt den Cup.');
  assert.ok(!lead.facts.some(f => /Heim/.test(f.text)));
  const stakes = String(cupStakes(final));
  assert.match(stakes, /Cupsieg/);
  assert.doesNotMatch(stakes, /nächste Runde/);
  const row = {played: 18, goalsFor: 600, goalsAgainst: 540, points: 30};
  const score = game => gewinnscore({game, own: {...row, team: OWN}, opp: {...row, team: 'Handball Stäfa'}});
  assert.equal(score(final).home, 0);
  assert.ok(score({...final, cupStage: undefined}).home > 0);
});

test('Final4-Spiele zählen in «Deine Halbzeit» nicht als Heimspiele', () => {
  const games = withCupStages(final4([34, 23], [42, 26]));
  const slides = recap({data: {games, tables: {}}, now: at('2026-12-28T10:00:00+01:00'), visited: ['q0', 'c2'], s: memory()}).slides;
  assert.deepEqual([slides.find(x => x.id === 'halle').visits, slides.find(x => x.id === 'halle').home], [1, 1]);
  assert.ok(
    slides.find(x => x.id === 'pokal'),
    'Pokal-Moment bleibt'
  );
});
