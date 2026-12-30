// Mobiliar-Cup Final4: Halbfinal, Final und Spiel um Platz 3 an zwei aufeinanderfolgenden Tagen (Dezember/Januar).
// Der SHV trägt das Spiel des zweiten Tages erst nach dem Halbfinal ein; bis dahin weiss die App nur, dass es folgt.
import {ownGames, hasScore, kickoff, outcome, GAME_DURATION, OWN_TEAM} from './logic.js';

/** Mobiliar-Cup-Spiel (Herren). */
export const isCup = g => /mobiliar/i.test(g?.league || '');

const swissDay = now => new Date(now).toLocaleDateString('sv-SE', {timeZone: 'Europe/Zurich'});
const shiftDay = (date, days) => {
  const [y, m, d] = String(date).slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};

const hall = venue =>
  String(venue || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
/**
 * Neutraler Spielort (Turnier): Das Spiel findet nicht in der Halle statt, in der die Heimmannschaft laut übrigem
 * Spielplan ihre Heimspiele austrägt. Ohne bekannte Heimhalle gilt der Ort nicht als neutral.
 */
export function neutralVenue(game, games) {
  const homes = new Set((games || []).filter(g => g !== game && g.home === game.home && !isCup(g) && g.venue).map(g => hall(g.venue)));
  return homes.size > 0 && !!game.venue && !homes.has(hall(game.venue));
}

/**
 * Folgespiel nach einem Final4-Halbfinal, das noch nicht im Spielplan steht.
 * Halbfinal: das letzte begonnene Kadetten-Cupspiel im Dezember oder Januar an einem neutralen Ort, ohne eigenes
 * Cupspiel am Vortag (sonst war es schon der zweite Tag) und ohne eigenes Spiel am Folgetag. Gilt nach dem Spiel bis Ende des Folgetags.
 * `result` (optional) ist das bestätigte Endresultat aus dem Live-Dienst, wenn der Datenstand noch keines hat.
 * Ergebnis {semi, date, kind: 'final' | 'platz3' | null (Resultat offen)} oder null.
 */
export function final4FollowUp(games, now, result = null) {
  const own = ownGames(games || []);
  const semi = own
    .filter(g => isCup(g) && kickoff(g) !== null && kickoff(g) <= now)
    .sort((a, b) => kickoff(a) - kickoff(b))
    .at(-1);
  if (!semi || ![12, 1].includes(Number(String(semi.date).slice(5, 7)))) return null;
  if (!neutralVenue(semi, games)) return null;
  const scored = hasScore(semi) ? semi : result && String(result.id) === String(semi.id) && hasScore(result) ? result : null;
  if (!scored && kickoff(semi) + GAME_DURATION > now) return null;
  const date = shiftDay(semi.date, 1);
  if (swissDay(now) > date) return null;
  if (own.some(g => isCup(g) && g.date === shiftDay(semi.date, -1))) return null;
  if (own.some(g => g.date === date)) return null;
  const o = scored ? outcome(scored) : null;
  return {semi, date, kind: o === 'S' ? 'final' : o === 'N' ? 'platz3' : null};
}

const RESULT = {SS: 'sieger', SN: 'final', NS: 'platz3', NN: 'platz4'};
const city = venue => {
  const parts = String(venue || '')
    .split(',')
    .map(p => p.trim())
    .filter(Boolean);
  return parts.at(-1) || '';
};

/**
 * Cupweg der Saison bis `now`: alle gespielten Kadetten-Cupspiele mit Resultat. Mit Final4 (Halbfinal an neutralem Ort
 * im Dezember/Januar und Spiel am Folgetag) entsteht der Ausgang: 'sieger', 'final', 'platz3', 'platz4' oder null
 * (zweiter Tag fehlt oder ein Resultat ist unentschieden). Ohne Final4 null.
 * Ergebnis {rows: [{id, date, label, opponent, score: [eigene, gegner], outcome, seen}], result, place, seenFinal4} oder null.
 */
export function cupRun(games, now, visited = []) {
  const own = ownGames(games || [])
    .filter(g => isCup(g) && hasScore(g) && kickoff(g) !== null && kickoff(g) <= now)
    .sort((a, b) => kickoff(a) - kickoff(b));
  const semi = own.find(
    g => [12, 1].includes(Number(String(g.date).slice(5, 7))) && neutralVenue(g, games) && !own.some(x => x.date === shiftDay(g.date, -1))
  );
  if (!semi) return null;
  const second = own.find(g => g.date === shiftDay(semi.date, 1)) || null;
  const rows = own
    .filter(g => kickoff(g) <= kickoff(second || semi))
    .map(g => {
      const home = g.home === OWN_TEAM;
      return {
        id: String(g.id),
        date: g.date,
        label:
          g === semi
            ? 'Halbfinal'
            : g === second
              ? outcome(semi) === 'S'
                ? 'Final'
                : outcome(semi) === 'N'
                  ? 'Spiel um Platz 3'
                  : 'Final4'
              : city(g.venue),
        opponent: home ? g.away : g.home,
        score: home ? g.score : [g.score[1], g.score[0]],
        outcome: outcome(g),
        seen: visited.map(String).includes(String(g.id))
      };
    });
  const result = second ? RESULT[outcome(semi) + outcome(second)] || null : null;
  const final4 = rows.filter(r => r.id === String(semi.id) || r.id === String(second?.id));
  return {rows, result, place: city(semi.venue), seenFinal4: final4.some(r => r.seen)};
}

/**
 * Final4-Stufe an die Kadetten-Spiele schreiben (`cupStage`): 'halbfinal', 'final', 'platz3' oder 'final4' (Resultat des
 * Halbfinals offen). Der SHV führt alle Cupspiele nur als «Mobiliar-Cup M». Alle Final4-Spiele sind an einem neutralen Ort.
 * Läuft einmal beim Laden des Datenstands (store.js), damit alle Ansichten dieselbe Stufe kennen.
 */
export function withCupStages(games) {
  if (!Array.isArray(games)) return games;
  const cup = ownGames(games).filter(g => isCup(g));
  const stages = new Map();
  for (const semi of cup) {
    if (![12, 1].includes(Number(String(semi.date).slice(5, 7))) || !neutralVenue(semi, games)) continue;
    if (cup.some(g => g.date === shiftDay(semi.date, -1))) continue;
    stages.set(semi, 'halbfinal');
    const second = cup.find(g => g.date === shiftDay(semi.date, 1));
    if (second) stages.set(second, {S: 'final', N: 'platz3'}[hasScore(semi) ? outcome(semi) : ''] || 'final4');
  }
  return stages.size ? games.map(g => (stages.has(g) ? {...g, cupStage: stages.get(g)} : g)) : games;
}

const STAGE_NAME = {halbfinal: 'Cup-Halbfinal', final: 'Cupfinal', platz3: 'Cup, Spiel um Platz 3', final4: 'Cup Final4'};
/** Wettbewerb für die Anzeige: «Cupfinal» statt «Mobiliar-Cup M», sonst die Liga aus dem Spielplan. */
export const competitionName = game => STAGE_NAME[game?.cupStage] || game?.league || '';

/** Stempel bei einem Kadetten-Sieg (Spiel-Story und Teilen-Bild). */
export const winStamp = game =>
  ({final: 'Cupsieger!', platz3: 'Platz 3!', halbfinal: 'Im Cupfinal!', final4: 'Sieg!'})[game?.cupStage] ||
  (/cup/i.test(game?.league || '') ? 'Weiter im Cup!' : 'Sieg!');
