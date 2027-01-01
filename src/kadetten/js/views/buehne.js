// Titelbereich der Spielseite («Bühne»): Orange bis an den Rand, eine grosse Zahl, beide Wappen auf der Schnittkante.
// Vor dem Spiel steht dort die Anspielzeit, während und nach dem Spiel an derselben Stelle das Resultat.
import {html} from '../text.js';
import {icon} from '../icons.js';
import {competitionName} from '../cup.js';
import {countdown, dayLabel, kickoff, outcome, hasScore, shortTeam, ticketUrl} from '../logic.js';
import {liveNotice, liveScoreTime, staleLabel} from '../live.js';
import {crest, venueShort} from './parts.js';

export const RESULT_WORD = {S: 'Sieg', U: 'Unentschieden', N: 'Niederlage'};
const halfText = half => (Array.isArray(half) && half.every(Number.isInteger) ? `Halbzeit ${half[0]}:${half[1]}` : '');
const join = list => list.filter(Boolean).join(' · ');

/** Spieltag neben dem Countdown («morgen»): der Wochentag statt noch einmal «Morgen», sonst das Datum. */
export function gameDay(game, now) {
  const label = dayLabel(game, now),
    at = kickoff(game);
  return (!label || /^(heute|morgen)$/i.test(label)) && at
    ? new Intl.DateTimeFormat('de-CH', {weekday: 'long', timeZone: 'Europe/Zurich'}).format(at)
    : label || '';
}

/** tag: Zustand oben in der Mitte oder rechts, value: grosse Zahl, lines: [hervorgehoben, normal], result: Zahl über die ganze Breite. */
function stage({back, action = '', tag = '', value, label, lines, home, away, result = false, live = false}) {
  return html`<header class="band band-slim band-match band-stage${result ? ' stage-result' : ''}${live ? ' match-live' : ''}">
    <div class="band-bar">${back}${tag}${action}</div>
    <h1 class="sr">${shortTeam(home)} – ${shortTeam(away)}</h1>
    <p class="stage-n num"${label ? html` role="img" aria-label="${label}"` : ''}>${value}</p>
    <div class="stage-m">${lines.filter(Boolean)}</div>
    <span class="stage-crests" aria-hidden="true"><span class="crest-chip">${crest(home)}</span><span class="crest-chip">${crest(away)}</span></span>
    </header>`;
}

export function previewStage(game, now, {back, status = null}) {
  const url = ticketUrl(game, now);
  const count = countdown(kickoff(game), now);
  return stage({
    back,
    home: game.home,
    away: game.away,
    value: game.time || '–',
    label: game.time ? `Anpfiff ${game.time} Uhr` : 'Anspielzeit noch offen',
    tag: html`<span class="stage-tags">${count ? html`<span class="stage-c">${count}</span>` : ''}${
      url
        ? html`<a class="pill tk" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${`Tickets für ${shortTeam(game.home)} – ${shortTeam(game.away)} kaufen (externe Seite)`}">${icon('ticket', 16)}Tickets</a>`
        : ''
    }</span>`,
    lines: [
      status ? html`<p class="stage-b" role="status">${status}</p>` : '',
      html`<p>${join([gameDay(game, now), competitionName(game), venueShort(game.venue)])}</p>`
    ]
  });
}

export function liveStage(match, game, state, {back, action = ''}) {
  const stale = staleLabel(state, game || match),
    status = liveNotice(state, match),
    scored = hasScore(match),
    time = scored && !status ? liveScoreTime(state, match) : null,
    half = halfText(match.half);
  return stage({
    back,
    action,
    live: true,
    result: true,
    home: game?.home || match.home,
    away: game?.away || match.away,
    value: scored ? `${match.score[0]}:${match.score[1]}` : '–:–',
    label: scored ? `Spielstand ${match.score[0]} zu ${match.score[1]}` : 'Spielstand noch offen',
    tag: html`<span class="pill${stale ? ' stale' : ''}">${stale ? '' : html`<i class="dot"></i>`}${stale || join([match.phase, match.clock]) || 'Live'}</span>`,
    lines: [
      half ? html`<p class="stage-b num">${half}</p>` : '',
      html`<p>${join([game?.cupStage ? competitionName(game) : match.league || game?.league, venueShort(game?.venue)])}</p>`,
      status || !scored
        ? html`<p role="status">${status || 'Wartet auf Live-Daten'}</p>`
        : time
          ? html`<p class="sr">Stand von ${time} Uhr</p>`
          : ''
    ]
  });
}

export function resultStage(game, now, {back, action = ''}) {
  const result = outcome(game),
    half = halfText(game.half);
  return stage({
    back,
    action,
    result: true,
    home: game.home,
    away: game.away,
    value: `${game.score[0]}:${game.score[1]}`,
    label: `Endresultat ${game.score[0]} zu ${game.score[1]}`,
    tag: html`<span class="pill">${result ? RESULT_WORD[result] : 'Endresultat'}</span>`,
    lines: [
      html`<p class="stage-b num">${half || 'Endresultat'}</p>`,
      html`<p>${join([dayLabel(game, now), competitionName(game), venueShort(game.venue)])}</p>`
    ]
  });
}
