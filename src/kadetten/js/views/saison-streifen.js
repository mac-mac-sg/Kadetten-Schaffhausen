// Saisonstreifen der Startseite («Unsere Saison»): ein schräger Streifen je Pflichtspiel. Siege stehen über der Linie,
// Niederlagen darunter, die Höhe zeigt die Tordifferenz. Die Bedienung liegt in controllers/saison-streifen.js.
import {html} from '../text.js';
import {href} from '../router.js';
import {competitionName, isCup} from '../cup.js';
import {ownGames, competitionOf, hasScore, kickoff, outcome, dayLabel, standings, shortTeam, GAME_DURATION, OWN_TEAM} from '../logic.js';
import {liveTable, sameTeam} from '../match.js';

const W = 326,
  H = 74,
  BASE = 52,
  EDGE = 8, // Rand links und rechts, damit die schrägen Streifen nicht abgeschnitten werden
  MAX_DIFF = 16;
const WORD = {S: 'Sieg', U: 'Unentschieden', N: 'Niederlage'};
const near = n => Number(n.toFixed(1));

/** Liga, Mobiliar-Cup und Europacup; Testspiele und Vorbereitungsturniere (Falkencup) zählen nicht. */
const counts = g => isCup(g) || ['QHL', 'EHL'].includes(competitionOf(g));

/** Pflichtspiele der laufenden Saison (ab 1. Juli) in zeitlicher Reihenfolge. */
export function seasonGames(games, now) {
  const today = new Date(now),
    start = `${today.getUTCMonth() >= 6 ? today.getUTCFullYear() : today.getUTCFullYear() - 1}-07-01`;
  return ownGames(games).filter(g => g.date >= start && counts(g));
}

/** Zustand eines Streifens: 'S', 'U', 'N', 'live' oder 'offen'. */
const kindOf = (game, liveId) => (liveId !== null && String(game.id) === liveId ? 'live' : outcome(game) || 'offen');

export function seasonModel({games, now, liveId = null}) {
  const live = liveId === null || liveId === undefined ? null : String(liveId);
  const list = seasonGames(games, now).map(game => ({game, kind: kindOf(game, live)}));
  const count = kind => list.filter(x => x.kind === kind).length;
  const current = list.findIndex(x => x.kind === 'live');
  const played = list.findLastIndex(x => WORD[x.kind]);
  return {
    list,
    wins: count('S'),
    draws: count('U'),
    losses: count('N'),
    left: list.filter(x => x.kind === 'offen' && kickoff(x.game) + GAME_DURATION > now).length,
    current: current >= 0 ? current : Math.max(0, played)
  };
}

/** Index des Streifens an der waagrechten Stelle (0 bis 1) der Zeichnung. */
export const stripeAt = (part, count) => Math.min(count - 1, Math.max(0, Math.floor(((part * (W + 2 * EDGE) - EDGE) / W) * count)));

/** Mitte des Streifens, für die Marke. */
export const markerX = (index, count) => near((W / count) * (index + 0.5));

function bar({game, kind}, i, count) {
  const step = W / count,
    x = near(i * step + step * 0.19),
    diff = hasScore(game) ? Math.min(MAX_DIFF, Math.abs(game.score[0] - game.score[1])) : 0;
  const [cls, y, h] = {
    S: ['wi', BASE - 9 - diff * 2.3, 9 + diff * 2.3],
    N: ['lo', BASE + 2, 7 + diff * 0.8],
    U: ['dr', BASE - 3.5, 7],
    live: ['lv', BASE - 24, 24]
  }[kind] || ['fu', BASE - 8, 8];
  return html`<rect class="${cls}" x="${x}" y="${near(y)}" width="${near(step * 0.62)}" height="${near(h)}"/>`;
}

/** Gespielte Spiele als Zeichnung ohne Bedienung (Rückblick): Klasse «me» für Spiele, bei denen man in der Halle war. */
export function stripeArt(list, visited = []) {
  if (!list.length) return '';
  const step = W / list.length,
    skew = Math.tan((8 * Math.PI) / 180);
  const rows = list.map(({game}, i) => {
    const diff = hasScore(game) ? game.score[0] - game.score[1] : 0,
      own = sameTeam(game.home, OWN_TEAM) ? diff : -diff,
      size = Math.min(MAX_DIFF, Math.abs(own));
    const [y, h] = own > 0 ? [BASE - 9 - size * 2.3, 9 + size * 2.3] : own < 0 ? [BASE + 2, 7 + size * 0.8] : [BASE - 3.5, 7];
    return {x: near(i * step + step * 0.19), y: near(y), h: near(h), me: visited.includes(String(game.id))};
  });
  const top = Math.min(...rows.map(r => r.y)),
    bottom = Math.max(...rows.map(r => r.y + r.h));
  const left = near((BASE - bottom) * skew),
    right = near(W + (BASE - top) * skew);
  return html`<svg class="ss-art" viewBox="${left} ${near(top)} ${near(right - left)} ${near(bottom - top)}" aria-hidden="true" focusable="false"><g transform="translate(0 ${BASE}) skewX(-8) translate(0 -${BASE})">${rows.map(
    r => html`<rect class="${r.me || !visited.length ? 'me' : 'ot'}" x="${r.x}" y="${r.y}" width="${near(step * 0.62)}" height="${r.h}"/>`
  )}</g></svg>`;
}

const opponent = game => shortTeam(sameTeam(game.home, OWN_TEAM) ? game.away : game.home);
const place = game => (game.cupStage ? '' : sameTeam(game.home, OWN_TEAM) ? 'Heim' : 'auswärts');

/** Angaben zu einem Streifen als Text (Screenreader). */
export function stripeText({game, kind}, now) {
  const result = kind === 'live' ? 'läuft gerade' : hasScore(game) ? `${WORD[kind]} ${game.score[0]}:${game.score[1]}` : `${game.time} Uhr`;
  return [dayLabel(game, now), `gegen ${opponent(game)}`, competitionName(game).replace(/ [MF]$/, ''), place(game), result]
    .filter(Boolean)
    .join(', ');
}

const word = (n, one, many) => html`<span><b class="num">${n}</b> ${n === 1 ? one : many}</span>`;
/** Zeile unter den Streifen: die Bilanz oder das gewählte Spiel. recap: Rückblick, der schon angesehen ist (kurzer Link). */
export function seasonFoot(model, index, now, recap = null) {
  const picked = Number.isInteger(index) ? model.list[index] : null;
  if (!picked)
    return html`${word(model.wins, 'Sieg', 'Siege')}${word(model.draws, 'Remis', 'Remis')}${word(model.losses, 'Niederlage', 'Niederlagen')}${
      recap ? html`<a class="hs-lk ss-left" href="${href.rueckblick()}">Rückblick ›</a>` : ''
    }`;
  const {game, kind} = picked;
  const value = kind === 'live' ? 'Live' : hasScore(game) ? `${game.score[0]}:${game.score[1]}` : game.time;
  return html`<a class="ss-pick" href="${href.spiel(game.id)}"><b class="num">${value}</b><span class="grow"><span class="ss-opp">${shortTeam(game.home)} – ${shortTeam(game.away)}</span><span class="ss-sub">${[
    dayLabel(game, now),
    competitionName(game).replace(/ [MF]$/, ''),
    WORD[kind] || (kind === 'live' ? '' : place(game))
  ]
    .filter(Boolean)
    .join(' · ')}</span></span><span class="ss-go" aria-hidden="true">›</span><span class="sr">Zum Spiel</span></a>`;
}

/** Eigener Rang in der QHL mit Abstand zum nächsten Team davor (als Erster: dahinter); während eines QHL-Spiels als Live-Tabelle. */
export function ownRank(tables, match) {
  const live = match ? liveTable(tables?.QHL, match) : null,
    table = live || standings(tables?.QHL);
  const at = table.findIndex(r => sameTeam(r.team, OWN_TEAM));
  if (at < 0) return null;
  const own = table[at],
    other = own.rank === 1 ? table[at + 1] : table[0];
  const gap = other && Number.isFinite(other.points) && Number.isFinite(own.points) ? Math.abs(other.points - own.points) : null;
  return {own, gap, team: other ? shortTeam(other.team) : '', live: Boolean(live)};
}

export function seasonStrip({games, now, liveId = null, pick = null, recap = null}) {
  const model = seasonModel({games, now, liveId});
  const count = model.list.length;
  const chosen = model.list.findIndex(x => String(x.game.id) === String(pick));
  const at = chosen >= 0 ? chosen : model.current;
  return html`<section class="sec hs" aria-labelledby="j-saison"><div class="card hs-c">
    <div class="hs-h"><h2 class="tl-k" id="j-saison">Unsere Saison</h2>${count && model.left ? html`<span class="tl-s">noch ${model.left} ${model.left === 1 ? 'Spiel' : 'Spiele'}</span>` : ''}</div>
    ${
      count
        ? html`<div class="ss" role="slider" tabindex="0" data-season aria-label="Saison, Match für Match" aria-valuemin="1" aria-valuemax="${count}" aria-valuenow="${at + 1}" aria-valuetext="${stripeText(model.list[at], now)}">
      <svg viewBox="${-EDGE} 0 ${W + 2 * EDGE} ${H}" aria-hidden="true" focusable="false"><g transform="translate(0 ${BASE}) skewX(-8) translate(0 -${BASE})">${model.list.map((x, i) => bar(x, i, count))}</g><path class="ax" d="M${-EDGE} ${BASE + 1}H${W + EDGE}"/><path class="ss-mk" data-season-mark transform="translate(${markerX(at, count)} 0)" d="M-5 ${H - 1}h10l-5 -7z"/></svg></div>
    <div class="ss-f" data-season-foot>${seasonFoot(model, chosen >= 0 ? chosen : null, now, recap)}</div>`
        : html`<p class="fine pad-top">Der Spielplan der neuen Saison folgt.</p>`
    }</div></section>`;
}
