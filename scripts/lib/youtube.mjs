// YouTube-Kanal der Kadetten: öffentlicher Atom-Feed (letzte 15 Videos, ohne Schlüssel).
// Highlights («Highlights Heim 🆚️ Gast | Wettbewerb») werden dem passenden Spiel zugeordnet und bleiben gespeichert,
// auch wenn sie aus dem Feed fallen. Getestet in tests/youtube.test.mjs.
import {isOwn, normTeam} from '../../src/kadetten/js/match.js';

export const CHANNEL_ID = 'UCqmO2THmiWJAn3IZu28z6nA';
export const FEED_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;
const DAY = 86400000;
const KEEP_HIGHLIGHTS = 80;

const decode = s =>
  String(s ?? '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();
const tag = (xml, name) => decode(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`).exec(xml)?.[1]);

/** Einträge des Feeds: {id, title, published (ISO), short (Hochkant-Clip)}. Unvollständige Einträge fallen weg. */
export function parseFeed(xml) {
  return [...String(xml || '').matchAll(/<entry>([\s\S]*?)<\/entry>/g)]
    .map(([, e]) => {
      const id = tag(e, 'yt:videoId');
      const link = /<link rel="alternate" href="([^"]+)"/.exec(e)?.[1] || '';
      return {id, title: tag(e, 'title'), published: tag(e, 'published'), short: link.includes('/shorts/')};
    })
    .filter(v => /^[\w-]{11}$/.test(v.id) && v.title && !Number.isNaN(Date.parse(v.published)));
}

/** «Highlights Heim 🆚️ Gast | Wettbewerb» → {home, away}; sonst null. */
export function parseHighlightTitle(title) {
  const m = /^\s*highlights\s+(.+?)\s*(?:🆚\uFE0F?|\bvs\.?\b|–| - )\s*(.+?)\s*(?:\|.*)?$/iu.exec(String(title || ''));
  return m ? {home: m[1].trim(), away: m[2].trim()} : null;
}

// Wörter, die in vielen Vereinsnamen vorkommen und nichts unterscheiden.
const GENERIC = new Set(['handball', 'hc', 'rk', 'hb', 'hsc', 'tsv', 'csm', 'rtv', 'st.', 'sg', 'club', 'savoie', 'mont', 'blanc']);
const words = name =>
  normTeam(name)
    .split(/[\s-]+/)
    .filter(w => w.length >= 4 && !GENERIC.has(w) && !/^\d+$/.test(w));
/** Gleicher Gegner, auch wenn Quellen ihn verschieden schreiben («RK Izvidac» und «HC Izvidac»). */
export const similarTeam = (a, b) => {
  const wa = words(a);
  return wa.length > 0 && words(b).some(w => wa.includes(w));
};

/** Spiel zum Highlight-Video: Kadetten auf derselben Seite, Gegner ähnlich, gespielt bis 7 Tage vor der Veröffentlichung. */
export function gameForHighlight(video, games) {
  const teams = parseHighlightTitle(video.title);
  if (!teams) return null;
  const ownHome = isOwn(teams.home);
  if (ownHome === isOwn(teams.away)) return null;
  const opponent = ownHome ? teams.away : teams.home;
  const at = Date.parse(video.published);
  const fits = (games || []).filter(g => {
    if (!Array.isArray(g.score) || isOwn(g.home) !== ownHome) return false;
    if (!similarTeam(opponent, ownHome ? g.away : g.home)) return false;
    const day = Date.parse(g.date + 'T00:00:00Z');
    return at >= day && at - day <= 7 * DAY;
  });
  return fits.sort((a, b) => b.date.localeCompare(a.date))[0] || null;
}

/**
 * Feed holen und den Stand für die App bauen: {ok, checkedAt, videos (letzte 15), highlights: {spielId: {id, title, published}}}.
 * Bei einem Fehler bleibt der vorige Stand mit ok:false und Fehlertext erhalten.
 */
export async function refreshYoutube(snapshot, {fetchFn = fetch, now = Date.now()} = {}) {
  const previous = snapshot?.youtube || {};
  const checkedAt = new Date(now).toISOString();
  try {
    const res = await fetchFn(FEED_URL, {headers: {accept: 'application/atom+xml'}});
    if (!res.ok) throw Error(`HTTP ${res.status}`);
    const videos = parseFeed(await res.text());
    if (!videos.length) throw Error('Feed ohne Videos');
    const highlights = {...(previous.highlights || {})};
    for (const v of videos) {
      const game = gameForHighlight(v, snapshot?.games);
      if (game) highlights[game.id] = {id: v.id, title: v.title, published: v.published};
    }
    const kept = Object.entries(highlights)
      .sort((a, b) => b[1].published.localeCompare(a[1].published))
      .slice(0, KEEP_HIGHLIGHTS);
    return {ok: true, checkedAt, videos, highlights: Object.fromEntries(kept)};
  } catch (error) {
    return {...previous, ok: false, checkedAt, error: String(error?.message || error)};
  }
}
