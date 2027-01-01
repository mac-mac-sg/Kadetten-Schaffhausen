// Newscenter: Filter nach Team und Wettbewerb, Suche im Gerät und die zuletzt gewählte Auswahl.
// Die Themen (story.topics) setzt der Datendienst aus den Kategorien der Vereinshomepage (server/update.mjs).
import {readJson, writeJson} from './storage.js';

/** Obere Filterreihe: [Schlüssel, Beschriftung]. «alle» zeigt jeden Beitrag, auch solche ohne Team (z. B. Polysport). */
export const NEWS_TEAMS = [
  ['mannschaft', '1. Mannschaft'],
  ['espoirs', 'Espoirs'],
  ['frauen', 'Frauen'],
  ['nachwuchs', 'Nachwuchs'],
  ['nati', 'Nati'],
  ['alle', 'Alle']
];
/** Zweite Reihe unter «1. Mannschaft»: Wettbewerbe. */
export const NEWS_COMPS = [
  ['qhl', 'QHL'],
  ['europacup', 'European League'],
  ['cup', 'Cup']
];
export const NEWS_FILTERS = [...NEWS_TEAMS, ...NEWS_COMPS].map(([key]) => key);
export const NEWS_DEFAULT = 'mannschaft';
const LABEL = Object.fromEntries([...NEWS_TEAMS, ...NEWS_COMPS]);
const KEY = 'v2:newsFilter';

export const isNewsFilter = key => NEWS_FILTERS.includes(key);
/** Obere Reihe, zu der ein Filter gehört (Wettbewerbe gehören zur 1. Mannschaft). */
export const newsTeam = key => (NEWS_COMPS.some(([k]) => k === key) ? 'mannschaft' : isNewsFilter(key) ? key : NEWS_DEFAULT);

/** Zeigt der Datenstand Themen? Ältere Stände ohne Themen bleiben bei der einfachen Liste. */
export const hasTopics = stories => (stories || []).some(s => Array.isArray(s.topics) && s.topics.length);

export function filterStories(stories, key) {
  const list = stories || [];
  return key === 'alle' || !isNewsFilter(key) ? list : list.filter(s => Array.isArray(s.topics) && s.topics.includes(key));
}

/** Kurzbezeichnung über dem Titel: der genaueste Wettbewerb, sonst das Team; unter einem Wettbewerbsfilter dieser zuerst. */
export function topicLabel(story, key = 'alle') {
  const topics = Array.isArray(story?.topics) ? story.topics : [];
  if (NEWS_COMPS.some(([k]) => k === key) && topics.includes(key)) return LABEL[key];
  // Reihenfolge der Homepage-Kategorien: der zuerst genannte Wettbewerb.
  const comp = topics.find(k => NEWS_COMPS.some(([c]) => c === k));
  if (comp) return LABEL[comp];
  const team = NEWS_TEAMS.find(([k]) => k !== 'alle' && topics.includes(k));
  return team ? team[1] : '';
}

const fold = text =>
  String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ð/g, 'd')
    .replace(/&[a-z#0-9]+;/g, ' ');
/** Suchtext eines Beitrags (Titel und Anriss), klein und ohne Akzente. */
export const searchText = story => fold(story?.title + ' ' + story?.text);
/** Treffer: Jedes Wort der Anfrage kommt in Titel oder Anriss vor. */
export function matchesQuery(text, query) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return words.every(w => text.includes(w));
}

export const readNewsFilter = (s = undefined) => {
  const key = readJson(KEY, NEWS_DEFAULT, s);
  return isNewsFilter(key) ? key : NEWS_DEFAULT;
};
export const writeNewsFilter = (key, s = undefined) => isNewsFilter(key) && writeJson(KEY, key, s);
