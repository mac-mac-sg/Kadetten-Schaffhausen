// «Im Fokus» in der Spielvorschau: bester Werfer der nächsten Gegner (QHL beim SHV, European League bei der EHF).
// Läuft im Actions-Aktualisierungslauf. Ein Fehler je Team behält dessen letzten gültigen Eintrag.
// Ergebnis im Datenstand: topScorers = {"QHL|HC Kriens-Luzern": {league, team, name, goals, games?, perGame?, sevenMeterGoals?,
// playerId?, shirtNumber?, source, checkedAt}}; nur für die nächsten Gegner (alte Einträge fallen weg).
// Für QHL-Gegner kommt auch der Eintrag der Kadetten aus derselben SHV-Spielerliste (QHL und Cup zusammen), damit beide Seiten
// gleich zählen; die Saisonwerte in playerSeason zählen nur QHL-Spielberichte. In der EHL zählen beide Seiten bei der EHF.
import {liveQuery as shvQuery} from '../../server/live.mjs';
import {SEASON_ID} from '../../server/season.mjs';
import {parseEhlClubs} from './ehl-results.mjs';
import {ehlPlayersUrl, ehlPlayerSource} from './ehl-player-season.mjs';

const OWN = 'Kadetten Schaffhausen',
  OWN_SHV_TEAM = 41473,
  EHL_CLUBS = 'https://ehfel.eurohandball.com/men/2026-27/clubs/';
const NEXT = 4; // so viele kommende Spiele der Kadetten (QHL und EHL)

const plainName = name =>
  String(name || '')
    .replace(/\s*\([^()]{1,10}\)\s*$/, '')
    .replace(/^TSV /, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/chambery.*$/, 'chambery')
    .replace(/[^a-z0-9]/g, '');

/** Die nächsten Gegner aus dem Spielplan: [{league, team}] (QHL und EHL, ohne gespielte Spiele). */
export function upcomingOpponents(games, today) {
  const seen = new Set();
  return (games || [])
    .filter(g => ['QHL', 'EHL'].includes(g.league) && (g.home === OWN || g.away === OWN) && !Array.isArray(g.score) && g.date >= today)
    .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')))
    .slice(0, NEXT)
    .map(g => ({league: g.league, team: g.home === OWN ? g.away : g.home}))
    .filter(o => !seen.has(o.league + '|' + o.team) && seen.add(o.league + '|' + o.team));
}

const SHV_TEAMS = 'query($teamId:Int){games(teamId:$teamId){seasonId leagueShortName homeTeamId homeTeamName awayTeamId awayTeamName}}';
const SHV_PLAYERS =
  'query($teamId:Int){playerStaff(teamId:$teamId){useReducedResultDisplay player{playerId teamId firstName lastName games totalScore totalScore7m}}}';

/** Bester Werfer eines SHV-Teams aus playerStaff (mehrere Spieler je Eintrag möglich). */
export function topShvScorer(data, teamId) {
  const players = (Array.isArray(data?.playerStaff) ? data.playerStaff : []).flatMap(s =>
    s?.useReducedResultDisplay === true ? [] : Array.isArray(s?.player) ? s.player : s?.player ? [s.player] : []
  );
  const valid = players.filter(
    p =>
      p?.teamId === teamId &&
      typeof p.firstName === 'string' &&
      typeof p.lastName === 'string' &&
      Number.isInteger(p.totalScore) &&
      p.totalScore > 0 &&
      Number.isInteger(p.games) &&
      p.games > 0
  );
  if (!valid.length) throw Error('Keine SHV-Spielerwerte');
  valid.sort((a, b) => b.totalScore - a.totalScore || a.games - b.games);
  const p = valid[0];
  return {
    ...(Number.isInteger(p.playerId) ? {playerId: p.playerId} : {}),
    name: `${p.firstName.trim()} ${p.lastName.trim()}`,
    goals: p.totalScore,
    games: p.games,
    perGame: Math.round((p.totalScore / p.games) * 10) / 10,
    ...(Number.isInteger(p.totalScore7m) && p.totalScore7m >= 0 ? {sevenMeterGoals: p.totalScore7m} : {})
  };
}

/** Bester Werfer eines EHF-Clubs aus der Spielerliste (Feldspieler und Torhüter). */
export function topEhfScorer(data) {
  const players = [...(Array.isArray(data?.players) ? data.players : []), ...(Array.isArray(data?.goalKeepers) ? data.goalKeepers : [])];
  const valid = players.filter(p => p?.person?.firstName && p?.person?.lastName && Number.isInteger(p?.score?.goals) && p.score.goals > 0);
  if (!valid.length) throw Error('Keine EHF-Spielerwerte');
  valid.sort((a, b) => b.score.goals - a.score.goals);
  const p = valid[0],
    nr = Number(p.shirtNumber);
  return {
    name: `${String(p.person.firstName).trim()} ${String(p.person.lastName).trim()}`,
    goals: p.score.goals,
    ...(Number.isInteger(nr) && nr > 0 && nr < 100 ? {shirtNumber: nr} : {})
  };
}

export async function refreshTopScorers(snapshot, {fetchFn = fetch, query = shvQuery, now = new Date()} = {}) {
  const today = now.toLocaleDateString('sv-SE', {timeZone: 'Europe/Zurich'}),
    checkedAt = now.toISOString(),
    previous = snapshot.topScorers || {},
    next = {};
  const opponents = upcomingOpponents(snapshot.games, today);
  if (opponents.some(o => o.league === 'QHL')) opponents.unshift({league: 'QHL', team: OWN});
  let shvTeams = null,
    ehf = null;
  const get = async (url, json) => {
    const r = await fetchFn(url, {headers: json ? {Accept: 'application/json'} : {}, signal: AbortSignal.timeout(25000)});
    if (!r.ok) throw Error('EHF HTTP ' + r.status);
    return json ? r.json() : r.text();
  };
  for (const {league, team} of opponents) {
    const key = league + '|' + team;
    try {
      let top;
      if (league === 'QHL') {
        if (team !== OWN) {
          shvTeams ??= (await query(SHV_TEAMS, {teamId: OWN_SHV_TEAM})).games;
          if (!Array.isArray(shvTeams)) throw Error('SHV-Spielplan fehlt');
        }
        const game =
          team !== OWN &&
          shvTeams.find(
            g =>
              g.seasonId === SEASON_ID &&
              g.leagueShortName === 'QHL' &&
              [g.homeTeamName, g.awayTeamName].some(n => plainName(n) === plainName(team))
          );
        const teamId =
          team === OWN ? OWN_SHV_TEAM : game && (plainName(game.homeTeamName) === plainName(team) ? game.homeTeamId : game.awayTeamId);
        if (!Number.isInteger(teamId)) throw Error('SHV-Team nicht gefunden');
        top = {...topShvScorer(await query(SHV_PLAYERS, {teamId}), teamId), source: 'SHV'};
      } else {
        ehf ??= {
          clubs: parseEhlClubs(await get(EHL_CLUBS)),
          players: ehlPlayersUrl(await get(ehlPlayerSource))
        };
        const page = ehf.clubs.get(plainName(team));
        const clubId = page && new URL(page).pathname.match(/\/clubs\/details\/([\w-]+)\//)?.[1];
        if (!clubId) throw Error('EHF-Club nicht gefunden');
        const url = new URL(ehf.players);
        url.searchParams.set('clubId', clubId);
        top = {...topEhfScorer(await get(url.href, true)), source: 'EHF'};
      }
      next[key] = {league, team, ...top, checkedAt};
    } catch (error) {
      if (previous[key]) next[key] = {...previous[key], ok: false, error: String(error.message).slice(0, 120)};
    }
  }
  return next;
}
