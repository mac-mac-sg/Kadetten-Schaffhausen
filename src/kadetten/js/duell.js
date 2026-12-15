// Hin- und Rückspiel (K.-o.-Runden der European League): Paarung, Gesamtstand und wer weiter ist.
// Nur Zahlen aus dem Spielplan und dem Live-Stand; Regeln für einen ausgeglichenen Gesamtstand nennt die App nicht.
import {hasScore, kickoff} from './logic.js';
import {isOwn, sameTeam} from './match.js';

/** K.-o.-Spiel der European League: Die Kennung im Matchcenter trägt ein Rundenkürzel vor dem Datum
 * (z. B. «extra-ehl-po-20270216-…»); Gruppenspiele tragen direkt das Datum («extra-ehl-20261124-…»). */
export const isKnockoutLeg = game => game?.league === 'EHL' && /^extra-ehl-[a-z]+-\d{8}-/i.test(String(game?.id || ''));

const opponentOf = game => (isOwn(game?.home) ? game.away : isOwn(game?.away) ? game.home : null);

/** Paarung zu einem Spiel: {first, second, leg (1 oder 2), opponent}; null ohne genau zwei K.-o.-Spiele gegen denselben Gegner. */
export function tieFor(games, game) {
  if (!isKnockoutLeg(game)) return null;
  const opponent = opponentOf(game);
  if (!opponent) return null;
  const legs = (games || [])
    .filter(g => isKnockoutLeg(g) && sameTeam(opponentOf(g), opponent))
    .sort((a, b) => (kickoff(a) ?? 0) - (kickoff(b) ?? 0));
  if (legs.length !== 2) return null;
  const leg = legs.findIndex(g => String(g.id) === String(game.id)) + 1;
  return leg ? {first: legs[0], second: legs[1], leg, opponent} : null;
}

/** Tore aus Sicht der Kadetten [eigene, gegnerische]. */
const ownView = (game, score) => (isOwn(game.home) ? [score[0], score[1]] : [score[1], score[0]]);
const validScore = s => Array.isArray(s) && s.length === 2 && s.every(v => Number.isInteger(v) && v >= 0);

/** Gesamtstand aus Sicht der Kadetten, sobald das Hinspiel ein Resultat hat.
 * liveScore: laufender Stand des Rückspiels [Heim, Gast]; ohne ihn zählt das Resultat des Rückspiels, falls vorhanden.
 * state: 'vorher' (nur Hinspiel), 'live' (Rückspiel läuft), 'final' (beide Resultate). */
export function aggregate(tie, liveScore = null) {
  if (!tie || !hasScore(tie.first)) return null;
  const [o1, p1] = ownView(tie.first, tie.first.score);
  const second = validScore(liveScore) ? liveScore : hasScore(tie.second) ? tie.second.score : null;
  const [o2, p2] = second ? ownView(tie.second, second) : [0, 0];
  const state = validScore(liveScore) ? 'live' : second ? 'final' : 'vorher';
  return {own: o1 + o2, opp: p1 + p2, diff: o1 + o2 - (p1 + p2), state};
}

const tore = n => (n === 1 ? '1 Tor' : `${n} Tore`);

/** Ein Satz zum Gesamtstand. name: Kurzname des Gegners. */
export function aggregateText(agg, name) {
  if (!agg) return '';
  const {diff, state} = agg,
    lead = Math.abs(diff);
  if (state === 'vorher')
    return diff > 0
      ? `Die Kadetten gehen mit ${tore(lead)} Vorsprung ins Rückspiel.`
      : diff < 0
        ? `Die Kadetten müssen im Rückspiel ${tore(lead)} aufholen.`
        : 'Nach dem Hinspiel ist alles offen.';
  if (state === 'live')
    return diff > 0
      ? 'Stand jetzt wären die Kadetten weiter.'
      : diff < 0
        ? `Stand jetzt wäre ${name} weiter.`
        : 'Gesamtstand im Moment ausgeglichen.';
  return diff > 0 ? 'Die Kadetten sind weiter.' : diff < 0 ? `${name} ist weiter.` : 'Gesamtstand ausgeglichen.';
}
