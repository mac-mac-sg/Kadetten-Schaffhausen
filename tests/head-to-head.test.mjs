import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseDirectDuels} from '../server/live.mjs';

const OWN = 'Kadetten Schaffhausen',
  KL = 'HC Kriens-Luzern';
let id = 1;
const g = (date, league, home, away, score, season = 2026) => ({
  objectId: id++,
  isLive: false,
  seasonId: season,
  gameDateTime: date + 'T19:00:00',
  homeTeamName: home,
  homeTeamScore: score[0],
  awayTeamName: away,
  awayTeamScore: score[1],
  leagueShortName: league
});
const now = Date.parse('2026-12-15T12:00:00Z');

test('Direkte Duelle: QHL, Cup und Supercup der ersten Mannschaft, neueste zuerst', () => {
  const current = {
    games: [
      g('2026-09-20', 'QHL', KL, OWN, [38, 32]),
      g('2026-11-21', 'Mobiliar-Cup M', 'HC Kriens-Luzern (QHL)', 'Kadetten Schaffhausen (QHL)', [26, 33]),
      g('2026-12-16', 'QHL', OWN, KL, [0, 0]),
      g('2026-10-07', 'Mobiliar-Cup M', 'SG GS/Kadetten Espoirs SH (MNLB)', 'HC Kriens-Luzern (QHL)', [25, 30]),
      g('2026-11-01', 'MU17E', 'Kadetten Schaffhausen', 'HC Kriens-Luzern', [20, 20])
    ]
  };
  const old = {games: [g('2024-08-24', 'CH-SuperCup M', 'Kadetten Schaffhausen (QHL)', 'HC Kriens-Luzern (QHL)', [35, 34], 2024)]};
  const duels = parseDirectDuels(
    [
      {season: 2026, data: current},
      {season: 2024, data: old}
    ],
    OWN,
    KL,
    now
  );
  assert.deepEqual(
    duels.map(d => [d.date, d.competition, d.home, d.away, d.score.join(':')]),
    [
      ['2026-11-21', 'Cup', KL, OWN, '26:33'],
      ['2026-09-20', 'QHL', KL, OWN, '38:32'],
      ['2024-08-24', 'Supercup', OWN, KL, '35:34']
    ],
    'Ligazusatz entfernt, Nachwuchs, Espoirs und künftige Spiele ausgeschlossen'
  );
});

test('Direkte Duelle: «TSV» und Ligazusatz gelten als derselbe Verein', () => {
  const duels = parseDirectDuels(
    [
      {
        season: 2025,
        data: {games: [g('2025-12-27', 'Mobiliar-Cup M', 'Kadetten Schaffhausen (QHL)', 'TSV St. Otmar St. Gallen (QHL)', [28, 26], 2025)]}
      }
    ],
    OWN,
    'TSV St. Otmar St. Gallen',
    now
  );
  assert.deepEqual(
    duels.map(d => [d.home, d.away, d.competition]),
    [[OWN, 'TSV St. Otmar St. Gallen', 'Cup']]
  );
});
