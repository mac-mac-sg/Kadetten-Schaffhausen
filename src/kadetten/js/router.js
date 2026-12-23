// Hash-Routen: statisches Hosting unter /v2/ braucht keine Server-Weiterleitungen.

import {isNewsFilter} from './news.js';
export const AREAS = [
  {id: 'jetzt', label: 'Start', href: '#/', icon: 'news'},
  {id: 'saison', label: 'Spiele', href: '#/saison', icon: 'saison'},
  {id: 'statistik', label: 'Tabelle', href: '#/statistik', icon: 'statistik'},
  {id: 'team', label: 'Kader', href: '#/team', icon: 'team'},
  {id: 'ich', label: 'Ich', title: 'Mein Bereich', href: '#/ich', icon: 'ich'}
];

const SAISON_TABS = ['spielplan', 'tabellen', 'statistik'];
const VEREIN_TABS = ['geschichte', 'titel'];
export const WISSEN_CHAPTERS = ['regeln', 'aufstellungen', 'positionen'];
/** Arten der Aufstellungen: Übersicht je Art (#/wissen/aufstellungen = Abwehr, …/angriff), Einträge darunter. */
export const WISSEN_GROUPS = ['abwehr', 'angriff'];
const wissenGroup = id => WISSEN_GROUPS.find(g => id === g || String(id || '').startsWith(g + '-')) || 'abwehr';
export const KASSE_STEPS = ['lieferung', 'adresse', 'uebersicht'];
export const GAME_TABS = ['vorschau', 'live', 'bericht', 'rueckblick', 'wahl', 'kurz'];

/** Zerlegt einen Hash in Bereich, Ansicht und Parameter. Unbekanntes führt zu «Jetzt». */
export function parseRoute(hash = '') {
  const parts = String(hash)
    .replace(/^#\/?/, '')
    .split('/')
    .filter(Boolean)
    .map(p => {
      try {
        return decodeURIComponent(p);
      } catch {
        return '';
      }
    });
  const [first, second] = parts;
  const safeId = v => (/^[A-Za-z0-9_-]{1,80}$/.test(v || '') ? v : null);
  switch (first) {
    case undefined:
      return {area: 'jetzt', view: 'jetzt'};
    case 'saison':
      return {
        area: ['tabellen', 'statistik'].includes(second) ? 'statistik' : 'saison',
        view: SAISON_TABS.includes(second) ? second : 'spielplan'
      };
    case 'statistik':
      return {area: 'statistik', view: second === 'spieler' ? 'statistik' : 'tabellen'};
    case 'team':
      if (second === 'vergleich') {
        const nr = v => (/^\d{1,3}$/.test(v || '') ? v : null);
        return {area: 'team', view: 'vergleich', a: nr(parts[2]), b: nr(parts[3])};
      }
      if (safeId(second) && parts[2] === 'news') return {area: 'team', view: 'spielernews', id: second};
      return safeId(second) ? {area: 'team', view: 'spieler', id: second} : {area: 'team', view: 'team'};
    case 'verein':
      return {area: 'team', view: 'verein', ...(VEREIN_TABS.includes(second) ? {tab: second} : {})};
    case 'ich':
      return second === 'einstellungen'
        ? {area: 'ich', view: 'ich'}
        : second === 'datenschutz'
          ? {area: 'ich', view: 'datenschutz'}
          : {area: 'ich', view: 'mein'};
    case 'sammlung':
      return second === 'neu'
        ? {area: null, view: 'neu'}
        : safeId(second)
          ? {area: 'ich', view: 'karte', id: second}
          : {area: 'ich', view: 'sammlung'};
    case 'start':
      return {area: null, view: 'start', step: /^[1-3]$/.test(second || '') ? Number(second) : 1};
    case 'quiz':
      return {area: null, view: 'quiz'};
    case 'shop':
      return /^\d{1,10}$/.test(second || '') ? {area: 'ich', view: 'produkt', id: second} : {area: 'ich', view: 'shop'};
    case 'warenkorb':
      return {area: 'ich', view: 'warenkorb'};
    case 'kasse':
      return {area: null, view: 'kasse', step: KASSE_STEPS.includes(second) ? second : 'lieferung'};
    case 'rueckblick':
      return {area: null, view: 'rueckblick'};
    case 'wissen':
      // Die früheren Spielzüge gibt es nicht mehr: alte Links führen zu den Positionen.
      if (second === 'spielzuege') return {area: null, view: 'wissen', chapter: 'positionen'};
      return {
        area: null,
        view: 'wissen',
        chapter: WISSEN_CHAPTERS.includes(second) ? second : 'regeln',
        ...(WISSEN_CHAPTERS.includes(second) && safeId(parts[2]) ? {id: parts[2]} : {})
      };
    case 'spiel':
      return safeId(second)
        ? {area: 'saison', view: 'spiel', id: second, ...(GAME_TABS.includes(parts[2]) ? {tab: parts[2]} : {})}
        : {area: 'jetzt', view: 'jetzt'};
    // Adressen aus Push-Mitteilungen des Datendienstes (#match/<id>/…).
    case 'match':
      return safeId(second) ? {area: 'saison', view: 'spiel', id: second} : {area: 'jetzt', view: 'jetzt'};
    case 'news':
      // #/news/<filter> wählt einen Bereich des Newscenters; jede andere Kennung ist ein Artikel.
      if (isNewsFilter(second)) return {area: 'jetzt', view: 'news', filter: second};
      return safeId(second) ? {area: 'jetzt', view: 'artikel', id: second} : {area: 'jetzt', view: 'news'};
    // Adressen der archivierten App Matchday (#season/…, #player/<Nummer>, #home), damit geteilte Links weiter passen.
    case 'season':
      return second === 'table'
        ? {area: 'statistik', view: 'tabellen'}
        : second === 'squad'
          ? {area: 'team', view: 'team'}
          : {area: 'saison', view: 'spielplan'};
    case 'player':
      // Matchday kannte auch Namen als Kennung; nur Rückennummern passen zur Kadetten-App.
      return /^\d{1,3}$/.test(second || '') ? {area: 'team', view: 'spieler', id: second} : {area: 'team', view: 'team'};
    default:
      return {area: 'jetzt', view: 'jetzt'};
  }
}

/** Ersetzt ein Wechsel von «from» nach «to» den Verlaufseintrag? Ja beim Umschalten Abwehr/Angriff in der Übersicht der
 * Aufstellungen, damit «Zurück» das Kapitel verlässt statt jede Wahl einzeln zurückzunehmen. Eine Detailseite ist ein neuer Schritt. */
export function replacesHistory(from, to) {
  const a = parseRoute(from),
    b = parseRoute(to);
  const overview = r => r.view === 'wissen' && r.chapter === 'aufstellungen' && (!r.id || WISSEN_GROUPS.includes(r.id));
  return overview(a) && overview(b);
}

export const href = {
  jetzt: () => '#/',
  saison: tab => '#/saison' + (tab && tab !== 'spielplan' ? '/' + tab : ''),
  team: () => '#/team',
  spieler: id => '#/team/' + encodeURIComponent(id),
  spielerNews: id => '#/team/' + encodeURIComponent(id) + '/news',
  vergleich: (a, b) => '#/team/vergleich' + (a ? '/' + encodeURIComponent(a) + (b ? '/' + encodeURIComponent(b) : '') : ''),
  verein: tab => '#/verein' + (tab ? '/' + tab : ''),
  ich: () => '#/ich',
  einstellungen: () => '#/ich/einstellungen',
  datenschutz: () => '#/ich/datenschutz',
  sammlung: () => '#/sammlung',
  karte: id => '#/sammlung/' + encodeURIComponent(id),
  neu: () => '#/sammlung/neu',
  quiz: () => '#/quiz',
  shop: () => '#/shop',
  produkt: id => '#/shop/' + encodeURIComponent(id),
  warenkorb: () => '#/warenkorb',
  kasse: step => '#/kasse' + (step && step !== 'lieferung' ? '/' + step : ''),
  rueckblick: () => '#/rueckblick',
  start: step => '#/start' + (step && step > 1 ? '/' + step : ''),
  wissen: (chapter, id) =>
    '#/wissen' +
    (chapter && (chapter !== 'regeln' || id) ? '/' + chapter : '') +
    (id && id !== 'abwehr' ? '/' + encodeURIComponent(id) : ''),
  spiel: (id, tab) => '#/spiel/' + encodeURIComponent(id) + (tab ? '/' + tab : ''),
  news: filter => '#/news' + (isNewsFilter(filter) ? '/' + filter : ''),
  artikel: id => '#/news/' + encodeURIComponent(id)
};

const norm = hash => (hash && hash !== '#' ? hash : '#/');
export const sameHash = (a, b) => norm(a) === norm(b);
const ROOT_VIEWS = ['jetzt', 'spielplan', 'tabellen', 'statistik', 'team', 'mein'];
/** Hauptreiter der Navigationsleiste (Start, Spiele, Tabelle, Kader, Ich). */
export const isRootHash = hash => ROOT_VIEWS.includes(parseRoute(norm(hash)).view);

/**
 * Übergeordnete Ansicht in der Menüstruktur, auf die «Zurück» immer führt (null: Start, dort verlässt «Zurück» die App).
 * origin: Adresse, von der aus ein Spiel geöffnet wurde (Start, Spielplan, Spielerprofil …); sonst der Spielplan.
 */
export function parentHash(hash, origin = null) {
  const r = parseRoute(norm(hash));
  switch (r.view) {
    case 'jetzt':
      return null;
    case 'spielplan':
    case 'tabellen':
    case 'statistik':
    case 'team':
    case 'mein':
    case 'news':
    case 'quiz':
    case 'rueckblick':
    case 'start':
      return href.jetzt();
    case 'artikel':
      return href.news();
    case 'spiel':
      return r.tab === 'wahl' || r.tab === 'kurz' ? href.spiel(r.id) : origin || href.saison();
    case 'spieler':
    case 'vergleich':
      return href.team();
    case 'spielernews':
      return href.spieler(r.id);
    case 'verein':
      return r.tab ? href.verein() : href.team();
    case 'ich':
    case 'sammlung':
    case 'neu':
    case 'shop':
      return href.ich();
    case 'datenschutz':
      return href.einstellungen();
    case 'karte':
      return href.sammlung();
    case 'produkt':
    case 'warenkorb':
      return href.shop();
    case 'kasse':
      return r.step === 'uebersicht' ? href.kasse('adresse') : r.step === 'adresse' ? href.kasse() : href.warenkorb();
    case 'wissen':
      if (!r.id || WISSEN_GROUPS.includes(r.id)) return href.ich();
      // Eine Aufstellung führt zurück zur Übersicht ihrer Art (Abwehr oder Angriff).
      return r.chapter === 'aufstellungen' ? href.wissen('aufstellungen', wissenGroup(r.id)) : href.wissen(r.chapter);
    default:
      return href.jetzt();
  }
}

/** Kette der übergeordneten Ansichten von oben (Start) bis zum direkten Elternteil, ohne die Ansicht selbst. */
export function ancestors(hash, origin = null) {
  const chain = [];
  let up = parentHash(hash, origin);
  while (up && !chain.some(h => sameHash(h, up)) && chain.length < 8) {
    chain.unshift(up);
    up = parentHash(up);
  }
  return chain;
}

/** Wechsel zwischen gleichrangigen Ansichten ersetzt den Verlaufseintrag: Hauptreiter untereinander und Reiter eines Spiels. */
export function switchesSibling(from, to) {
  const a = parseRoute(norm(from)),
    b = parseRoute(norm(to));
  if (a.view === 'jetzt') return false;
  if (isRootHash(from) && isRootHash(to)) return true;
  if (a.view === 'news' && b.view === 'news') return true;
  return (
    a.view === 'spiel' && b.view === 'spiel' && a.id === b.id && !['wahl', 'kurz'].includes(a.tab) && !['wahl', 'kurz'].includes(b.tab)
  );
}

/** Sitzungsnavigation: echte History-Einträge behalten Herkunft und Scrollposition.
 * Ein Direktlink hat keine Herkunft und fällt auf die normale Bereichsadresse zurück.
 */
export function createNavigation(session = String(Date.now()) + Math.random().toString(36).slice(2)) {
  const entries = new Map();
  let current = null,
    sequence = 0;
  const gameId = hash => {
    const r = parseRoute(hash);
    return r.view === 'spiel' ? r.id : null;
  };
  return {
    get current() {
      return current;
    },
    enter(hash, id, scroll = 0) {
      if (current) current.scroll = scroll;
      if (id && entries.has(id)) {
        current = entries.get(id);
        current.restore = true;
        return current;
      }
      const previous = current;
      const game = gameId(hash);
      current = {
        id: session + ':' + ++sequence,
        hash,
        scroll: 0,
        restore: false,
        autoNext: parseRoute(hash).view === 'spielplan',
        prev: previous?.id || null
      };
      if (game && previous) current.origin = gameId(previous.hash) === game ? previous.origin : previous;
      entries.set(current.id, current);
      return current;
    },
    backTarget() {
      return current?.origin?.hash || null;
    },
    /** Wie viele Schritte zurück liegt eine Adresse im Verlauf dieses Zweigs? null, wenn sie dort nicht vorkommt. */
    distanceTo(hash) {
      let e = current,
        k = 0;
      while (e?.prev) {
        e = entries.get(e.prev);
        k++;
        if (e && sameHash(e.hash, hash)) return k;
      }
      return null;
    },
    /** Eintrag ersetzt den bisherigen: er übernimmt dessen Vorgänger statt ihn selbst. */
    replaceCurrent() {
      if (current?.prev !== undefined) current.prev = entries.get(current.prev)?.prev ?? null;
    },
    /** Verlauf für einen Direktaufruf anlegen (Eltern, dann die Ansicht selbst): liefert die Einträge von oben nach unten. */
    seed(hashes) {
      const list = hashes.map((hash, depth) => ({
        id: session + ':' + ++sequence,
        hash,
        scroll: 0,
        restore: true,
        autoNext: false,
        depth,
        prev: null
      }));
      list.forEach((entry, i) => {
        entry.prev = list[i - 1]?.id || null;
        entries.set(entry.id, entry);
      });
      const last = list.at(-1);
      if (last && gameId(last.hash) && list.length > 1) last.origin = list.at(-2);
      return list;
    },
    backDistance() {
      if (!current?.origin) return null;
      // Count actual entries on this branch; numeric IDs may have gaps after browser back + new navigation.
      return current.depth - current.origin.depth;
    },
    setDepth(depth) {
      if (current) current.depth = depth;
    }
  };
}
