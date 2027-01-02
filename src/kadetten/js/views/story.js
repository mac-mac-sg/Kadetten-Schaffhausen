// Gemeinsamer Rahmen für Geschichten aus Vollbild-Karten (Saisonrückblick, Spiel-Story): Balken mit Zeitsteuerung,
// Schliessen, Pause, Tippflächen. Die Zeitsteuerung selbst (5 Sekunden je Karte) liegt in main.js.
import {html} from '../text.js';
import {icon} from '../icons.js';
import {href} from '../router.js';
import {outcome, shortTeam, hasScore} from '../logic.js';
import {isOwn} from '../match.js';
import {venueInfo} from './parts.js';
import {competitionName, winStamp} from '../cup.js';

const THEMES = ['or', 'bk', 'cr'];

/** Zustand der Geschichte aus ui: aktuelle Karte, Automatik, Pause, letzter Wechsel von Hand. */
export const storyState = ui => ({
  step: ui.rbStep,
  auto: ui.rbAuto !== false,
  paused: Boolean(ui.rbPaused),
  manual: Boolean(ui.rbManual)
});

/** Ruhiger Ladebildschirm, bis die erste Karte vollständig ist: So wechselt sie nicht kurz nach dem Erscheinen ihr Aussehen. */
export const storyWait = ({close, closeLabel, text}) => html`<div class="rb rb-bk rb-wait">
    <a class="rb-close" href="${close}" aria-label="${closeLabel}">${icon('close')}</a>
    <p class="rb-hint" role="status">${text}</p></div>`;

/**
 * slides: [{id, body, photo?, theme?}]; theme legt die Farbe fest ('or', 'bk', 'cr'), sonst wechseln sie sich ab. step wird auf den gültigen Bereich begrenzt. photo: Spielerbild als verwischter Hintergrund mit Korn.
 * auto: Karten laufen von selbst weiter (aus bei «Bewegung reduzieren»): dann füllt sich der Balken und es gibt einen Pause-Knopf.
 * manual: der letzte Wechsel kam vom Nutzer; nur dann liest ein Screenreader die neue Karte vor, nicht bei jedem automatischen Wechsel.
 */
export function storyShell({slides, step = 0, close, closeLabel, note = '', auto = true, paused = false, manual = false}) {
  const n = slides.length,
    at = Math.min(Math.max(0, Number(step) || 0), n - 1),
    s = slides[at],
    last = at === n - 1,
    running = auto && !last;
  const theme = s.photo ? 'ph' : s.theme || THEMES[at % THEMES.length];
  return html`<div class="rb rb-${theme}${paused ? ' paused' : ''}" data-rb-step="${at}">
    ${s.photo ? html`<img class="rb-photo" src="${s.photo}" alt="" decoding="async"><i class="rb-grain" aria-hidden="true"></i>` : ''}
    <div class="rb-bars" aria-hidden="true">${slides.map(
      (_, i) => html`<i class="${i < at || (i === at && !running) ? 'on' : i === at ? 'now' : ''}"></i>`
    )}</div>
    ${
      running
        ? html`<button class="rb-pause" type="button" data-rb-pause aria-pressed="${String(paused)}" aria-label="${paused ? 'Weiter' : 'Pause'}">${icon(paused ? 'play' : 'pause', 20)}</button>`
        : ''
    }
    <a class="rb-close" href="${close}" aria-label="${closeLabel}">${icon('close')}</a>
    <section class="rb-slide" aria-live="${manual || !auto ? 'polite' : 'off'}" aria-label="${`Karte ${at + 1} von ${n}`}" data-rb-id="${s.id}">${s.body}</section>
    ${at > 0 ? html`<button class="rb-prev" type="button" data-rb="prev" aria-label="Vorherige Karte"></button>` : ''}
    ${at < n - 1 ? html`<button class="rb-next" type="button" data-rb="next" aria-label="Nächste Karte"></button>` : ''}
    ${note ? html`<p class="rb-note">${note}</p>` : ''}
  </div>`;
}

/** Teile der Schlagzeile: Artikel, Wort, Verbindung, Ort oder Gegner («Der» «Sieg» «in der» «BBC Arena»). */
export function storyHeadlineParts(game) {
  const result = outcome(game);
  const v = venueInfo(game?.venue);
  const opp = shortTeam(isOwn(game.home) ? game.away : game.home);
  if (result === 'U') return ['Das', 'Remis', 'gegen', opp];
  if (game.cupStage === 'final' && result === 'N') return ['Die', 'Niederlage', 'im', 'Cupfinal'];
  const what = result === 'S' && game.cupStage === 'final' ? ['Der', 'Cupsieg'] : result === 'S' ? ['Der', 'Sieg'] : ['Die', 'Niederlage'];
  if (v?.home) return [...what, 'in der', 'BBC Arena'];
  if (v?.place || v?.name) return [...what, 'in', v.place || v.name];
  return [...what, 'gegen', opp];
}

/** Schlagzeile der Spiel-Story nach Resultat und Ort: «Der Sieg in der BBC Arena», «Die Niederlage in Thun», «Das Remis gegen Pfadi». */
export function storyHeadline(game) {
  return storyHeadlineParts(game).join(' ');
}

/** Kurzer Wettbewerb (QHL, EHL) steht als Marke im Satz; lange Namen wie «Mobiliar-Cup M» stehen stattdessen in der Kopfzeile. */
const inlineLeague = game => (game?.league || '').length <= 4;
/** Wettbewerb für die Kopfzeile der ersten Karte, nur wenn er nicht als Marke im Satz steht («Mobiliar-Cup M» → «Mobiliar-Cup»). */
export const competitionKicker = game => (game?.league && !inlineLeague(game) ? competitionName(game).replace(/\s+[MF]$/, '') : '');

/** Dieselbe Schlagzeile gesetzt: leicht und fett gemischt, ein kurzer Wettbewerb als schräge Marke im Satz. */
export function storyHeadlineMixed(game) {
  const [art, word, join, where] = storyHeadlineParts(game);
  return html`<p class="rb-head">${art} <b>${word}</b> ${game.league && inlineLeague(game) ? html`<span class="rb-tag">${game.league}</span> ` : ''}${join} <b>${where}</b></p>`;
}

/** Plakat: Spielerbild, oben im Schnitt mit Streifenband (Sieg, Paraden) oder unten im Schnitt (at: 'top', bester Werfer). Reiner Schmuck. */
export const storyPoster = (src, {at = 'bottom', figure = '', caption = ''} = {}) =>
  html`<span class="rb-poster ${at}"><img src="${src}" alt="" width="600" height="400" decoding="async">${
    caption ? html`<span class="rb-cap"><b class="num">${figure}</b><span>${caption}</span></span>` : ''
  }</span>`;

/** Farbfolge nach Resultat: Der Sieg ist laut (Orange zuerst), Niederlage und Remis bleiben ruhig und kommen ohne orange Fläche aus. */
export const storyThemes = game => ({S: ['or', 'bk', 'cr'], U: ['cr', 'bk'], N: ['bk', 'cr']})[outcome(game)] || ['bk', 'cr'];

/** Siegerkarte: Strahlen, Konfetti und Stempel («Weiter im Cup!», nach dem Final «Cupsieger!»). Reiner Schmuck, für Screenreader verborgen. */
export function storyWinDecor(game, {stripe = true} = {}) {
  return html`<i class="rb-burst" aria-hidden="true"></i><i class="rb-confetti" aria-hidden="true"></i><span class="rb-stamp" aria-hidden="true">${winStamp(game)}</span>${stripe ? html`<i class="rb-stripe" aria-hidden="true"></i>` : ''}`;
}

/** Kachel «Spiel-Story» (Spielseite und Titelseite nach dem Spiel), gestaltet wie der Hinweis zum Saisonrückblick. */
export function storyTeaser(game) {
  if (!hasScore(game)) return '';
  return html`<section class="sec tight"><a class="card teaser" href="${href.spiel(game.id, 'kurz')}">
    <span class="teaser-k">Spiel-Story</span><span class="teaser-t">${storyHeadline(game)}</span>
    <span class="teaser-s">Resultat, Wendepunkt, bester Werfer</span>${icon('go')}</a></section>`;
}
