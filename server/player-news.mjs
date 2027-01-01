// News zum Spieler: sucht die Kaderspieler im Volltext eines Vereinsartikels und behält je Spieler einen Satz.
// Art: «about» (voller Name im Titel), «quote» (Zitat des Spielers), «mention» (Name im Fliesstext).
// Aufstellungen und Torschützenlisten am Ende der Spielberichte zählen nicht.
import {SQUAD} from '../src/kadetten/data/squad.js';

const NAMED = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  laquo: '«',
  raquo: '»',
  uuml: 'ü',
  ouml: 'ö',
  auml: 'ä',
  Uuml: 'Ü',
  Ouml: 'Ö',
  Auml: 'Ä',
  szlig: 'ß',
  eacute: 'é',
  egrave: 'è',
  ndash: '–',
  hellip: '…'
};
const decode = text =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, c) => {
    if (c[0] === '#') {
      const n = c[1].toLowerCase() === 'x' ? parseInt(c.slice(2), 16) : parseInt(c.slice(1), 10);
      return Number.isInteger(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return NAMED[c] ?? m;
  });
const strip = html =>
  decode(String(html || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
// «ð» hat keine Zerlegung in d und Akzent; die Artikel schreiben «Rikhardsson», der Kader «Ríkharðsson».
const fold = text =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ð/g, 'd')
    .replace(/Ð/g, 'D');
// Zeile einer Aufstellung oder Torschützenliste: «Name (5/3)», «Tore:», «Kadetten Schaffhausen: …».
const LINEUP = /\(\d+\s*\/\s*\d+\)|\bTore:|Torschützen|^Kadetten Schaffhausen:|^Kadetten:/;
const VERBS =
  'sagt|sagte|erklart|erklarte|betont|betonte|strahlt|strahlte|meint|meinte|resumiert|resumierte|blickt|blickte|warnt|warnte|freut|freute|lobt|lobte|erganzt|erganzte|bilanziert|bilanzierte|findet|fand|weiss|so';
const esc = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Spricht der Spieler im Satz selbst? «…», sagte Leon Bergmann · Josip Peric ergänzte: «…» · Seravalli: «…» */
function speaks(sentence, full, last) {
  if (!sentence.includes('«')) return false;
  const f = fold(sentence),
    name = `(?:${esc(full)}|${esc(last)})`,
    word = "[\\p{L}.'-]+";
  return (
    new RegExp(`\\b(?:${VERBS})\\b(?:\\s+${word}){0,4}?\\s+${name}\\b`, 'u').test(f) ||
    new RegExp(`${name}(?:\\s+${word}){0,4}?\\s+(?:${VERBS})\\b[^«]{0,40}:\\s*«`, 'u').test(f) ||
    new RegExp(`${name}\\s*:\\s*«`, 'u').test(f)
  );
}
export const SENTENCE_MAX = 200;

/** Absätze und Zwischentitel als reiner Text. */
export function paragraphs(html) {
  return (String(html || '').match(/<(p|h[2-6]|li)\b[^>]*>[\s\S]*?<\/\1>/gi) || []).map(strip).filter(Boolean);
}
const sentences = paragraph => paragraph.split(/(?<=[.!?»])\s+(?=[«A-ZÄÖÜ])/);
/** Kürzt auf SENTENCE_MAX Zeichen; steht der Name weiter hinten, bleibt der Ausschnitt um ihn herum. */
export function short(text, name = '') {
  if (text.length <= SENTENCE_MAX) return text;
  const at = name ? fold(text).indexOf(fold(name)) : -1;
  let start = at > SENTENCE_MAX - 60 ? at - 60 : 0;
  if (start) start = text.indexOf(' ', start) + 1;
  let cut = text.slice(start, start + SENTENCE_MAX - 4);
  if (start + SENTENCE_MAX - 4 < text.length) cut = cut.replace(/\s+\S*$/, '') + ' …';
  return (start ? '… ' : '') + cut;
}

/** Spieler eines Artikels: [{n, k, s}] (Rückennummer, Art, Satz). squad ist austauschbar (Tests). */
export function playerMentions({title, content}, squad = SQUAD) {
  const head = fold(strip(title));
  const prose = paragraphs(content).filter(p => !LINEUP.test(p));
  const whole = fold(prose.join(' '));
  const out = [];
  for (const player of squad) {
    const full = fold(player.name);
    const last = full.split(' ').slice(-1)[0];
    if (!head.includes(full) && !whole.includes(full)) continue;
    // Nachname allein nur, wenn der volle Name im Artikel steht (gleiche Nachnamen bei Gegnern, z. B. Müller).
    const has = s => {
      const f = fold(s);
      return f.includes(full) || new RegExp('\\b' + esc(last) + '\\b').test(f);
    };
    let quote = null,
      mention = null;
    for (const s of prose.flatMap(sentences)) {
      if (!has(s)) continue;
      if (!quote && speaks(s, full, last)) quote = s;
      if (!mention) mention = s;
      if (quote) break;
    }
    const lastName = player.name.split(' ').slice(-1)[0];
    if (head.includes(full)) out.push({n: player.number, k: 'about', s: short(quote || mention || '', lastName)});
    else if (quote) out.push({n: player.number, k: 'quote', s: short(quote, lastName)});
    else if (mention) out.push({n: player.number, k: 'mention', s: short(mention, lastName)});
  }
  return out;
}
