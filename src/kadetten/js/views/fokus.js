// «Im Fokus» am Ende der Spielvorschau: der beste Werfer beider Teams nebeneinander (QHL und European League).
// Werte aus topScorers (Aktualisierungslauf, scripts/lib/top-scorers.mjs) bzw. ehlPlayerSeason; beide Seiten zählen gleich.
// Kadetten mit Foto und Profil-Link, Gegner mit Wappen. Fehlt eine Seite, fehlt die Kachel.
import {html} from '../text.js';
import {href} from '../router.js';
import {OWN_TEAM, shortTeam} from '../logic.js';
import {isOwn} from '../match.js';
import {sectionHead, crest, playerByNumber, playerPhoto} from './parts.js';
import {SEASON} from '../season.js';

const comma = v => String(v).replace('.', ',');

/** Bester Werfer der Kadetten im Wettbewerb des Spiels: {nr, name, goals, games?, perGame?, sevenMeterGoals?} oder null.
 * QHL: aus derselben SHV-Spielerliste wie der Gegner (topScorers, QHL und Cup), über die SHV-Spielernummer dem Kader zugeordnet.
 * EHL: aus den EHF-Saisonwerten (ehlPlayerSeason), wie beim Gegner. */
export function ownTopScorer(game, data) {
  if (game?.league === 'QHL') {
    const top = data?.topScorers?.['QHL|' + OWN_TEAM];
    if (!top || !Number.isInteger(top.playerId) || !Number.isInteger(top.goals)) return null;
    const nr = Object.entries(data?.playerSeason?.players || {}).find(([, v]) => v?.shvPlayerId === top.playerId)?.[0];
    const info = nr ? playerByNumber(nr) : null;
    if (!info) return null;
    return {
      nr: Number(nr),
      name: info.name,
      goals: top.goals,
      ...(Number.isFinite(top.perGame) ? {games: top.games, perGame: top.perGame} : {}),
      ...(Number.isInteger(top.sevenMeterGoals) ? {sevenMeterGoals: top.sevenMeterGoals} : {})
    };
  }
  if (game?.league !== 'EHL') return null;
  const list = Object.entries(data?.ehlPlayerSeason?.players || {})
    .map(([nr, v]) => ({nr: Number(nr), goals: v?.goals, info: playerByNumber(nr)}))
    .filter(p => p.info && Number.isInteger(p.goals) && p.goals > 0)
    .sort((a, b) => b.goals - a.goals);
  return list.length ? {nr: list[0].nr, name: list[0].info.name, goals: list[0].goals} : null;
}

/** Bester Werfer des Gegners aus dem Datenstand oder null. */
export function opponentTopScorer(game, data) {
  const team = isOwn(game?.home) ? game.away : isOwn(game?.away) ? game.home : null;
  const entry = team ? data?.topScorers?.[game.league + '|' + team] : null;
  return entry && typeof entry.name === 'string' && Number.isInteger(entry.goals) && entry.goals > 0 ? {...entry, team} : null;
}

const lines = (p, league) =>
  league === 'QHL'
    ? [
        p.perGame !== undefined ? `Tore · ${comma(p.perGame)} pro Spiel` : 'Tore',
        p.sevenMeterGoals > 0 ? `${p.sevenMeterGoals} vom 7-m-Punkt` : p.sevenMeterGoals === 0 ? 'alle aus dem Feld' : ''
      ]
    : ['Tore in der European League', ''];

export function fokusBlock(game, data) {
  if (!['QHL', 'EHL'].includes(game?.league)) return '';
  const own = ownTopScorer(game, data),
    opp = opponentTopScorer(game, data);
  if (!own || !opp) return '';
  const photo = playerPhoto(own.nr);
  const body = (kicker, name, p) =>
    html`<span class="fokus-b"><span class="fokus-k">${kicker}</span><span class="fokus-n">${name}</span><span class="fokus-v num">${p.goals}</span>${lines(
      p,
      game.league
    )
      .filter(Boolean)
      .map(t => html`<span class="fokus-s">${t}</span>`)}</span>`;
  return html`<section class="sec" aria-labelledby="g-fokus">${sectionHead('Im Fokus', '', '', 'g-fokus')}
    <div class="fokus">
      <a class="card fokus-p" href="${href.spieler(own.nr)}">
        <span class="fokus-img own">${photo ? html`<img src="${photo}" alt="" loading="lazy">` : crest(OWN_TEAM)}</span>
        ${body(`Kadetten · #${own.nr}`, own.name, own)}
      </a>
      <div class="card fokus-p">
        <span class="fokus-img">${crest(opp.team)}</span>
        ${body(opp.shirtNumber ? `${shortTeam(opp.team)} · #${opp.shirtNumber}` : shortTeam(opp.team), opp.name, opp)}
      </div>
    </div>
    <p class="fine pad-top">${game.league === 'QHL' ? `Saison ${SEASON}, Werte des SHV (QHL und Cup).` : `European League ${SEASON}, Werte der EHF.`}</p>
  </section>`;
}
