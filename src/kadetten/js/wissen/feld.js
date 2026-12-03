// Feldbild: Spielfeldhälfte von oben als SVG aus Daten (Spieler als Figuren, Wege, Ball). Keine Bilder, keine style-Attribute.
// Standbilder für Positionen und Formationen; mini für die Übersichtskarten.
import {html} from '../text.js';

/** Tormitte: Angreifer blicken dorthin. */
const GOAL = [110, 9];

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const num = n => Math.round(n * 10) / 10;

/** Pfeil von a nach b, an beiden Enden etwas gekürzt, damit er nicht unter den Spielern verschwindet. */
export function arrowPath([x1, y1], [x2, y2], {startGap = 9, endGap = 9} = {}) {
  const dx = x2 - x1,
    dy = y2 - y1,
    length = Math.hypot(dx, dy);
  if (length < startGap + endGap + 4) return '';
  const ux = dx / length,
    uy = dy / length;
  const sx = x1 + ux * startGap,
    sy = y1 + uy * startGap,
    ex = x2 - ux * endGap,
    ey = y2 - uy * endGap;
  const hx = ex - ux * 6,
    hy = ey - uy * 6;
  return `M${num(sx)} ${num(sy)}L${num(ex)} ${num(ey)}M${num(hx - uy * 3.4)} ${num(hy + ux * 3.4)}L${num(ex)} ${num(ey)}L${num(hx + uy * 3.4)} ${num(hy - ux * 3.4)}`;
}

// Hallenboden mit feinen Streifen, getöntem Torraum, Tor mit Netz und den Linien (6 m, 9 m gestrichelt, 7-m-Marke).
const STRIPES = [22, 66, 110, 154, 198];
const NET = 'M94 4.5h32M94 7h32' + [98, 102, 106, 110, 114, 118, 122].map(x => `M${x} 2v7`).join('');
const court = html`${STRIPES.map(x => html`<rect class="fb-stripe" x="${x}" y="0" width="22" height="150"/>`)}
    <path class="fb-area" d="M52 10A58 58 0 0 0 168 10Z"/>
    <path class="fb-net" d="${NET}"/>
    <rect class="fb-goal" x="94" y="2" width="32" height="7"/>
    <line class="fb-line" x1="4" y1="10" x2="216" y2="10"/>
    <path class="fb-line fb-6m" d="M52 10A58 58 0 0 0 168 10"/>
    <path class="fb-line fb-9m" d="M22 10A88 88 0 0 0 198 10"/>
    <line class="fb-line fb-7m" x1="104" y1="78" x2="116" y2="78"/>`;

/** Blickrichtung in Grad (0 = nach oben): Angreifer zum Tor, Verteidiger vom Tor weg. */
const facing = (p, tx, ty) => Math.round((Math.atan2(tx - p.x, -(ty - p.y)) * 180) / Math.PI);
const staticAngle = p => (p.team === 'd' ? facing(p, 110, 150) : facing(p, GOAL[0], GOAL[1]));

const body = html`<ellipse class="fb-sh" rx="9.2" ry="5.8"/><path class="fb-nose" d="M-2.2 -8.2L0 -11.4L2.2 -8.2Z"/>`;
const figure = (p, angle, extra = '') =>
  html`<g class="fb-p fb-${p.team}${p.ghost ? ' fb-ghost' : ''}${p.hl ? ' fb-hl' : ''}${extra}" data-l="${p.l}" transform="translate(${num(p.x)} ${num(p.y)})">
    <ellipse class="fb-shadow" cx="1.5" cy="2.5" rx="9.5" ry="5.6"/>
    <g class="fb-body" transform="rotate(${angle})">
    ${body}</g>
    <text y="3">${p.l}</text></g>`;
const mark = m => {
  const w = 8 + String(m.l).length * 5.4;
  return html`<g class="fb-mark">
    <rect x="${num(m.x - w / 2)}" y="${num(m.y - 6.5)}" width="${num(w)}" height="13" rx="6.5"/>
    <text x="${num(m.x)}" y="${num(m.y + 3.2)}" text-anchor="middle">${m.l}</text></g>`;
};
const attrsFor = (label, mini) => (mini ? html`aria-hidden="true"` : html`role="img" aria-label="${label}"`);

/** Standbild. players: [{l, x, y, team: 'a'|'d', ghost?, hl?}], marks: [{l, x, y}], moves: [{k: 'run'|'pass'|'shot', from, to}], ball: Beschriftung des Ballführenden. */
export function feldbild({label, players = [], marks = [], moves = [], ball = null, mini = false}) {
  const holder = ball ? players.find(p => p.l === ball && p.team === 'a') : null;
  return html`<figure class="fb${mini ? ' mini' : ''}"><svg viewBox="0 0 220 150" ${attrsFor(label, mini)} focusable="false">
    ${court}
    ${moves.map(m => html`<path class="fb-m fb-${m.k}" d="${arrowPath(m.from, m.to, {endGap: m.k === 'shot' ? 1 : 9})}"/>`)}
    ${marks.map(mark)}
    ${players.map(p => figure(p, staticAngle(p)))}
    ${holder ? html`<circle class="fb-ball" cx="${num(clamp(holder.x + 8, 8, 212))}" cy="${num(holder.y - 8)}" r="3.6"/>` : ''}
  </svg></figure>`;
}
