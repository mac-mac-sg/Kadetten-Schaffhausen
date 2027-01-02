// «Jetzt» (Startseite): vier feste Plätze, deren Inhalt sich nach dem Spieltag richtet. Dazu die Spielkarten der Spielseite und die News.
import {final4FollowUp, competitionName, winStamp} from '../cup.js';
import {seasonStrip} from './saison-streifen.js';
import {html} from '../text.js';
import {icon} from '../icons.js';
import {href} from '../router.js';
import {NEWS_TEAMS, NEWS_COMPS, newsTeam, hasTopics, filterStories, topicLabel, searchText, matchesQuery, readNewsFilter} from '../news.js';
import {
  jetztState,
  countdown,
  dayLabel,
  kickoff,
  OWN_TEAM,
  outcome,
  lastResult,
  nextGame,
  hasScore,
  shortTeam,
  ticketUrl
} from '../logic.js';
import {findGame, withFinished, isOwn} from '../match.js';
import {liveNotice, liveScoreTime, staleLabel, waitingForLive} from '../live.js';
import {tipPoints} from '../moments.js';
import {tips, myGames, recapMarks} from '../personal.js';
import {recapEvent} from '../rueckblick.js';
import {recapPlace, recapIntro} from './rueckblick-start.js';
import {
  homeBand,
  topBar,
  venueShort,
  sectionHead,
  heroCard,
  crest,
  kickoffTime,
  scoreLine,
  notice,
  loading,
  listRow,
  storyRow,
  storyImage,
  tipCard
} from './parts.js';

const venueName = game => venueShort(game?.venue);
const metaLine = (game, now) => [dayLabel(game, now) || 'Heute', competitionName(game), venueName(game)].filter(Boolean).join(' · ');
export const shareText = game =>
  hasScore(game)
    ? `${shortTeam(game.home)} – ${shortTeam(game.away)} ${game.score[0]}:${game.score[1]}${
        Array.isArray(game.half) && game.half.every(Number.isInteger) ? ` (${game.half[0]}:${game.half[1]})` : ''
      } · ${competitionName(game)}`
    : '';
function liveFoot(game, state) {
  const time = hasScore(game) ? liveScoreTime(state, game) : null;
  const status = liveNotice(state, game);
  return html`<p class="fresh">${
    Array.isArray(game.half) && game.half.every(Number.isInteger)
      ? html`<span class="num">Halbzeit ${game.half[0]}:${game.half[1]}</span>`
      : ''
  }${time && !status ? html`<span>Stand von ${time} Uhr</span>` : ''}${status || !hasScore(game) ? html`<span role="status">${status || 'Wartet auf Live-Daten'}</span>` : ''}</p>`;
}

export function liveHero(match, game, state, link = true) {
  const stale = staleLabel(state, game || match);
  return heroCard({
    meta: [game?.cupStage ? competitionName(game) : match.league || game?.league, venueName(game)].filter(Boolean).join(' · '),
    pill: stale || [match.phase, match.clock].filter(Boolean).join(' · ') || 'Live',
    live: true,
    stale: Boolean(stale),
    home: game?.home || match.home,
    away: game?.away || match.away,
    middle: scoreLine(
      match.score,
      Array.isArray(match.score) ? `Spielstand ${match.score[0]} zu ${match.score[1]}` : 'Spielstand noch offen'
    ),
    foot: liveFoot(match, state),
    link: link && game ? href.spiel(game.id) : '',
    label: 'Zum Spiel'
  });
}

export function resultHero(game, now, {link = true, actions = '', celebrate = false} = {}) {
  const result = outcome(game);
  return heroCard({
    celebrate,
    meta: metaLine(game, now),
    pill: result ? RESULT_WORD[result] : 'Endresultat',
    home: game.home,
    away: game.away,
    middle: scoreLine(game.score, `Endresultat ${game.score[0]} zu ${game.score[1]}`),
    foot: html`<p class="fresh"><span>Endresultat bestätigt</span>${
      Array.isArray(game.half) && game.half.every(Number.isInteger)
        ? html`<span class="num">Halbzeit ${game.half[0]}:${game.half[1]}</span>`
        : ''
    }</p>`,
    link: link && game.id ? href.spiel(game.id, 'bericht') : '',
    label: 'Zum Spielbericht',
    actions
  });
}

export function previewHero(game, now, {link = true, actions = '', status = null} = {}) {
  const tickets = ticketUrl(game, now);
  return heroCard({
    ticket: tickets ? {url: tickets, label: `Tickets für ${shortTeam(game.home)} – ${shortTeam(game.away)} kaufen (externe Seite)`} : null,
    // Mit Ticket-Marke ohne Halle: Heimspiele sind in der BBC Arena, und die Kopfzeile bleibt einzeilig.
    meta: tickets ? [dayLabel(game, now) || 'Heute', competitionName(game)].filter(Boolean).join(' · ') : metaLine(game, now),
    pill: countdown(kickoff(game), now),
    home: game.home,
    away: game.away,
    middle: kickoffTime(game.time),
    foot: status ? html`<p class="fresh" role="status">${status}</p>` : '',
    link: link ? href.spiel(game.id) : '',
    label: 'Zur Spielvorschau',
    actions
  });
}

/** Tippspiel für ein Kadetten-Spiel: vor Anpfiff veränderbar, danach mit Punkten. */
export function tipFor(game, now) {
  if (!game || (!isOwn(game.home) && !isOwn(game.away)) || kickoff(game) === null) return '';
  const tip = tips()[game.id] || null,
    locked = kickoff(game) <= now;
  if (locked && !tip) return '';
  return tipCard({game, tip, locked, points: hasScore(game) && tip ? tipPoints(tip, game.score) : null});
}

/**
 * Grundlage der Startseite, in jedem Zustand gleich aufgebaut: `next` ist das laufende oder nächste Spiel, `last` das letzte
 * mit Resultat. Nach dem Schlusspfiff rückt ein Spiel von `next` zu `last`, auch wenn nur der Live-Dienst das Resultat kennt.
 * `games` enthält dieses Resultat ebenfalls, damit der Saisonstreifen denselben Stand zeigt.
 */
export function startModel({data, live}, now) {
  const all = data?.games || [];
  const {state: phase, game} = jetztState({games: all, live, now});
  if (phase === 'live') {
    const own = findGame(all, game, now);
    const liveId = own ? String(own.id) : null;
    const games = all.filter(g => g !== own);
    return {phase, match: game, liveId, games: all, next: own, last: lastResult(games, now), final4: null};
  }
  if (phase !== 'nachspiel')
    return {
      phase,
      match: null,
      liveId: null,
      games: all,
      next: nextGame(all, now),
      last: lastResult(all, now),
      final4: final4FollowUp(all, now)
    };
  const result = withFinished(findGame(all, game, now) || game, live, now);
  const last = hasScore(result) ? result : game;
  const games = all.map(g => (String(g.id) === String(last.id) ? last : g));
  const next = nextGame(
    games.filter(g => g !== last),
    now
  );
  return {phase, match: null, liveId: null, games, next, last, final4: final4FollowUp(all, now, last)};
}

/** Spieltag neben dem Countdown («morgen»): der Wochentag statt noch einmal «Morgen», sonst das Datum. */
function gameDay(game, now) {
  const label = dayLabel(game, now),
    at = kickoff(game);
  return (!label || /^(heute|morgen)$/i.test(label)) && at
    ? new Intl.DateTimeFormat('de-CH', {weekday: 'long', timeZone: 'Europe/Zurich'}).format(at)
    : label || '';
}

const league = game => competitionName(game).replace(/ [MF]$/, '');
const st = (id, title, tag, body, cls = '') =>
  html`<section class="sec hs${cls}" aria-labelledby="${id}"><div class="card hs-c">
    <div class="hs-h"><h2 class="hs-k" id="${id}">${title}</h2>${tag}</div>${body}</div></section>`;
const twoButtons = (first, second) => html`<div class="hs-a glassbar">${first}${second}</div>`;
const button = (text, link, main = false) => html`<a class="btn${main ? ' pri' : ''}" href="${link}">${text}</a>`;
const PLAN_BUTTONS = twoButtons(button('Spielplan', href.saison(), true), button('Tabelle', '#/statistik'));

/** Zweiter Knopf auf Platz 1: vor Anpfiff der Tipp, danach der abgegebene Tipp oder die Spielwerte. */
function tipButton(game, now) {
  const tip = tips()[game.id];
  if (kickoff(game) > now)
    return html`<a class="btn" href="${href.spiel(game.id)}" data-to-tip>${tip ? `Dein Tipp ${tip[0]}:${tip[1]}` : 'Tippen'}</a>`;
  return tip ? button(`Dein Tipp ${tip[0]}:${tip[1]}`, href.ich()) : button('Statistik', href.spiel(game.id, 'bericht'));
}

/**
 * Platz 1 als orange Platte: Zeit oder Spielstand gross, beide Wappen ragen über die Kante, die zwei Wege liegen als Glasleiste darauf.
 * title: Überschrift der Platte, lines: Angaben darunter, value: grosse Zahl, link: Ziel der ganzen Platte.
 */
function plate({title, lines, value, teams, link = '', label = '', actions, tickets = null, live = false, small = false}) {
  const chips = html`<span class="plate-crests" aria-hidden="true">${teams.map(t => html`<span class="crest-chip">${t ? crest(t) : html`<span class="crest">?</span>`}</span>`)}</span>`;
  return html`<section class="sec hs plate-sec match-score${live ? ' match-live' : ''}" aria-labelledby="j-next">
    <div class="plate">${chips}
      ${link ? html`<a class="plate-link" href="${link}" aria-label="${label}"></a>` : ''}
      <h2 class="plate-k" id="j-next">${title}</h2>
      ${lines.filter(Boolean).map(x => html`<p class="plate-m">${x}</p>`)}
      <p class="plate-n num${small ? ' sm' : ''}">${value}</p>
      ${tickets || ''}</div>
    ${actions}</section>`;
}

/** Platz 1: der nächste Match, während des Spiels der Live-Stand. */
function nextPlace({match, next, final4}, state, now) {
  const names = (home, away) => `${shortTeam(home)} – ${shortTeam(away)}`;
  if (match) {
    const home = next?.home || match.home,
      away = next?.away || match.away;
    const scored = hasScore(match),
      time = scored ? liveScoreTime(state, match) : null,
      stale = staleLabel(state, match),
      status = liveNotice(state, match) || (scored ? '' : 'Wartet auf Live-Daten');
    const half = Array.isArray(match.half) && match.half.every(Number.isInteger) ? `Halbzeit ${match.half[0]}:${match.half[1]}` : '';
    return plate({
      live: true,
      title: stale
        ? html`<span class="pill q">${stale}</span><span class="sr">Match live</span>`
        : html`<span class="sr">Match live: </span><i class="dot"></i>${[match.phase, match.clock].filter(Boolean).join(' · ') || 'Live'}`,
      lines: [
        names(home, away),
        [league(next?.cupStage ? next : match), half, time && !stale ? `Stand von ${time} Uhr` : ''].filter(Boolean).join(' · '),
        status ? html`<span class="hs-status" role="status">${status}</span>` : ''
      ],
      value: html`<span aria-label="${scored ? `Spielstand ${match.score[0]} zu ${match.score[1]}` : 'Spielstand noch offen'}">${scored ? `${match.score[0]}:${match.score[1]}` : '–:–'}</span>`,
      teams: [home, away],
      link: next ? href.spiel(next.id) : '',
      label: 'Zum Spiel',
      actions: next ? twoButtons(button('Live-Ticker', href.spiel(next.id, 'live'), true), tipButton(next, now)) : PLAN_BUTTONS
    });
  }
  if (final4) {
    const today = final4.date === new Date(now).toLocaleDateString('sv-SE', {timeZone: 'Europe/Zurich'});
    const title = {final: 'Cupfinal', platz3: 'Spiel um Platz 3'}[final4.kind] || 'Final oder Spiel um Platz 3';
    return plate({
      title: `Nächster Match, ${today ? 'heute' : 'morgen'}`,
      lines: [[title, venueShort(final4.semi.venue)].filter(Boolean).join(' · '), 'Gegner folgt'],
      value: 'offen',
      small: true,
      teams: [OWN_TEAM, null],
      actions: PLAN_BUTTONS
    });
  }
  if (!next)
    return plate({
      title: 'Nächster Match',
      lines: ['Der nächste Match steht noch nicht im Spielplan.'],
      value: 'offen',
      small: true,
      teams: [OWN_TEAM, null],
      actions: PLAN_BUTTONS
    });
  const url = ticketUrl(next, now),
    status = waitingForLive(next, state, now),
    count = countdown(kickoff(next), now);
  return plate({
    title: ['Nächster Match', count ? count[0].toLowerCase() + count.slice(1) : ''].filter(Boolean).join(', '),
    lines: [
      names(next.home, next.away),
      status
        ? html`<span class="hs-status" role="status">${status}</span>`
        : [gameDay(next, now), league(next), venueName(next)].filter(Boolean).join(' · ')
    ],
    value: next.time || '–',
    teams: [next.home, next.away],
    link: href.spiel(next.id),
    label: 'Zur Spielvorschau',
    tickets: url
      ? html`<a class="pill tk" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${`Tickets für ${names(next.home, next.away)} kaufen (externe Seite)`}">Tickets</a>`
      : null,
    actions: twoButtons(button(status ? 'Zum Spiel' : 'Vorschau', href.spiel(next.id), true), tipButton(next, now))
  });
}

const JUST_ENDED = 4 * 3600000; // «Eben beendet» bis vier Stunden nach Anpfiff
const RESULT_WORD = {S: 'Sieg', U: 'Unentschieden', N: 'Niederlage'};
/** Sieg, bis vier Stunden nach Anpfiff: Platz 2 leuchtet. */
const isFreshWin = ({phase, last}, now) =>
  Boolean(last) && phase === 'nachspiel' && now - kickoff(last) < JUST_ENDED && outcome(last) === 'S';
/** Platz 2 nach einem Sieg: ganze Fläche in Orange, Resultat gross, Stempel, Hauptweg ist die Spiel-Story. */
function winPlace(last, now, place) {
  const opponent = shortTeam(isOwn(last.home) ? last.away : last.home);
  return html`<section class="sec hs" aria-labelledby="j-last"><div class="ev win celebrate" data-celebrate="${'start:' + last.id}">
    <span class="ev-h"><h2 class="ev-k" id="j-last">Letzter Match</h2><span class="ev-n"><i>Eben beendet</i></span></span>
    <a class="win-r" href="${href.spiel(last.id, 'bericht')}"><span class="win-sc num" aria-label="${`Endresultat ${last.score[0]} zu ${last.score[1]}`}">${last.score[0]}:${last.score[1]}</span><span class="win-st">${winStamp(last)}</span>
      <span class="win-o">${crest(isOwn(last.home) ? last.away : last.home, 'sm')}<span><b>${'gegen ' + opponent}</b><small>${[dayLabel(last, now), league(last), place].filter(Boolean).join(' · ')}</small></span></span></a>
    <span class="win-a"><a class="ev-b" href="${href.spiel(last.id, 'kurz')}"><i>Spiel-Story ansehen</i></a><a class="win-l" href="${href.spiel(last.id, 'bericht')}">Spielbericht</a><button class="win-l" type="button" data-share-image="${last.id}">Teilen</button></span></div></section>`;
}
/** Platz 2: der letzte Match mit Resultat, immer mit denselben drei Wegen. */
function lastPlace({phase, last}, now) {
  if (!last) return st('j-last', 'Letzter Match', '', html`<p class="hs-none">In dieser Saison ist noch kein Match gespielt.</p>`);
  const result = outcome(last),
    fresh = phase === 'nachspiel' && now - kickoff(last) < JUST_ENDED;
  const place = last.cupStage ? '' : isOwn(last.home) ? 'Heim' : 'auswärts';
  const body = html`<a class="hs-r" href="${href.spiel(last.id, 'bericht')}"><span class="hs-sc num" aria-label="${`Endresultat ${last.score[0]} zu ${last.score[1]}`}">${last.score[0]}:${last.score[1]}</span>${crest(isOwn(last.home) ? last.away : last.home, 'sm')}<span class="grow"><b>${shortTeam(isOwn(last.home) ? last.away : last.home)}</b><small>${[
    dayLabel(last, now),
    league(last),
    place
  ]
    .filter(Boolean)
    .join(' · ')}</small></span></a>
    <div class="hs-l"><a href="${href.spiel(last.id, 'bericht')}">Spielbericht</a><a href="${href.spiel(last.id, 'kurz')}">Spiel-Story</a><button type="button" data-share-image="${last.id}">Teilen</button></div>`;
  if (isFreshWin({phase, last}, now)) return winPlace(last, now, place);
  return st(
    'j-last',
    'Letzter Match',
    result ? html`<span class="tag-ink sm">${fresh ? 'Eben beendet · ' : ''}${RESULT_WORD[result]}</span>` : '',
    body
  );
}

const NEWS_ON_START = 5;
/** Platz 4: die neuste Meldung mit Bild über die ganze Breite im 8°-Schnitt, darunter vier weitere als Zeilen. */
function newsPlace(data) {
  const [lead, ...rest] = (data.stories || []).slice(0, NEWS_ON_START);
  if (!lead) return '';
  const image = storyImage(lead);
  return html`<section class="sec news-open" aria-labelledby="j-news">${sectionHead('News', 'Alle News', href.news(), 'j-news')}
    <a class="news-lead" href="${href.artikel(lead.id)}">${
      image ? html`<img src="${image}" alt="" width="800" height="440" decoding="async">` : ''
    }<h3>${lead.title}</h3><span class="news-date">${lead.date}</span></a>
    ${rest.length ? html`<div class="plain-list news-rows">${rest.map(s => storyRow(s))}</div>` : ''}</section>`;
}

/** Startseite: vier feste Plätze in jedem Zustand (nächster Match, letzter Match, Saison, News); nur der Inhalt wechselt. */
export function renderJetzt({state, now, ui}) {
  const {data} = state;
  if (!data)
    return html`${homeBand()}<section class="sec">
      ${state.dataError ? notice('Der Datenstand konnte nicht geladen werden. Bitte später erneut versuchen.') : loading('Datenstand wird geladen …')}</section>`;
  const model = startModel(state, now);
  const recap = recapEvent(data.games, now),
    recapInfo = {event: recap, games: data.games, now, visited: myGames()};
  return html`${homeBand()}
    ${nextPlace(model, state, now)}
    ${lastPlace(model, now)}
    ${recap && recapMarks().seen !== recap.key && !isFreshWin(model, now) ? recapPlace(recapInfo) : seasonStrip({games: model.games, tables: data.tables, now, liveId: model.liveId, match: model.match && {...model.match, league: model.match.league || model.next?.league}, pick: ui?.seasonPick, recap})}
    ${newsPlace(data)}
    ${
      state.dataError
        ? html`<section class="sec">${notice('Keine Verbindung zum Datendienst. Angezeigt wird der zuletzt gespeicherte Stand.')}</section>`
        : ''
    }
    ${recap && ui?.recapIntro ? recapIntro({...recapInfo, enter: ui.recapIntro === 'neu'}) : ''}`;
}

export function renderNews({state, route, ui}) {
  const all = state.data?.stories || [];
  const centre = hasTopics(all);
  const search = centre && ui?.newsSearch;
  const filter = centre ? route?.filter || readNewsFilter() : 'alle';
  const stories = search ? [] : filterStories(all, filter).slice(0, 40);
  const [lead, ...rest] = stories,
    image = lead && storyImage(lead),
    label = lead && centre ? topicLabel(lead, filter) : '';
  const action = centre
    ? html`<button type="button" class="icb${search ? ' on' : ''}" data-news-search aria-pressed="${String(!!search)}" aria-label="News durchsuchen">${icon('search', 22)}</button>`
    : '';
  const outro = html`<section class="sec">
      ${listRow({title: 'Alle Vereinsnews auf kadettensh.ch', end: icon('ext'), link: 'https://kadettensh.ch/news/'})}</section>`;
  if (search) return html`${topBar('News', 'Aus dem Verein', action)}${newsSearch(all, ui.newsQuery || '')}${outro}`;
  return html`${topBar('News', 'Aus dem Verein', action)}
    ${centre ? newsFilters(filter) : ''}
    ${
      lead
        ? html`<section class="sec${centre ? '' : ' after-band'}" aria-label="Aufmacher">
      <a class="lead-story${image ? '' : ' no-photo'}" href="${href.artikel(lead.id)}">${
        image ? html`<img src="${image}" alt="" width="800" height="520" decoding="async" fetchpriority="high">` : ''
      }<span class="lead-copy"><span class="story-date">${label ? label + ' · ' : ''}${lead.date}</span><h2>${lead.title}</h2>
      </span></a></section>`
        : ''
    }
    <section class="sec${lead || centre ? '' : ' after-band'}">
      ${
        stories.length
          ? html`<div class="plain-list news-rows">
      ${rest.map(s => storyRow(s, centre ? topicLabel(s, filter) : ''))}</div>`
          : state.data
            ? notice(centre ? 'In diesem Bereich gibt es seit Saisonbeginn keine News.' : 'Noch keine News vorhanden.', 'doc')
            : loading()
      }</section>
    ${outro}`;
}

/** Filter des Newscenters: Teams als scrollbare Reihe, unter «1. Mannschaft» die Wettbewerbe. Links ersetzen den Verlaufseintrag. */
function newsFilters(filter) {
  const team = newsTeam(filter);
  const link = (key, text, on) =>
    html`<a class="chip${on ? ' on' : ''}" href="${href.news(key)}"${on ? html` aria-current="page"` : ''}>${text}</a>`;
  return html`<nav class="sec after-band news-filter" aria-label="News filtern">
    <div class="chips news-teams">${NEWS_TEAMS.map(([key, text]) => link(key, text, key === team))}</div>
    ${
      team === 'mannschaft'
        ? html`<div class="chips news-comps" aria-label="Wettbewerb">${[['mannschaft', 'Alle'], ...NEWS_COMPS].map(([key, text]) =>
            link(key, text, key === filter)
          )}</div>`
        : ''
    }</nav>`;
}

/** Suche im Gerät über Titel und Anriss aller News. Das Steuermodul blendet Zeilen beim Tippen ohne Neuzeichnen aus. */
function newsSearch(all, query) {
  const rows = all.map(s => ({s, text: searchText(s)}));
  const hits = query.trim() ? rows.filter(r => matchesQuery(r.text, query)).length : rows.length;
  return html`<section class="sec after-band news-search">
    <label class="news-field"><span class="sr">Suchbegriff</span>${icon('search', 20)}<input type="search" data-news-query value="${query}" placeholder="Titel oder Anriss" autocomplete="off" enterkeyhint="search"></label>
    <p class="fine" data-news-count aria-live="polite">${searchCount(hits, query)}</p>
    <div class="plain-list news-rows">${rows.map(
      ({s, text}) =>
        html`<div data-q="${text}"${query.trim() && !matchesQuery(text, query) ? html` hidden` : ''}>${storyRow(s, topicLabel(s))}</div>`
    )}</div></section>`;
}
export const searchCount = (hits, query) =>
  query.trim() ? (hits ? `${hits} Treffer in Titel und Anriss · alle Teams` : 'Keine Treffer.') : `${hits} News · alle Teams`;
