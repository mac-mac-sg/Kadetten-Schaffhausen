import {test} from 'node:test';
import assert from 'node:assert/strict';
import {upcomingOpponents, topShvScorer, topEhfScorer, refreshTopScorers} from '../scripts/lib/top-scorers.mjs';

const OWN = 'Kadetten Schaffhausen';
const game = (date, home, away, league, score) => ({id: date + home, date, time: '19:00', home, away, league, ...(score ? {score} : {})});
const games = [
  game('2026-12-12', 'RTV 1879 Basel', OWN, 'QHL', [32, 43]),
  game('2026-12-16', OWN, 'HC Kriens-Luzern', 'QHL'),
  game('2026-12-19', 'BSV Bern', OWN, 'QHL'),
  game('2026-12-26', OWN, 'TSV St. Otmar St. Gallen', 'Mobiliar-Cup M'),
  game('2027-02-16', 'Elverum Handball', OWN, 'EHL')
];

test('Nächste Gegner: nur kommende QHL- und EHL-Spiele, ohne Cup und Gespieltes', () => {
  assert.deepEqual(upcomingOpponents(games, '2026-12-15'), [
    {league: 'QHL', team: 'HC Kriens-Luzern'},
    {league: 'QHL', team: 'BSV Bern'},
    {league: 'EHL', team: 'Elverum Handball'}
  ]);
});

test('Bester Werfer beim SHV: meiste Tore, Schnitt pro Spiel, 7-m', () => {
  const data = {
    playerStaff: [
      {
        useReducedResultDisplay: false,
        player: [
          {teamId: 41439, firstName: 'Marin', lastName: 'Sipic', games: 15, totalScore: 91, totalScore7m: 0},
          {teamId: 41439, playerId: 365174, firstName: 'Mykola', lastName: 'Bilyk', games: 18, totalScore: 102, totalScore7m: 0},
          {teamId: 99, firstName: 'Fremd', lastName: 'Team', games: 1, totalScore: 500, totalScore7m: 0}
        ]
      }
    ]
  };
  assert.deepEqual(topShvScorer(data, 41439), {
    playerId: 365174,
    name: 'Mykola Bilyk',
    goals: 102,
    games: 18,
    perGame: 5.7,
    sevenMeterGoals: 0
  });
  assert.throws(() => topShvScorer({playerStaff: []}, 41439), /Keine SHV-Spielerwerte/);
});

test('Bester Werfer bei der EHF: Feldspieler und Torhüter, mit Rückennummer', () => {
  const p = (first, last, goals, nr) => ({person: {firstName: first, lastName: last}, score: {goals}, shirtNumber: nr});
  assert.deepEqual(topEhfScorer({players: [p('Frederik', 'Pedersen', 46, '95'), p('Kevin', 'Gulliksen', 48, '34')], goalKeepers: []}), {
    name: 'Kevin Gulliksen',
    goals: 48,
    shirtNumber: 34
  });
});

test('Aktualisierung: Kadetten und Gegner beim SHV, EHL bei der EHF; bei Fehlern bleibt der letzte Eintrag, alte Gegner fallen weg', async () => {
  const query = async (q, {teamId}) =>
    /games\(/.test(q)
      ? {
          games: [
            {
              seasonId: 2026,
              leagueShortName: 'QHL',
              homeTeamId: 41473,
              homeTeamName: OWN,
              awayTeamId: 41439,
              awayTeamName: 'HC Kriens-Luzern'
            }
          ]
        }
      : teamId === 41473
        ? {
            playerStaff: [
              {
                player: [
                  {teamId, playerId: 341559, firstName: 'Odinn', lastName: 'Ríkharðsson', games: 16, totalScore: 122, totalScore7m: 48}
                ]
              }
            ]
          }
        : {playerStaff: [{player: [{teamId, firstName: 'Mykola', lastName: 'Bilyk', games: 18, totalScore: 102, totalScore7m: 0}]}]};
  const clubs = `<a class="tg-item" href="/men/2026-27/clubs/details/YQKddQ9mJGWgSIhbJXZIkA/ElverumHandball/"><span class="tg-name">Elverum Håndball</span></a>`;
  const kadettenPage = `<div id="vue-container-clubDetails" data-club-id="uyEpUicNjwv8hCX9B7A3sg" data-club-details-url="/umbraco/api/clubdetailsapi/Players" data-competition-id="c1" data-round-id="r1" data-content-id="1" data-culture="en-US"></div>`;
  const seen = [];
  const fetchFn = async url => {
    seen.push(String(url));
    if (String(url).endsWith('/clubs/')) return new Response(clubs);
    if (String(url).includes('clubdetailsapi')) {
      assert.match(String(url), /clubId=YQKddQ9mJGWgSIhbJXZIkA/);
      return Response.json({
        players: [{person: {firstName: 'Kevin', lastName: 'Gulliksen'}, score: {goals: 48}, shirtNumber: 34}],
        goalKeepers: []
      });
    }
    return new Response(kadettenPage);
  };
  const previous = {
    'QHL|BSV Bern': {league: 'QHL', team: 'BSV Bern', name: 'Nico Eggimann', goals: 100, source: 'SHV'},
    'QHL|Wacker Thun': {league: 'QHL', team: 'Wacker Thun', name: 'Alt', goals: 1, source: 'SHV'}
  };
  const out = await refreshTopScorers({games, topScorers: previous}, {fetchFn, query, now: new Date('2026-12-15T10:00:00Z')});
  assert.deepEqual(Object.keys(out), ['QHL|Kadetten Schaffhausen', 'QHL|HC Kriens-Luzern', 'QHL|BSV Bern', 'EHL|Elverum Handball']);
  assert.deepEqual(
    [out['QHL|Kadetten Schaffhausen'].playerId, out['QHL|Kadetten Schaffhausen'].goals],
    [341559, 122],
    'Kadetten aus derselben SHV-Liste wie die QHL-Gegner'
  );
  assert.equal(out['QHL|HC Kriens-Luzern'].name, 'Mykola Bilyk');
  assert.equal(out['QHL|BSV Bern'].name, 'Nico Eggimann', 'Bern nicht im SHV-Spielplan: letzter Eintrag bleibt');
  assert.equal(out['QHL|BSV Bern'].ok, false);
  assert.deepEqual(
    [out['EHL|Elverum Handball'].name, out['EHL|Elverum Handball'].goals, out['EHL|Elverum Handball'].source],
    ['Kevin Gulliksen', 48, 'EHF']
  );
  assert.equal(out['QHL|Wacker Thun'], undefined, 'kein kommender Gegner mehr');
});
