import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {
  filterStories,
  topicLabel,
  newsTeam,
  hasTopics,
  matchesQuery,
  searchText,
  readNewsFilter,
  writeNewsFilter,
  NEWS_DEFAULT
} from '../src/kadetten/js/news.js';
import {parseRoute, href, switchesSibling, parentHash} from '../src/kadetten/js/router.js';
import {renderNews} from '../src/kadetten/js/views/jetzt.js';
import {newsTopics} from '../server/update.mjs';

const memory = () => {
  const m = new Map();
  return {getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k)};
};
// Echte Beiträge der Vereinshomepage mit ihren Kategorien (Dezember 2026).
const s = (id, title, categories, date = '20.12.2026') => ({id, title, text: 'Anriss', date, image: '', topics: newsTopics(categories)});
const STORIES = [
  s('35151', 'Kantersieg zum Abschluss der Hauptrunde', [1, 2]),
  s('35159', 'SPL2-Damen feiern souveränen Auswärtssieg in Basel', [113]),
  s('34808', 'Anmeldung Sichtungstrainings', [4, 11, 10, 12, 13]),
  s('35146', 'Letztes Spiel der Hauptrunde in Bern: «Wir jagen Kriens hinterher»', [1, 2, 6], '19.12.2026'),
  s('35136', 'Espoirs greifen nach dem Weihnachtsgeschenk', [7], '16.12.2026'),
  s('34848', 'Nach Cup-Coup in Kriens: Chambery kommt zum Europacup-Duell', [1, 9, 5], '23.11.2026'),
  s('91', 'Polysport-Tag', [91], '01.11.2026')
];

test('Newscenter: Kategorien der Homepage werden zu Bereichen der App', () => {
  assert.deepEqual(newsTopics([1, 2]), ['mannschaft', 'qhl']);
  assert.deepEqual(newsTopics([1, 9, 5]), ['mannschaft', 'cup', 'europacup']);
  assert.deepEqual(newsTopics([4, 11, 10]), ['nachwuchs']);
  assert.deepEqual(newsTopics([97, 113]), ['frauen']);
  assert.deepEqual(newsTopics([14]), ['mannschaft', 'europacup'], 'Champions League zählt zur European League');
  assert.deepEqual(newsTopics([8]), ['mannschaft', 'cup'], 'Supercup zählt zum Cup');
  assert.deepEqual(newsTopics([91]), [], 'Polysport hat keinen Bereich');
  assert.deepEqual(newsTopics(undefined), []);
});

test('Newscenter: Filter, Kurzbezeichnung und Suche', () => {
  const ids = key => filterStories(STORIES, key).map(x => x.id);
  assert.deepEqual(ids('mannschaft'), ['35151', '35146', '34848']);
  assert.deepEqual(ids('cup'), ['34848']);
  assert.deepEqual(ids('europacup'), ['34848'], 'ein Beitrag kann in zwei Wettbewerben stehen');
  assert.deepEqual(ids('frauen'), ['35159']);
  assert.deepEqual(ids('nachwuchs'), ['34808']);
  assert.deepEqual(ids('nati'), ['35146']);
  assert.equal(ids('alle').length, STORIES.length, 'unter «Alle» auch Beiträge ohne Bereich');
  assert.equal(newsTeam('qhl'), 'mannschaft');
  assert.equal(newsTeam('frauen'), 'frauen');
  assert.equal(newsTeam('unbekannt'), NEWS_DEFAULT);
  assert.equal(topicLabel(STORIES[0]), 'QHL');
  assert.equal(topicLabel(STORIES[5]), 'Cup');
  assert.equal(topicLabel(STORIES[5], 'europacup'), 'European League', 'unter einem Wettbewerbsfilter dieser zuerst');
  assert.equal(topicLabel(STORIES[1]), 'Frauen');
  assert.equal(topicLabel(STORIES[6]), '');
  assert.ok(hasTopics(STORIES));
  assert.ok(!hasTopics([{id: '1', title: 'Alt'}]));
  assert.ok(matchesQuery(searchText(STORIES[1]), 'auswartssieg basel'), 'ohne Umlaute und in beliebiger Reihenfolge');
  assert.ok(!matchesQuery(searchText(STORIES[1]), 'basel kriens'));
});

test('Newscenter: Auswahl wird gemerkt, Adressen und Verlauf', () => {
  const st = memory();
  assert.equal(readNewsFilter(st), 'mannschaft', 'ohne Auswahl die 1. Mannschaft');
  writeNewsFilter('frauen', st);
  assert.equal(readNewsFilter(st), 'frauen');
  writeNewsFilter('unsinn', st);
  assert.equal(readNewsFilter(st), 'frauen', 'ungültige Werte werden nicht gespeichert');
  assert.deepEqual(parseRoute('#/news/cup'), {area: 'jetzt', view: 'news', filter: 'cup'});
  assert.deepEqual(parseRoute('#/news/bukarest'), {area: 'jetzt', view: 'artikel', id: 'bukarest'}, 'Artikel bleiben erreichbar');
  assert.equal(href.news('qhl'), '#/news/qhl');
  assert.equal(href.news(), '#/news');
  assert.ok(switchesSibling('#/news/frauen', '#/news/cup'), 'Filterwechsel ersetzt den Verlaufseintrag');
  assert.equal(parentHash('#/news/cup'), '#/');
});

const page = (route, ui = {}, stories = STORIES) =>
  parseHTML('<html><body>' + String(renderNews({state: {data: {stories}}, route, ui})) + '</body></html>').document;

test('Newscenter: Ansicht mit Filterreihen, Aufmacher je Bereich und Suche', () => {
  globalThis.localStorage = memory();
  let doc = page({view: 'news'});
  const teams = [...doc.querySelectorAll('.news-teams .chip')];
  assert.deepEqual(
    teams.map(a => a.textContent),
    ['1. Mannschaft', 'Espoirs', 'Frauen', 'Nachwuchs', 'Nati', 'Alle']
  );
  assert.equal(doc.querySelector('.news-teams [aria-current]').textContent, '1. Mannschaft', 'Start auf der 1. Mannschaft');
  assert.deepEqual(
    [...doc.querySelectorAll('.news-comps .chip')].map(a => a.getAttribute('href')),
    ['#/news/mannschaft', '#/news/qhl', '#/news/europacup', '#/news/cup']
  );
  assert.match(doc.querySelector('.lead-story').textContent, /QHL · 20\.12\.2026[\s\S]*Kantersieg/);
  assert.equal(doc.querySelectorAll('.news-rows .rl').length, 2);
  assert.equal(doc.querySelector('.news-rows .topic').textContent, 'QHL');

  doc = page({view: 'news', filter: 'cup'});
  assert.equal(doc.querySelector('.news-comps [aria-current]').textContent, 'Cup');
  assert.match(doc.querySelector('.lead-story').textContent, /Cup · 23\.11\.2026/);

  doc = page({view: 'news', filter: 'frauen'});
  assert.ok(!doc.querySelector('.news-comps'), 'Wettbewerbe nur unter der 1. Mannschaft');
  assert.match(doc.querySelector('.lead-story').textContent, /SPL2-Damen/);

  globalThis.localStorage.setItem('v2:newsFilter', JSON.stringify('espoirs'));
  doc = page({view: 'news'});
  assert.match(doc.querySelector('.lead-story').textContent, /Espoirs/, 'ohne Filter in der Adresse die gemerkte Auswahl');

  doc = page({view: 'news', filter: 'nati'}, {}, STORIES.slice(0, 3));
  assert.match(doc.body.textContent, /In diesem Bereich gibt es seit Saisonbeginn keine News/);

  doc = page({view: 'news'}, {newsSearch: true, newsQuery: 'kriens'});
  assert.ok(!doc.querySelector('.news-teams'), 'die Suche läuft über alle Bereiche');
  assert.equal(doc.querySelector('[data-news-query]').getAttribute('value'), 'kriens');
  assert.equal(doc.querySelectorAll('.news-search [data-q]:not([hidden])').length, 2);
  assert.match(doc.querySelector('[data-news-count]').textContent, /^2 Treffer/);
  assert.equal(doc.querySelector('[data-news-search]').getAttribute('aria-pressed'), 'true');
});

test('Newscenter: ältere Datenstände ohne Bereiche zeigen die bisherige Liste', () => {
  globalThis.localStorage = memory();
  const doc = page({view: 'news'}, {}, [
    {id: '1', title: 'Alt', date: '01.06.2026', image: ''},
    {id: '2', title: 'Älter', date: '02.06.2026', image: ''}
  ]);
  assert.ok(!doc.querySelector('.news-filter'));
  assert.ok(!doc.querySelector('[data-news-search]'));
  assert.equal(doc.querySelectorAll('.news-rows .rl').length, 1);
});
