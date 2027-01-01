// Spielseite: Mittelpunkt der App. Zustand Vorschau → Live → Bericht wechselt automatisch.
import {html} from '../text.js';
import {renderLatest, renderTicker} from '../ticker.js';
import {icon} from '../icons.js';
import {href} from '../router.js';
import {API_ORIGIN} from '../config.js';
import {OWN_TEAM, form, standings, shortTeam, outcome, hasScore, kickoff, dayLabel, shortDate} from '../logic.js';
import {findGame, gamePhase, withFinished, sameTeam, isOwn} from '../match.js';
import {staleLabel, waitingForLive} from '../live.js';
import {normalizeReport, fitsGame, goalTimeline} from '../report.js';
import {shortCards, personalCards} from '../kurz.js';
import {
  storyShell,
  storyWait,
  storyTeaser,
  storyState,
  storyHeadlineMixed,
  storyWinDecor,
  storyPoster,
  storyThemes,
  competitionKicker
} from './story.js';
import {renderBericht, renderLiveStats, loadReportFor, voteSection, liveVoteCard, curveChart} from './bericht.js';
import {myVotes} from '../fan-vote.js';
import {myGames, pickFor, favourite, tips} from '../personal.js';
import {
  backLink,
  subBand,
  matchBand,
  sectionHead,
  formRow,
  formBadge,
  notice,
  loading,
  listRow,
  segment,
  crest,
  venueInfo,
  playerPhoto,
  venueShort
} from './parts.js';
import {liveHero, resultHero, previewHero, tipFor} from './jetzt.js';
import {preScore, gewinnCard, gewinnLive} from './gewinnscore.js';
import {isScored, isSwissCup, isHalftime} from '../gewinnscore.js';
import {leadStory, travelInfo} from '../vorschau.js';
import {routeFor} from '../reise.js';
import {leadBlock, cupStakes, anreiseBlock, reiseBlock} from './vorschau.js';
import {tieFor, aggregate, aggregateText} from '../duell.js';
import {fokusBlock} from './fokus.js';
import {highlightBlock} from './highlights.js';
import {competitionName} from '../cup.js';
import {numberFor} from '../wahl.js';

// Laufendes Spiel: «Live» (Gewinnchance, Fan-Wahl, Teilen, Ticker) und «Statistik» (alle Werte). Die frühere «Übersicht»
// zeigte dieselben Werte wie die Statistik noch einmal und entfällt.
const LIVE_TABS = [
  ['live', 'Live'],
  ['bericht', 'Statistik']
];
// Abgeschlossene Spiele (QHL, EHL, Cup, Test): nur «Statistik» (alle Zahlen), kein Ticker und keine Textberichte.
const FINISHED_TABS = [['bericht', 'Statistik']];

function opponentOf(game) {
  return isOwn(game.home) ? game.away : game.home;
}

function opponentForm(load, api, data, game) {
  const team = opponentOf(game);
  if (game.league === 'EHL') {
    const list = data.ehlRecentGames?.[team];
    return Array.isArray(list) ? list.slice(0, 5).map(g => outcome(g, team) || outcomeByName(g, team)) : null;
  }
  const recent = load('recent:' + team, () => api.recentGames(team), 900000);
  return recent.value?.games
    ? recent.value.games.slice(0, 5).map(g => outcomeByName(g, team))
    : recent.status === 'loading'
      ? undefined
      : null;
}
function outcomeByName(g, team) {
  if (!Array.isArray(g.score)) return null;
  const home = sameTeam(g.home, team),
    [a, b] = g.score;
  if (!home && !sameTeam(g.away, team)) return null;
  const own = home ? a : b,
    other = home ? b : a;
  return own > other ? 'S' : own < other ? 'N' : 'U';
}

const perGame = (value, played) => (Number.isFinite(value) && played > 0 ? Math.round((value / played) * 10) / 10 : null);
const comma = v => (v === null ? '–' : String(v).replace('.', ','));

/** Gegner-Check (QHL, EHL): Tore und Gegentore pro Spiel beider Teams aus der Tabelle. */
export function gegnerCheck({game, own, opp}) {
  const name = shortTeam(opponentOf(game));
  const rows =
    own && opp
      ? [
          ['Tore pro Spiel', perGame(own.goalsFor, own.played), perGame(opp.goalsFor, opp.played), 1],
          ['Gegentore pro Spiel', perGame(own.goalsAgainst, own.played), perGame(opp.goalsAgainst, opp.played), -1]
        ].filter(r => r[1] !== null && r[2] !== null)
      : [];
  if (!rows.length) return '';
  const ownHome = isOwn(game.home);
  return html`<section class="sec" aria-labelledby="g-check">${sectionHead('Gegner-Check', '', '', 'g-check')}
    <div class="card list">
      <div class="cmp head"><span>${ownHome ? 'Kadetten' : name}</span><span></span><span>${ownHome ? name : 'Kadetten'}</span></div>
      ${rows.map(([label, k, o, dir]) => {
        const left = ownHome ? k : o,
          right = ownHome ? o : k,
          better = (k - o) * dir > 0;
        return html`<div class="cmp"><b${ownHome && better ? html` class="own"` : ''}>${comma(left)}</b><span class="cmp-label">${label}</span><b${!ownHome && better ? html` class="own"` : ''}>${comma(right)}</b></div>`;
      })}</div>
    ${
      game.league === 'EHL' && own?.played && opp?.played
        ? html`<p class="fine pad-top">Gruppenphase der European League nach ${own.played === opp.played ? own.played : own.played + ' bzw. ' + opp.played} ${own.played === 1 && opp.played === 1 ? 'Spiel' : 'Spielen'}.</p>`
        : ''
    }</section>`;
}

/** Zeile «Spielort» in der Vorschau: Halle, Ort oder Adresse und ein Link in die Karten-App (Google Maps, ohne Schlüssel). */
export function spielort(game) {
  const v = venueInfo(game?.venue);
  if (!v) return '';
  return html`<section class="sec" aria-labelledby="g-ort">${sectionHead('Spielort', '', '', 'g-ort')}
    <div class="card ort">
      <div class="ort-row">${
        v.image
          ? html`<img class="ort-img" src="${v.image}" alt="" width="96" height="72" loading="lazy" decoding="async">`
          : html`<span class="lead">${icon('pin')}</span>`
      }<span class="grow"><span class="t">${v.name}${v.home ? html`<span class="tag-ink sm">Heim</span>` : ''}</span>${v.place ? html`<span class="s">${v.place}</span>` : ''}<a class="ort-map" href="${v.url}" target="_blank" rel="noopener noreferrer">In Karten öffnen${icon('ext', 14)}</a></span></div>
    </div></section>`;
}

function vorschau({game, data, load, api, now}) {
  const table = standings(data.tables?.[game.league === 'EHL' ? 'EHL' : 'QHL']);
  const own = table.find(r => r.team === OWN_TEAM),
    opp = table.find(r => sameTeam(r.team, opponentOf(game)));
  const oppForm = opponentForm(load, api, data, game);
  const formLeague = ['QHL', 'EHL'].includes(game.league) ? game.league : undefined;
  const duels = game.league === 'QHL' ? load('duel:' + game.id, () => api.headToHead(game.home, game.away), 900000) : null;
  const programme = !hasScore(game) && isOwn(game.home) ? load('programme:' + game.id, () => api.programme(game.id), 900000) : null;
  const pdf =
    programme?.value && /^\/api\/programmes\/[a-zA-Z0-9_-]+\/pdf\?v=[a-f0-9]{64}$/.test(programme.value.pdfPath || '')
      ? API_ORIGIN + programme.value.pdfPath
      : null;
  const reise = routeFor(game) && venueInfo(game.venue) ? routeFor(game) : null;
  const ownForm = form(data.games, OWN_TEAM, 5, formLeague);
  const pre = oppForm === undefined ? null : preScore({game, data, oppForm});
  const lead = leadStory({
    game,
    table,
    own,
    opp,
    ownForm,
    duels: duels?.value?.games || []
  });
  return html`
    ${leadBlock(lead)}
    ${duellBlock(game, data.games)}
    ${isSwissCup(game) ? cupStakes(game) : ''}
    ${reise ? reiseBlock(reise, {game, travel: travelInfo(game)}) : html`${spielort(game)}${anreiseBlock(travelInfo(game))}`}
    <section class="sec" aria-labelledby="g-lage">${sectionHead('Ausgangslage', '', '', 'g-lage')}
      <div class="card list">
        ${listRow({
          title: 'Kadetten',
          sub: own ? `${own.rank}. · ${own.points} Punkte` : competitionName(game),
          end: formRow(ownForm),
          lead: crest(OWN_TEAM, 'xs')
        })}
        ${listRow({
          title: shortTeam(opponentOf(game)),
          sub: opp ? `${opp.rank}. · ${opp.points} Punkte` : competitionName(game),
          end: oppForm === undefined ? html`<span class="muted">…</span>` : formRow(oppForm || []),
          lead: crest(opponentOf(game), 'xs')
        })}
      </div>

    </section>
    ${['QHL', 'EHL'].includes(game.league) ? gegnerCheck({game, own, opp}) : ''}
    ${gewinnCard(pre)}
    ${tipFor(game, now)}
    ${
      duels?.value?.games?.length
        ? html`<section class="sec" aria-labelledby="g-duel">
      ${sectionHead('Direkte Duelle', '', '', 'g-duel')}<div class="card list">
      ${duels.value.games.slice(0, 3).map(d =>
        listRow({
          title: `${shortTeam(d.home)} – ${shortTeam(d.away)}`,
          sub: [shortDate(d.date), d.competition].filter(Boolean).join(' · '),
          end: html`<span class="res num">${d.score[0]}:${d.score[1]}${formBadge(outcomeByName(d, OWN_TEAM))}</span>`
        })
      )}</div>
      </section>`
        : ''
    }
    ${
      pdf
        ? html`<section class="sec">
      <div class="card list">
      ${listRow({title: 'Matchprogramm', sub: 'PDF', end: icon('ext'), lead: html`<span class="lead">${icon('doc')}</span>`, link: pdf})}</div>
      </section>`
        : ''
    }
    ${fokusBlock(game, data)}`;
}

/** «Hin- und Rückspiel» (K.-o.-Runde Europacup): beide Spiele und, sobald das Hinspiel gespielt ist, der Gesamtstand.
 * liveScore: laufender Stand [Heim, Gast], zählt nur im Rückspiel. */
export function duellBlock(game, games, liveScore = null) {
  const tie = tieFor(games, game);
  if (!tie) return '';
  const live = tie.leg === 2 ? liveScore : null,
    agg = aggregate(tie, live),
    name = shortTeam(tie.opponent);
  const result = (g, score) => html`<span class="res num">${crest(g.home, 'xxs')}${score[0]}:${score[1]}${crest(g.away, 'xxs')}</span>`;
  const leg = (g, label, score) =>
    listRow({
      title: label + (String(g.id) === String(game.id) ? ' · dieses Spiel' : ''),
      sub: [shortDate(g.date), venueShort(g.venue), score ? '' : g.time].filter(Boolean).join(' · '),
      end: score ? result(g, score) : String(g.id) === String(game.id) ? '' : icon('go'),
      link: String(g.id) === String(game.id) ? '' : href.spiel(g.id)
    });
  return html`<section class="sec" aria-labelledby="g-duell">${sectionHead('Hin- und Rückspiel', '', '', 'g-duell')}
    <div class="card list">
      ${leg(tie.first, 'Hinspiel', hasScore(tie.first) ? tie.first.score : null)}
      ${leg(tie.second, live ? 'Rückspiel · live' : 'Rückspiel', live || (hasScore(tie.second) ? tie.second.score : null))}
      ${
        agg
          ? listRow({
              title: 'Gesamt',
              sub: aggregateText(agg, name),
              end: html`<span class="res num">${crest(OWN_TEAM, 'xxs')}${agg.own}:${agg.opp}${crest(tie.opponent, 'xxs')}</span>`,
              cls: 'duell-total'
            })
          : ''
      }
    </div></section>`;
}

/** Live-Stand in der Reihenfolge des Spielplans [Heim, Gast]: Der EHF-Feed kann die Seiten anders führen. */
export function scoreFor(game, match) {
  const score = match?.score;
  if (!Array.isArray(score) || score.length !== 2 || !score.every(Number.isInteger)) return null;
  if (sameTeam(match.home, game.home) && sameTeam(match.away, game.away)) return [score[0], score[1]];
  if (sameTeam(match.home, game.away) && sameTeam(match.away, game.home)) return [score[1], score[0]];
  return null;
}

/** Hinweis auf die Fan-Wahl während des Spiels (nur mit Datendienst). */
const voteCard = (game, ui, load) =>
  ui.votes ? liveVoteCard({game, vote: load('votes:' + game.id, () => ui.votes.status(game.id), 30000), mine: myVotes()[game.id]}) : '';

/** Stand als Story-Bild teilen: in der Pause als Halbzeit, sonst mit der Minute (nur mit gültigem Spielstand). */
const liveShare = match =>
  Array.isArray(match?.score) && match.score.every(Number.isInteger)
    ? html`<button class="icb" type="button" data-share-live aria-label="${isHalftime(match) ? 'Halbzeitstand teilen' : 'Spielstand teilen'}">${icon('share')}</button>`
    : '';

/** Reiter «Ticker» eines laufenden Spiels (vor Anpfiff gibt es keine Reiter, danach nur Statistik und Rückblick). */
/** European League: Die Ereignisse kommen aus dem EHF-Ticker über einen eigenen Abruf (/api/ehf-live); ohne ihn bleibt der Hinweis. */
export function withEhfEvents(match, ticker) {
  if (!/European League|EHL/.test(match?.league || '') || Array.isArray(match?.details?.events)) return match;
  const value = ticker?.value;
  if (!Array.isArray(value?.events)) return match;
  return {...match, details: {...(match.details || {}), events: value.events, ok: value.ok !== false}};
}

function liveTab({game, data, state, ui, load, api}) {
  const oppForm = isScored(game) ? opponentForm(load, api, data, game) : null;
  const pre = oppForm === undefined ? null : preScore({game, data, oppForm});
  const live = state.live.match;
  const ehf =
    /European League|EHL/.test(live?.league || '') && /^\d{15}$/.test(String(live?.id || '')) && api?.ehfLive
      ? load('ehflive:' + live.id, () => api.ehfLive(live.id), 25000)
      : null;
  const match = withEhfEvents(live, ehf);
  return html`${duellBlock(game, data.games, scoreFor(game, live))}${renderLatest(match)}${gewinnLive(pre, live, game)}${voteCard(game, ui, load)}${renderTicker(match, {all: ui.tickerAll === '1'})}<section class="sec">
    <a class="btn wide" href="${href.spiel(game.id, 'bericht')}">Alle Spielwerte</a></section>`;
}

function bericht({game, phase, data, load, api, ui, state, now, part = 'alles'}) {
  if (phase === 'live') return renderLiveStats({match: state.live.match, data, ui});
  const supported = ['QHL', 'EHL'].includes(game.league) || /cup/i.test(game.league || '');
  const entry = supported ? loadReportFor(load, api, game) : null;
  let normalized = null;
  if (entry?.status === 'ready') {
    const candidate = game.league === 'EHL' ? normalizeReport(null, entry.value.archive) : normalizeReport(entry.value.shv, null);
    normalized = fitsGame(candidate, game) ? candidate : null;
  }
  const vote = ui.votes ? load('votes:' + game.id, () => ui.votes.status(game.id), 60000) : null;
  const voting = vote?.value?.candidates?.length
    ? html`<section class="sec">
      <a class="card rowcard vote-teaser" href="${href.spiel(game.id, 'wahl')}"><span class="lead">${icon('star')}</span><span class="grow"><span class="t">Spieler des Matchs</span><span class="s">${
        vote.value.open ? (pickFor(game.id) ? 'Dein Favorit ist vorgewählt' : 'Deine Stimme zählt') : 'Zum Ergebnis der Fan-Wahl'
      }</span></span>${icon('go')}</a></section>`
    : '';
  // Bis der bestätigte Spielbericht vorliegt: die letzten Live-Werte vom Schlusspfiff, als vorläufig gekennzeichnet.
  const finished = state?.live?.finished;
  if (
    supported &&
    part !== 'rueckblick' &&
    !normalized &&
    entry?.status !== 'loading' &&
    finished?.details &&
    findGame([game], finished, now)
  )
    return html`${voting}<section class="sec">
      ${notice('Vorläufige Werte vom Schlusspfiff. Der bestätigte Spielbericht mit Torfolge und Rückblick folgt mit der nächsten Datenaktualisierung.', 'doc')}</section>
      ${renderLiveStats({match: finished, data, ui, provisional: true})}`;
  return renderBericht({game, data, entry, ui, normalized, voting, part, supported});
}

/** Spiel-Story: die besten Werfer als Liste (Rang, Name, Tore, Würfe). */
const scorerList = list =>
  html`<ol class="rb-list">${list.map(
    (p, i) =>
      html`<li><span class="num">${i + 1}</span><span>${p.name}</span><b class="num">${p.goals}</b><small class="num">${p.shots !== null ? 'aus ' + p.shots : ''}</small></li>`
  )}</ol>`;

/** Spiel-Story: Spielverlauf beider Teams mit dem markierten Lauf, darüber eine kleine Legende. */
function runChart(goals, game, run) {
  const ownHome = isOwn(game.home),
    oppName = shortTeam(ownHome ? game.away : game.home);
  const chart = curveChart(goals, ownHome, {ownName: 'Kadetten', oppName, final: game.score, highlight: run});
  if (!String(chart)) return '';
  return html`<div class="rb-chart"><p class="rb-legend"><span class="own"><i aria-hidden="true"></i>Kadetten</span><span class="opp"><i aria-hidden="true"></i>${oppName}</span><span class="run"><i aria-hidden="true"></i>Lauf</span></p>${chart}</div>`;
}

/** Spiel-Story (#/spiel/<id>/kurz): Geschichte wie der Saisonrückblick, mit Mannschafts- und persönlichen Karten (views/story.js). */
function kurz({game, data, load, api, ui, now}) {
  const supported = ['QHL', 'EHL'].includes(game.league) || /cup/i.test(game.league || '');
  const entry = supported ? loadReportFor(load, api, game) : null;
  const frame = {close: href.spiel(game.id, 'bericht'), closeLabel: 'Zurück zum Spiel'};
  if (entry?.status === 'loading' && ui.rbWaiting) return storyWait({...frame, text: 'Spiel-Story wird geladen …'});
  let report = null,
    goals = [];
  if (entry?.status === 'ready') {
    const candidate = game.league === 'EHL' ? normalizeReport(null, entry.value.archive) : normalizeReport(entry.value.shv, null);
    report = fitsGame(candidate, game) ? candidate : null;
    goals = goalTimeline(entry.value.archive, entry.value.shv);
  }
  const team = shortCards({game, report, goals, tables: data.tables, games: data.games});
  // Bericht fehlt noch (häufig in der ersten Stunde nach dem Schlusspfiff): ehrlich sagen, dass Karten folgen.
  // Nur bis einen Tag nach Anpfiff; danach kommt für dieses Spiel wohl kein Bericht mehr.
  const pending = supported && !(report && goals.length) && now - (kickoff(game) ?? 0) < 86400000;
  const table = team.filter(c => c.kicker === 'Tabelle danach');
  const mine = personalCards({game, report, favourite: favourite(), tips: tips(), visited: myGames(), games: data.games, now});
  const cards = [...team.filter(c => c.kicker !== 'Tabelle danach'), ...mine, ...table];
  const win = outcome(game) === 'S';
  // Spielerbild zu einer Karte: über die Rückennummer des Berichts, sonst über die Quellen-ID.
  const photoOf = card => {
    const nr = card?.player ? (card.player.number ?? numberFor(data, card.player.id)) : null;
    return nr === null ? null : playerPhoto(nr);
  };
  const best = team.find(c => c.kicker === 'Bester Werfer'),
    // Plakat auf der Siegerkarte, sobald der Spielbericht den besten Werfer nennt.
    poster = win && !ui.rbPlain ? photoOf(best) : null;
  const body = (
    c,
    i
  ) => html`${i === 0 && win ? storyWinDecor(game, {stripe: !poster}) : ''}${i === 0 && poster ? storyPoster(poster, {figure: best.figure, caption: `${best.figure === '1' ? 'Tor' : 'Tore'} von ${best.title}`}) : ''}${i > 0 && photoOf(c) ? storyPoster(photoOf(c), {at: c.kicker === 'Bester Werfer' ? 'top' : 'bottom'}) : ''}<p class="rb-k">${i === 0 ? ['Spiel-Story', dayLabel(game, now), competitionKicker(game)].filter(Boolean).join(' · ') : c.kicker}</p><div class="${i === 0 && win ? 'rb-body rb-win' : 'rb-body'}">
      ${i === 0 ? storyHeadlineMixed(game) : ''}
      ${c.label ? html`<p class="rb-label">${c.label}</p>` : ''}<p class="rb-big xl${i > 0 ? ' acc' : ''}">${c.figure}</p>
      <p class="${i === 0 ? 'rb-sub' : 'rb-big md'}">${c.title}</p>
      ${c.text ? html`<p>${c.text}</p>` : ''}
      ${c.list ? scorerList(c.list) : ''}${c.run && goals.length ? runChart(goals, game, c.run) : ''}
      ${c.badge ? html`<span class="rb-tag rb-badge">${c.badge}</span>` : ''}</div>
      ${
        i !== 0
          ? ''
          : entry?.status === 'loading'
            ? html`<p class="rb-hint">Spielbericht wird geladen …</p>`
            : pending
              ? html`<p class="rb-hint">Werfer und Torverlauf folgen, sobald der offizielle Spielbericht vorliegt.</p>`
              : poster
                ? ''
                : html`<p class="rb-hint">Tippen für weiter</p>`
      }`;
  const KIND = {Wendepunkt: 'wendepunkt', 'Bester Werfer': 'werfer', 'Zahl des Spiels': 'zahl', 'Tabelle danach': 'tabelle'};
  const themes = storyThemes(game);
  const slides = cards.map((c, i) => ({
    id: i === 0 ? 'ergebnis' : c.id || KIND[c.kicker] || 'karte-' + i,
    body: body(c, i),
    // Das Bild oben liegt hinter den Balken: Diese Karte ist immer dunkel, das Bild unten steht auf hellem Grund.
    theme: i > 0 && photoOf(c) ? (c.kicker === 'Bester Werfer' ? 'bk' : 'cr') : themes[i % themes.length]
  }));
  // Letzte Karte: das Spiel bleibt im Fokus, keine Vorschau auf das nächste Spiel.
  slides.push({
    id: 'weiter',
    theme: themes[0],
    body: html`${win ? html`<i class="rb-burst" aria-hidden="true"></i><i class="rb-confetti" aria-hidden="true"></i>` : ''}<p class="rb-k">Das war’s</p><div class="rb-body${win ? ' rb-win' : ''}"><p class="rb-big xl">${game.score[0]}:${game.score[1]}</p><p class="rb-sub">${shortTeam(game.home)} – ${shortTeam(game.away)}</p>
      <p>Alle Werte und der Verlauf stehen im Spielbericht.</p></div>
    <div class="rb-acts"><button class="rb-share" type="button" data-share-image="${game.id}">${icon('share')}<span>Resultat teilen</span></button>
    <a class="rb-share alt" href="${href.spiel(game.id, 'bericht')}">${icon('doc')}<span>Ganze Statistik</span></a></div>`
  });
  return storyShell({slides, ...storyState(ui), ...frame});
}

export function renderSpiel({route, state, now, load, api, ui}) {
  const {data, live} = state;
  if (!data) return html`${subBand(backLink('Start', href.jetzt()), 'Spiel')}<section class="sec">${loading()}</section>`;
  let game = data.games.find(g => String(g.id) === route.id);
  if (!game && live?.match && String(live.match.id) === route.id)
    game = findGame(data.games, live.match, now) || {...live.match, date: null};
  if (!game)
    return html`${subBand(backLink('Start', href.jetzt()), 'Spiel')}
      <section class="sec">
      ${notice('Dieses Spiel ist im aktuellen Spielplan nicht vorhanden.', 'cal')}</section>`;
  game = withFinished(game, live, now);
  const phase = gamePhase(game, live, now);
  const twoTabs = phase === 'bericht';
  let tab = route.tab || (phase === 'live' ? 'live' : 'vorschau');
  // Alte Adressen (Übersicht, Ticker) eines abgeschlossenen Spiels dieser Wettbewerbe führen zur Statistik.
  if (tab === 'kurz' && !twoTabs) tab = route.tab === 'kurz' ? (phase === 'live' ? 'live' : 'vorschau') : tab;
  if (twoTabs && tab !== 'wahl' && tab !== 'kurz' && !FINISHED_TABS.some(([id]) => id === tab)) tab = 'bericht';
  // Vor Anpfiff gibt es nur die Vorschau; Ticker und Statistik wären leer, also keine Reiterleiste.
  const preOnly = phase === 'vorschau';
  if (preOnly && tab !== 'wahl') tab = 'vorschau';
  // Alte Adresse der Übersicht während des Spiels führt zum Live-Reiter.
  if (phase === 'live' && tab === 'vorschau') tab = 'live';
  const title = `${shortTeam(game.home)} – ${shortTeam(game.away)}`;
  if (tab === 'kurz') return kurz({game, data, load, api, ui, now});
  const share =
    phase === 'live'
      ? liveShare(live.match)
      : hasScore(game)
        ? html`<button class="icb" type="button" data-share-image="${game.id}" aria-label="Resultat als Bild teilen">${icon('share')}</button>`
        : '';
  const hero =
    phase === 'live'
      ? liveHero(live.match, game, state, false)
      : phase === 'bericht'
        ? resultHero(game, now, {link: false, celebrate: outcome(game) === 'S'})
        : previewHero(game, now, {link: false, status: waitingForLive(game, state, now)});
  const visited = myGames().includes(String(game.id));
  const started = kickoff(game) !== null && kickoff(game) <= now;
  const tabs = (twoTabs ? FINISHED_TABS : LIVE_TABS).map(([id, label]) => [
    id,
    label,
    href.spiel(game.id, id),
    id === 'live' && phase === 'live' && !staleLabel(state, game) ? html`<i class="dot"></i>` : ''
  ]);
  const vote = tab === 'wahl' && ui.votes ? load('votes:' + game.id, () => ui.votes.status(game.id), 30000) : null;
  if (tab === 'wahl')
    return html`${subBand(backLink('Zum Spiel', href.spiel(game.id)), 'Spieler des Matchs', title)}${voteSection({
      vote,
      mine: myVotes()[game.id],
      now,
      busy: ui.voteBusy,
      selected: ui.voteSelections?.[game.id] ?? pickFor(game.id)?.id,
      pickId: pickFor(game.id)?.id ?? null,
      message: ui.voteGame === String(game.id) ? ui.voteMessage : '',
      failed: ui.voteGame === String(game.id) && Boolean(ui.voteError),
      data
    })}`;
  const report = part => bericht({game, phase, data, load, api, ui, state, now, part});
  const content =
    phase === 'bericht'
      ? report('statistik')
      : phase === 'live'
        ? tab === 'bericht'
          ? report()
          : liveTab({game, data, state, ui, load, api})
        : html`${vorschau({game, data, load, api, now, ui})}${
            started ? '' : html`<section class="sec"><p class="fine">Der Liveticker und die Spielwerte erscheinen ab Anpfiff.</p></section>`
          }`;
  return html`${matchBand(
    backLink('Zurück', ui.backTarget || href.jetzt(), true),
    share,
    html`<h1 class="sr">${title}</h1>
    <section class="match-score${phase === 'live' ? ' match-live' : ''}">
    ${hero}</section>`
  )}
    ${preOnly || twoTabs ? '' : segment(tabs, tab, 'Spielseite')}
    ${twoTabs && tab === 'bericht' ? storyTeaser(game) : ''}
    ${!twoTabs || tab === 'bericht' ? highlightBlock(game, data, ui) : ''}
    ${twoTabs && tab === 'bericht' ? tipFor(game, now) : ''}
    ${twoTabs && tab === 'bericht' ? duellBlock(game, data.games) : ''}
    ${content}
    ${
      started && isOwn(game.home) && (!twoTabs || tab === 'bericht')
        ? html`<section class="sec">
      <button class="btn wide${visited ? ' on' : ''}" type="button" data-my-game="${game.id}" aria-pressed="${String(visited)}">${icon('verein')}${visited ? 'Ich war in der Halle' : 'Ich war in der Halle?'}</button></section>`
        : ''
    }`;
}
