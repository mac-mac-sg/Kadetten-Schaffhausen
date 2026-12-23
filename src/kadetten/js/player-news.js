// News zum Spieler: Beiträge, in denen der Datendienst einen Kaderspieler gefunden hat (story.players, server/player-news.mjs).

/** Arten als Filter: [Schlüssel, Beschriftung]. */
export const PLAYER_NEWS_KINDS = [
  ['alle', 'Alle'],
  ['about', 'Über ihn'],
  ['quote', 'Zitate']
];

/** Treffer eines Spielers in der Reihenfolge der News (neueste zuerst): [{story, k, s}]. */
export function playerNews(stories, number) {
  const n = Number(number);
  return (stories || []).flatMap(story => {
    const hit = Array.isArray(story.players) ? story.players.find(p => p && p.n === n) : null;
    return hit ? [{story, k: hit.k, s: hit.s || ''}] : [];
  });
}

/** Treffer je Art; «alle» zählt alles. */
export function countKinds(items) {
  const counts = {alle: items.length, about: 0, quote: 0, mention: 0};
  for (const i of items) if (i.k in counts) counts[i.k]++;
  return counts;
}

export const filterKind = (items, kind) => (kind === 'about' || kind === 'quote' ? items.filter(i => i.k === kind) : items);
export const firstName = name => String(name || '').split(' ')[0];
