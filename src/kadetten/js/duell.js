// 7-Meter-Duell: fünf Würfe gegen einen (erfundenen) Torhüter. Reine Spiellogik ohne Darstellung; der Zufall ist
// austauschbar (Tests). Rekorde bleiben auf dem Gerät.
import {readJson, writeJson} from './storage.js';

export const DUELL_KEY = 'v2:app-duell';
export const SHOTS = 5;

/** Zonen des Tors aus Sicht des Werfers: oben/unten, links/Mitte/rechts. */
export const ZONES = [
  ['ol', 'oben links'],
  ['om', 'oben Mitte'],
  ['or', 'oben rechts'],
  ['ul', 'unten links'],
  ['um', 'unten Mitte'],
  ['ur', 'unten rechts']
];
const IDS = ZONES.map(([id]) => id);
export const zoneLabel = id => ZONES.find(([z]) => z === id)?.[1] || '';
export const isZone = id => IDS.includes(id);

/** Pose des Torhüters je Sprungrichtung (Bilder in assets/torhueter, Sicht des Werfers). */
export const DIVE = {ol: 'hoch-links', om: 'mitte-hoch', or: 'hoch-rechts', ul: 'tief-links', um: 'mitte-tief', ur: 'tief-rechts'};
export const POSES = ['bereit', ...Object.values(DIVE), 'parade', 'geschlagen'];
export const poseSrc = pose => `assets/torhueter/tw-${pose}.webp`;

/**
 * Wohin springt der Torhüter? Er liest den Werfer: Mit 40 % wählt er die Seite (links, Mitte, rechts), die dieser
 * bisher am häufigsten gewählt hat, sonst rät er frei. rnd() liefert Zahlen in [0, 1).
 */
export function keeperGuess(history = [], rnd = Math.random) {
  const counts = {};
  for (const shot of history) counts[shot.zone[1]] = (counts[shot.zone[1]] || 0) + 1;
  const favourite = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (favourite && rnd() < 0.4) return (rnd() < 0.5 ? 'o' : 'u') + favourite;
  return IDS[Math.min(IDS.length - 1, Math.floor(rnd() * IDS.length))];
}

/**
 * Ergebnis eines Wurfs: 'tor', 'gehalten' oder 'daneben'.
 * Hart geworfen ist schwerer zu halten, geht in die Ecken aber auch öfter daneben (12 %).
 * Richtige Ecke: platziert gehalten, hart zur Hälfte. Richtige Seite, falsche Höhe: 35 % (hart 15 %) gehalten.
 */
export function resolveShot(zone, power, guess, rnd = Math.random) {
  const hard = power === 'hart';
  if (hard && zone[1] !== 'm' && rnd() < 0.12) return 'daneben';
  if (guess === zone) return hard && rnd() < 0.5 ? 'tor' : 'gehalten';
  if (guess[1] === zone[1]) return rnd() < (hard ? 0.15 : 0.35) ? 'gehalten' : 'tor';
  return 'tor';
}

/** Ein Wurf: zieht den Sprung des Torhüters und das Ergebnis. */
export function shoot(history, zone, power = 'platziert', rnd = Math.random) {
  const guess = keeperGuess(history, rnd);
  return {zone, power: power === 'hart' ? 'hart' : 'platziert', guess, result: resolveShot(zone, power, guess, rnd)};
}

export const goals = shots => shots.filter(s => s.result === 'tor').length;

/** Stempel für das Ergebnis einer Runde. */
export function verdict(score) {
  return ['Pech gehabt', 'Ausbaufähig', 'Ausbaufähig', 'Solide', 'Nervenstark', 'Eiskalt'][Math.max(0, Math.min(5, score))];
}

/** Bisherige Runden: {rounds, goals, shots, best, streak (längste Serie von Toren), run (laufende Serie)}. */
export function duellStats(s) {
  const v = readJson(DUELL_KEY, {}, s);
  return {
    rounds: v.rounds || 0,
    goals: v.goals || 0,
    shots: v.shots || 0,
    best: v.best || 0,
    streak: v.streak || 0,
    run: v.run || 0
  };
}

/** Eine fertige Runde verbuchen; liefert die neuen Werte und ob ein neuer Bestwert erreicht wurde. */
export function recordRound(shots, s) {
  const before = duellStats(s);
  let run = before.run,
    streak = before.streak;
  for (const shot of shots) {
    run = shot.result === 'tor' ? run + 1 : 0;
    streak = Math.max(streak, run);
  }
  const score = goals(shots);
  const next = {
    rounds: before.rounds + 1,
    goals: before.goals + score,
    shots: before.shots + shots.length,
    best: Math.max(before.best, score),
    streak,
    run
  };
  writeJson(DUELL_KEY, next, s);
  return {...next, newBest: score > before.best, newStreak: streak > before.streak};
}

export const quote = stats => (stats.shots ? Math.round((stats.goals / stats.shots) * 100) : null);

/**
 * Wischen in eine Zone übersetzen. dx, dy: Weg in Pixeln (dy nach oben negativ), ms: Dauer, height: Höhe der Spielfläche.
 * Seite aus dem Winkel, Höhe aus der Länge des Wegs, Härte aus dem Tempo. null, wenn nicht deutlich nach oben gewischt.
 */
export function swipeShot(dx, dy, ms, height) {
  if (!(dy < -30) || Math.abs(dx) > Math.abs(dy) * 2) return null;
  const slope = dx / -dy;
  const side = slope < -0.22 ? 'l' : slope > 0.22 ? 'r' : 'm';
  const high = -dy > height * 0.45 ? 'o' : 'u';
  const speed = Math.hypot(dx, dy) / Math.max(ms, 1);
  return {zone: high + side, power: speed > 1.1 ? 'hart' : 'platziert'};
}
