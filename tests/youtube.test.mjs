import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseFeed, parseHighlightTitle, similarTeam, gameForHighlight, refreshYoutube, FEED_URL} from '../scripts/lib/youtube.mjs';

const entry = (id, title, published, kind = 'watch?v=') =>
  `<entry><id>yt:video:${id}</id><yt:videoId>${id}</yt:videoId><title>${title}</title><link rel="alternate" href="https://www.youtube.com/${kind}${id}"/><published>${published}</published></entry>`;
const feed = (...entries) => `<?xml version="1.0"?><feed><title>Kadetten Schaffhausen</title>${entries.join('')}</feed>`;
const OWN = 'Kadetten Schaffhausen';
const games = [
  {id: '508409', date: '2026-12-09', home: 'Handball Stäfa', away: OWN, league: 'QHL', score: [24, 34]},
  {id: 'izv', date: '2026-11-17', home: 'HC Izvidac', away: OWN, league: 'EHL', score: [29, 34]},
  {id: 'cha', date: '2026-11-24', home: OWN, away: 'Chambery Savoie Mont Blanc HB', league: 'EHL', score: [28, 28]},
  {id: 'next', date: '2026-12-19', home: 'BSV Bern', away: OWN, league: 'QHL'}
];

test('Feed: Videos mit ID, Titel, Datum; Shorts erkannt; Sonderzeichen entschlüsselt; Ungültiges fällt weg', () => {
  const list = parseFeed(
    feed(
      entry('UffmrhL8d3s', 'Highlights Handball Stäfa 🆚️ Kadetten  Schaffhausen | QHL 🏆', '2026-12-10T16:00:00+00:00'),
      entry('SY4qSuwaSZM', 'Air-Luka 🚀 &amp; mehr', '2026-11-18T10:00:00+00:00', 'shorts/'),
      entry('kaputt', 'Ohne gültige ID', '2026-11-18T10:00:00+00:00')
    )
  );
  assert.deepEqual(
    list.map(v => [v.id, v.short]),
    [
      ['UffmrhL8d3s', false],
      ['SY4qSuwaSZM', true]
    ]
  );
  assert.equal(list[1].title, 'Air-Luka 🚀 & mehr');
});

test('Highlight-Titel: Heim und Gast, mit Emoji oder «vs», sonst null', () => {
  assert.deepEqual(parseHighlightTitle('Highlights RK Izvidac 🆚️ Kadetten Schaffhausen | European Handball League 🏆'), {
    home: 'RK Izvidac',
    away: 'Kadetten Schaffhausen'
  });
  assert.deepEqual(parseHighlightTitle('Highlights Kadetten Schaffhausen vs BSV Bern'), {home: 'Kadetten Schaffhausen', away: 'BSV Bern'});
  assert.equal(parseHighlightTitle('Wir sind Kadetten! 🧡🖤'), null);
  assert.ok(similarTeam('RK Izvidac', 'HC Izvidac'));
  assert.ok(similarTeam('Chambéry Savoie', 'Chambery Savoie Mont Blanc HB'));
  assert.ok(!similarTeam('Handball Stäfa', 'Handball Emmen'), 'das Wort «Handball» allein reicht nicht');
});

test('Zuordnung: Kadetten auf derselben Seite, Gegner ähnlich, Spiel bis 7 Tage vor dem Video', () => {
  const v = (title, published) => ({id: 'x', title, published});
  assert.equal(
    gameForHighlight(v('Highlights Handball Stäfa 🆚️ Kadetten  Schaffhausen | QHL', '2026-12-10T16:00:00Z'), games)?.id,
    '508409'
  );
  assert.equal(gameForHighlight(v('Highlights RK Izvidac 🆚️ Kadetten Schaffhausen', '2026-11-18T13:00:00Z'), games)?.id, 'izv');
  assert.equal(gameForHighlight(v('Highlights Kadetten Schaffhausen 🆚️ Chambéry Savoie', '2026-11-25T11:00:00Z'), games)?.id, 'cha');
  assert.equal(
    gameForHighlight(v('Highlights Kadetten Schaffhausen 🆚️ Handball Stäfa', '2026-12-10T16:00:00Z'), games),
    null,
    'falsche Seite'
  );
  assert.equal(gameForHighlight(v('Highlights Handball Stäfa 🆚️ Kadetten Schaffhausen', '2026-12-20T16:00:00Z'), games), null, 'zu spät');
  assert.equal(
    gameForHighlight(v('Highlights BSV Bern 🆚️ Kadetten Schaffhausen', '2026-12-20T16:00:00Z'), games),
    null,
    'Spiel ohne Resultat'
  );
});

test('Aktualisierung: Highlights je Spiel bleiben erhalten, Fehler behalten den letzten Stand', async () => {
  const xml = feed(entry('UffmrhL8d3s', 'Highlights Handball Stäfa 🆚️ Kadetten Schaffhausen | QHL 🏆', '2026-12-10T16:00:00+00:00'));
  let url = '';
  const previous = {highlights: {alt: {id: 'GMfoo3MXKQI', title: 'Highlights alt', published: '2026-11-12T19:06:33+00:00'}}};
  const ok = await refreshYoutube(
    {games, youtube: previous},
    {fetchFn: async u => ((url = u), {ok: true, text: async () => xml}), now: Date.parse('2026-12-17T08:00:00Z')}
  );
  assert.equal(url, FEED_URL);
  assert.equal(ok.ok, true);
  assert.equal(ok.videos.length, 1);
  assert.deepEqual(Object.keys(ok.highlights), ['508409', 'alt']);
  const failed = await refreshYoutube({games, youtube: ok}, {fetchFn: async () => ({ok: false, status: 503})});
  assert.equal(failed.ok, false);
  assert.match(failed.error, /503/);
  assert.deepEqual(failed.highlights, ok.highlights);
});
