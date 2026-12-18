// Mobiliar-Cup Final4: Halbfinal, Final und Spiel um Platz 3 an zwei aufeinanderfolgenden Tagen (Dezember/Januar).
// Der SHV trägt das Spiel des zweiten Tages erst nach dem Halbfinal ein; bis dahin weiss die App nur, dass es folgt.
import {ownGames, hasScore, kickoff, outcome, GAME_DURATION} from './logic.js';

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
