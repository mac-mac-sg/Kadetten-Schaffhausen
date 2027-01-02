// Spieltagskachel: helle Platte im Schnitt von 8° über dem orangen Titelband. Auf der Startseite zeigt sie den nächsten Match,
// auf der Spielseite Anspielzeit, Spielstand oder Endresultat; die Wege liegen als Glasleiste auf dem unteren Rand.
import {html} from '../text.js';
import {icon} from '../icons.js';
import {competitionName} from '../cup.js';
import {href} from '../router.js';
import {countdown, dayLabel, kickoff, outcome, hasScore, shortTeam, ticketUrl} from '../logic.js';
import {liveNotice, liveScoreTime, staleLabel} from '../live.js';
import {crest, venueShort} from './parts.js';

export const RESULT_WORD = {S: 'Sieg', U: 'Unentschieden', N: 'Niederlage'};
const halfText = half => (Array.isArray(half) && half.every(Number.isInteger) ? `Halbzeit ${half[0]}:${half[1]}` : '');
const join = list => list.filter(Boolean).join(' · ');
const names = (home, away) => `${shortTeam(home)} – ${shortTeam(away)}`;
const bar = items => html`<div class="hs-a glassbar${items.length === 1 ? ' one' : ''}">${items}</div>`;

/** Spieltag neben dem Countdown («morgen»): der Wochentag statt noch einmal «Morgen», sonst das Datum. */
export function gameDay(game, now) {
  const label = dayLabel(game, now),
    at = kickoff(game);
  return (!label || /^(heute|morgen)$/i.test(label)) && at
    ? new Intl.DateTimeFormat('de-CH', {weekday: 'long', timeZone: 'Europe/Zurich'}).format(at)
    : label || '';
}

/**
 * Spieltagskachel: Zeit oder Spielstand gross, beide Wappen ragen über die Kante, die zwei Wege liegen als Glasleiste darauf.
 * title: Überschrift der Platte, lines: Angaben darunter, value: grosse Zahl, link: Ziel der ganzen Platte.
 */
export function plate({
  title,
  lines,
  value,
  teams,
  link = '',
  label = '',
  actions,
  tickets = null,
  live = false,
  size = '',
  id = 'j-next'
}) {
  const chips = html`<span class="plate-crests" aria-hidden="true">${teams.map(t => html`<span class="crest-chip">${t ? crest(t) : html`<span class="crest">?</span>`}</span>`)}</span>`;
  return html`<section class="sec hs plate-sec" aria-labelledby="${id}">
    <div class="plate">${chips}
      ${link ? html`<a class="plate-link" href="${link}" aria-label="${label}"></a>` : ''}
      <h2 class="plate-k" id="${id}">${title}</h2>
      ${lines.filter(Boolean).map(x => html`<p class="plate-m">${x}</p>`)}
      <p class="plate-n num${size ? ' ' + size : ''}">${value}</p>
      ${tickets || ''}</div>
    ${actions}</section>`;
}

/** Kopf der Spielseite: Titelband mit Zurück und Teilen, darüber schwebt die Kachel. */
const head = (title, back, action, body) =>
  html`<header class="band band-slim band-game"><div class="band-bar">${back}${action}</div><h1 class="sr">${title}</h1></header>${body}`;

/** tip: Knopf zum Tipp, solange getippt werden kann. */
export function previewHead(game, now, {back, status = null, tip = ''}) {
  const url = ticketUrl(game, now),
    count = countdown(kickoff(game), now),
    title = names(game.home, game.away);
  const ways = [
    tip,
    url
      ? html`<a class="btn" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${`Tickets für ${title} kaufen (externe Seite)`}">${icon('ticket', 18)}Tickets</a>`
      : ''
  ].filter(Boolean);
  return head(
    title,
    back,
    '',
    plate({
      id: 'g-head',
      title: count ? count[0].toUpperCase() + count.slice(1) : 'Vorschau',
      lines: [
        title,
        join([gameDay(game, now), competitionName(game), venueShort(game.venue)]),
        status ? html`<span class="hs-status" role="status">${status}</span>` : ''
      ],
      value: html`<span role="img" aria-label="${game.time ? `Anpfiff ${game.time} Uhr` : 'Anspielzeit noch offen'}">${game.time || '–'}</span>`,
      teams: [game.home, game.away],
      actions: ways.length ? bar(ways) : ''
    })
  );
}

/** tabs: [[id, Beschriftung]], die zwei Reiter liegen als Glasleiste auf der Kachel. */
export function liveHead(match, game, state, {back, action = '', tabs, tab}) {
  const home = game?.home || match.home,
    away = game?.away || match.away;
  const stale = staleLabel(state, game || match),
    status = liveNotice(state, match),
    scored = hasScore(match),
    time = scored && !status && !stale ? liveScoreTime(state, match) : null;
  return head(
    names(home, away),
    back,
    action,
    plate({
      id: 'g-head',
      live: true,
      size: 'xl',
      title: stale
        ? html`<span class="pill q">${stale}</span>`
        : html`<span class="sr">Match live: </span><i class="dot"></i>${join([match.phase, match.clock]) || 'Live'}`,
      lines: [
        names(home, away),
        join([
          (game?.cupStage ? competitionName(game) : match.league || game?.league || '').replace(/ [MF]$/, ''),
          halfText(match.half),
          time ? `Stand von ${time} Uhr` : ''
        ]),
        status || !scored ? html`<span class="hs-status" role="status">${status || 'Wartet auf Live-Daten'}</span>` : ''
      ],
      value: html`<span role="img" aria-label="${scored ? `Spielstand ${match.score[0]} zu ${match.score[1]}` : 'Spielstand noch offen'}">${scored ? `${match.score[0]}:${match.score[1]}` : '–:–'}</span>`,
      teams: [home, away],
      actions: html`<nav class="hs-a glassbar tabs" aria-label="Spielseite">${tabs.map(
        ([id, label]) =>
          html`<a class="btn${id === tab ? ' pri' : ''}" href="${href.spiel(game.id, id)}"${id === tab ? html` aria-current="page"` : ''}>${label}</a>`
      )}</nav>`
    })
  );
}

export function resultHead(game, now, {back}) {
  const result = outcome(game);
  return head(
    names(game.home, game.away),
    back,
    '',
    plate({
      id: 'g-head',
      size: 'xl',
      title: result ? RESULT_WORD[result] : 'Endresultat',
      lines: [
        names(game.home, game.away),
        join([dayLabel(game, now), competitionName(game).replace(/ [MF]$/, ''), venueShort(game.venue)]),
        halfText(game.half)
      ],
      value: html`<span role="img" aria-label="${`Endresultat ${game.score[0]} zu ${game.score[1]}`}">${game.score[0]}:${game.score[1]}</span>`,
      teams: [game.home, game.away],
      actions: bar([
        html`<a class="btn pri" href="${href.spiel(game.id, 'kurz')}">Spiel-Story</a>`,
        html`<button class="btn" type="button" data-share-image="${game.id}">${icon('share', 18)}Teilen</button>`
      ])
    })
  );
}
