import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {playerMentions, short, SENTENCE_MAX} from '../server/player-news.mjs';
import {playerNews, countKinds, filterKind, firstName} from '../src/kadetten/js/player-news.js';
import {parseRoute, href, parentHash} from '../src/kadetten/js/router.js';
import {playerNewsSection, renderSpielerNews} from '../src/kadetten/js/views/spieler-news.js';

const SQUAD = [
  {number: 1, name: 'Leon Bergmann'},
  {number: 3, name: 'Yari Prince'},
  {number: 7, name: 'Silas Müller'},
  {number: 10, name: 'Josip Perić'},
  {number: 16, name: 'Mathieu Seravalli'}
];
// Sätze aus echten Beiträgen von kadettensh.ch (Saison 2026/27).
const article = `
<p>«Es ist brutal, was die Fans diese Saison machen», strahlte Leon Bergmann nach dem letzten Heimspiel des Jahres.</p>
<p>Von Anfang an hatten wir einen überragenden Mathieu Seravalli im Tor», so ein sehr zufriedener Josip Peric nach Spielschluss.</p>
<p>«Am Ende sind wir sehr zufrieden», so Peric.</p>
<h3>Yari Prince mit sieben Toren</h3>
<p>Beim Gegner traf Müller dreimal.</p>
<p>Kadetten Schaffhausen: Bergmann, Seravalli; Prince (7/7), Müller, Perić (3/4).</p>`;

test('News zum Spieler: Art und Satz je Kaderspieler aus dem Volltext', () => {
  const m = Object.fromEntries(playerMentions({title: 'Handballfest in Orange', content: article}, SQUAD).map(x => [x.n, x]));
  assert.equal(m[1].k, 'quote', 'Bergmann spricht selbst');
  assert.match(m[1].s, /^«Es ist brutal/);
  assert.equal(m[10].k, 'quote', 'Peric spricht (Akzent im Kader, ohne im Text)');
  assert.equal(m[16].k, 'mention', 'im Zitat eines anderen nur erwähnt');
  assert.equal(m[3].k, 'mention');
  assert.equal(m[3].s, 'Yari Prince mit sieben Toren');
  assert.ok(!m[7], 'nur Nachname eines Gegners: kein Treffer, die Aufstellung zählt nicht');
  const about = playerMentions(
    {title: 'Leon Bergmann wechselt im Sommer in die Bundesliga', content: '<p>Bergmann: «Das bedeutet mir viel.»</p>'},
    SQUAD
  );
  assert.deepEqual(about, [{n: 1, k: 'about', s: 'Bergmann: «Das bedeutet mir viel.»'}]);
  assert.deepEqual(playerMentions({title: 'Espoirs', content: '<p>Kadetten Schaffhausen: Bergmann (0/1), Leon Bergmann</p>'}, SQUAD), []);
});

test('News zum Spieler: lange Sätze werden um den Namen gekürzt', () => {
  const long =
    'Darüber hinaus wurde Ariel Pietrasik für Polen, Odinn Thor Rikhardsson für Island, Leon Bergmann in das österreichische Nationalteam, Daniel Reznicky für Tschechien und Patrik Martinovic für Kroatien aufgeboten sowie Yari Prince für eine weitere Auswahl.';
  const cut = short(long, 'Prince');
  assert.ok(cut.length <= SENTENCE_MAX + 2);
  assert.match(cut, /^… .*Yari Prince/);
  assert.match(short(long, 'Pietrasik'), /^Darüber hinaus wurde Ariel Pietrasik.* …$/);
});

const stories = [
  {
    id: '35167',
    title: 'Mission Titelverteidigung: Final Four im Cup',
    date: '22.12.2026',
    image: '',
    topics: ['mannschaft', 'cup'],
    players: [{n: 1, k: 'quote', s: '«Es ist brutal, was die Fans diese Saison machen», strahlte Leon Bergmann.'}]
  },
  {
    id: '35121',
    title: 'Handballfest in Orange',
    date: '16.12.2026',
    image: '',
    topics: ['mannschaft', 'qhl'],
    players: [{n: 1, k: 'mention', s: 'Von Anfang an hatten wir einen überragenden Leon Bergmann im Tor'}]
  },
  {
    id: '35070',
    title: 'Leon Bergmann wechselt im Sommer in die Bundesliga',
    date: '10.12.2026',
    image: 'https://kadettensh.ch/b.jpg',
    topics: ['mannschaft', 'qhl'],
    players: [{n: 1, k: 'about', s: ''}]
  },
  {
    id: '34965',
    title: 'Ungeschlagen in die Play-offs der European League',
    date: '02.12.2026',
    image: '',
    topics: ['mannschaft', 'europacup'],
    players: [{n: 1, k: 'mention', s: 'Leon Bergmann hält 58 Prozent der Würfe'}]
  },
  {id: '1', title: 'Ohne Spieler', date: '01.12.2026', image: ''}
];

test('News zum Spieler: Treffer, Zählung, Filter und Adressen', () => {
  const items = playerNews(stories, 1);
  assert.deepEqual(
    items.map(i => i.story.id),
    ['35167', '35121', '35070', '34965']
  );
  assert.deepEqual(countKinds(items), {alle: 4, about: 1, quote: 1, mention: 2});
  assert.deepEqual(
    filterKind(items, 'quote').map(i => i.story.id),
    ['35167']
  );
  assert.equal(filterKind(items, 'alle').length, 4);
  assert.deepEqual(playerNews(stories, 3), []);
  assert.equal(firstName('Leon Bergmann'), 'Leon');
  assert.deepEqual(parseRoute('#/team/1/news'), {area: 'team', view: 'spielernews', id: '1'});
  assert.equal(href.spielerNews(1), '#/team/1/news');
  assert.equal(parentHash('#/team/1/news'), '#/team/1');
});

const dom = h => parseHTML('<html><body>' + String(h) + '</body></html>').document;

test('News zum Spieler: Abschnitt auf der Spielerseite und Unterseite', () => {
  let doc = dom(playerNewsSection({number: 1, name: 'Leon Bergmann'}, stories));
  assert.equal(doc.querySelector('#sp-news').textContent, 'In den News');
  assert.match(doc.querySelector('.lead-story').textContent, /Über ihn · 10\.12\.2026[\s\S]*wechselt im Sommer/);
  assert.equal(doc.querySelector('.lead-story').getAttribute('href'), '#/news/35070');
  const rows = [...doc.querySelectorAll('.sp-news-rows .rl')];
  assert.equal(rows.length, 2, 'zwei neueste Erwähnungen ohne den Aufmacher');
  assert.match(rows[0].querySelector('.snip').textContent, /Es ist brutal/);
  assert.equal(rows[0].querySelector('.topic').textContent, 'Cup');
  assert.match(doc.body.textContent, /Alle 4 News zu Leon/);
  assert.equal(String(playerNewsSection({number: 3, name: 'Yari Prince'}, stories)), '', 'ohne Treffer kein Abschnitt');

  doc = dom(renderSpielerNews({route: {id: '1'}, state: {data: {stories}}, ui: {}}));
  assert.equal(doc.querySelector('h1').textContent, 'Leon Bergmann');
  assert.deepEqual(
    [...doc.querySelectorAll('.chip')].map(c => c.textContent),
    ['Alle 4', 'Über ihn 1', 'Zitate 1']
  );
  assert.equal(doc.querySelectorAll('.news-rows .rl').length, 4);
  doc = dom(renderSpielerNews({route: {id: '1'}, state: {data: {stories}}, ui: {spNews: 'quote'}}));
  assert.equal(doc.querySelectorAll('.news-rows .rl').length, 1);
  doc = dom(renderSpielerNews({route: {id: '3'}, state: {data: {stories}}, ui: {}}));
  assert.match(doc.body.textContent, /Yari kommt in den Vereinsnews noch nicht vor/);
  assert.ok(!doc.querySelector('.chip'));
});

test('Ríkharðsson: Artikel und Suche finden ihn in beiden Schreibweisen', async () => {
  const {matchesQuery, searchText} = await import('../src/kadetten/js/news.js');
  for (const name of ['Odinn Rikhardsson', 'Odinn Ríkharðsson']) {
    const hits = playerMentions({title: 'Vertrag verlängert', content: `<p>Flügel ${name} bleibt bei den Kadetten.</p>`});
    assert.deepEqual(
      hits.map(h => [h.n, h.k]),
      [[6, 'mention']],
      name
    );
    for (const query of ['rikhardsson', 'Ríkharðsson'])
      assert.ok(matchesQuery(searchText({title: name, text: ''}), query), `${query} in ${name}`);
  }
});
