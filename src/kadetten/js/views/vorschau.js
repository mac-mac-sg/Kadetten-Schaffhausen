// Bausteine der Spielvorschau: Aufmacher, «Worum geht es?» im Cup und Anreise zu Auswärtsspielen (Logik in js/vorschau.js).
import {html, raw, escapeHtml} from '../text.js';
import {icon} from '../icons.js';
import {sectionHead, kpis, venueInfo} from './parts.js';

/** Aufmacher: Schlagzeile als Satz mit drei Fakten als schräge Marken. */
export function leadBlock(story) {
  if (!story) return '';
  return html`<section class="sec first lead-sec" aria-labelledby="g-lead">${story.kicker === 'Vorschau' ? '' : html`<p class="lead-k">${story.kicker}</p>`}
    <h2 class="lead-h" id="g-lead">${story.headline}</h2>
    ${story.facts.length ? html`<ul class="lead-facts" aria-label="Fakten">${story.facts.map(f => html`<li class="lead-fact${f.hot ? ' hot' : ''}">${f.text}</li>`)}</ul>` : ''}</section>`;
}

/** Einsatz je Final4-Stufe (game.cupStage). */
const STAKES = {
  halbfinal: [
    ['Weiter', 'Sieg', 'in den Cupfinal'],
    ['Platz 3', 'Niederlage', 'Spiel um Platz 3']
  ],
  final: [
    ['Cupsieg', 'Sieg', 'der Pokal'],
    ['Platz 2', 'Niederlage', 'Final verloren']
  ],
  platz3: [
    ['Platz 3', 'Sieg', 'im Cup'],
    ['Platz 4', 'Niederlage', 'im Cup']
  ]
};
/** «Worum geht es?» im Schweizer Cup: Weiter oder Aus, im Final4 Final, Pokal oder Platz 3, kein Remis. */
export function cupStakes(game) {
  if (game?.cupStage === 'final4') return '';
  return html`<section class="sec" aria-labelledby="g-stake">${sectionHead('Worum geht es?', '', '', 'g-stake')}
    ${kpis(
      STAKES[game?.cupStage] || [
        ['Weiter', 'Sieg', 'in die nächste Runde'],
        ['Aus', 'Niederlage', 'Cup beendet']
      ]
    )}
    <p class="fine pad-top">Kein Remis: Gleichstand nach 60 Minuten geht in die Verlängerung.</p></section>`;
}

/** Anreise zu einem Auswärtsspiel: Halle, Route planen (Auto) und ÖV-Verbindung in der Karten-App. */
export function anreiseBlock(travel) {
  if (!travel) return '';
  return html`<section class="sec" aria-labelledby="g-anreise">${sectionHead('Anreise', '', '', 'g-anreise')}
    <div class="card anr">
      <p class="anr-t"><b>${travel.name}</b>${travel.place ? html`<span>${travel.place}</span>` : ''}</p>
      <div class="anr-b">
        <a class="btn pri" href="${travel.route}" target="_blank" rel="noopener noreferrer">${icon('ext')}Route planen</a>
        <a class="btn" href="${travel.transit}" target="_blank" rel="noopener noreferrer">${icon('ext')}ÖV-Verbindung</a>
      </div>
      <p class="fine">Fahrzeit und Verbindung zeigt die Karten-App. Die App rechnet nicht selbst.</p>
    </div></section>`;
}

// Umrisse der Karten (vereinfacht, eigene Vektoren): Schweiz mit 140 px je Grad, Europa mit 17 px; Ausschnitte wie in js/reise.js.
// Der Europa-Umriss reicht bis Skandinavien; der nördliche Ausschnitt verschiebt ihn um route.view.oy nach unten.
const CH_OUTLINE =
  'M161 55L181 55L220 46L239 38L253 21L272 25L277 35L312 41L342 66L349 95L346 126L380 150L401 154L436 151L434 186L404 241L349 231L325 203L298 267L291 297L282 277L267 259L243 238L203 245L186 280L121 291L93 284L86 259L86 221L24 252L10 255L33 217L24 189L57 154L91 119L100 98L105 84L105 63Z';
const EU_OUTLINE =
  'M-70 264L-74 233L-67 180L-72 160L14 155L21 110L-19 70L17 65L37 48L53 27L73 19L87 -7L116 -17L134 -26L132 -49L148 -78L157 -60L161 -32L197 -26L249 -39L278 -48L284 -85L319 -99L359 -119L394 -128L394 119L379 131L366 144L357 178L340 196L313 201L301 206L301 246L296 272L284 267L278 243L261 207L260 182L249 170L226 153L209 133L197 122L192 116L177 122L179 139L192 151L202 175L220 180L249 207L234 224L227 240L217 246L219 219L216 211L197 199L180 184L157 162L145 143L128 146L110 160L90 155L72 158L71 172L46 192L31 223L27 252L9 269L-27 280L-38 269L-51 260ZM-29 42L51 22L54 -5L32 -27L14 -56L12 -85L-6 -104L-29 -102L-35 -68L-23 -42L-2 -37L-20 -14L-14 2L-26 14L0 20ZM128 -95L116 -93L100 -109L93 -134L93 -155L107 -170L133 -184L151 -195L174 -238L278 -238L290 -224L282 -204L261 -187L239 -170L234 -144L249 -133L254 -117L232 -102L226 -85L220 -63L199 -49L184 -53L180 -68L173 -88L165 -110L158 -126L153 -110L145 -109ZM330 -212L319 -204L296 -187L283 -170L283 -144L293 -129L325 -131L354 -136L383 -138L400 -144L400 -238L330 -238Z';
const reduceMotion = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** «Die Reise»: Karte, Spielort (Halle mit Foto, Ort), Distanz und Knöpfe in einer Kachel.
 * Schweiz hell mit Umriss, Europa dunkel als Punktkarte; Linie und Punkt laufen in Schleife.
 * Knöpfe: Route und ÖV, wo die Anreise bekannt ist (travel), sonst «In Karten öffnen». */
export function reiseBlock(route, {game, travel} = {}) {
  const venue = venueInfo(game?.venue);
  if (!route || !venue) return '';
  const {kind, view, from, to, path, name, km} = route,
    still = reduceMotion(),
    label = `Karte: Reise von Schaffhausen nach ${name}, ${km} Kilometer Luftlinie`;
  const move = still
    ? ''
    : `<animate attributeName="stroke-dashoffset" values="1;0;0;1" keyTimes="0;.55;.9;1" dur="5s" repeatCount="indefinite"/>`;
  const dot = still
    ? ''
    : `<circle class="rz-dot" r="6"><animateMotion dur="5s" repeatCount="indefinite" keyPoints="0;1;1;0" keyTimes="0;.55;.9;1" calcMode="linear"><mpath href="#rz-route"/></animateMotion></circle>`;
  const ground =
    kind === 'ch'
      ? `<path class="rz-land" d="${CH_OUTLINE}"/>`
      : `<defs><pattern id="rz-dots" width="8" height="8" patternUnits="userSpaceOnUse"><circle class="rz-pt" cx="4" cy="4" r="1.7"/></pattern><clipPath id="rz-clip"><path d="${EU_OUTLINE}"${view.oy ? ` transform="translate(0 ${view.oy})"` : ''}/></clipPath></defs><rect class="rz-grid" width="${view.w}" height="${view.h}" fill="url(#rz-dots)" clip-path="url(#rz-clip)"/>`;
  const svg = raw(`<svg class="rz-map" viewBox="0 0 ${view.w} ${view.h}" role="img" aria-label="${escapeHtml(label)}">${ground}
    <path id="rz-route" class="rz-base" d="${path}"/>
    <path class="rz-line" d="${path}" pathLength="1" ${still ? '' : 'stroke-dashoffset="1"'}>${move}</path>${dot}
    <circle class="rz-home" cx="${from.x}" cy="${from.y}" r="8"/><circle class="rz-away" cx="${to.x}" cy="${to.y}" r="8"/>
    <text class="rz-name" x="${from.x - 14}" y="${from.y - 12}" text-anchor="end">Schaffhausen</text>
    <text class="rz-name" x="${to.x + (kind === 'ch' ? 15 : 0)}" y="${to.y + (kind === 'ch' ? 24 : 29)}" text-anchor="${kind === 'ch' ? 'start' : 'middle'}">${escapeHtml(name)}</text>
  </svg>`);
  const actions = travel
    ? html`<a class="btn pri" href="${travel.route}" target="_blank" rel="noopener noreferrer">${icon('ext')}Route planen</a>
        <a class="btn" href="${travel.transit}" target="_blank" rel="noopener noreferrer">${icon('ext')}ÖV-Verbindung</a>`
    : html`<a class="btn pri" href="${venue.url}" target="_blank" rel="noopener noreferrer">${icon('ext')}In Karten öffnen</a>`;
  return html`<section class="sec" aria-labelledby="g-reise">${sectionHead('Die Reise', '', '', 'g-reise')}
    <div class="card reise ${kind}">${svg}
      <div class="rz-ort">${
        venue.image
          ? html`<img class="ort-img" src="${venue.image}" alt="" width="96" height="72" loading="lazy" decoding="async">`
          : html`<span class="lead">${icon('pin')}</span>`
      }<span class="rz-t"><b>${venue.name}</b>${venue.place ? html`<span>${venue.place}</span>` : ''}</span>
        <span class="rz-km num">${km}<small>km</small><em>Luftlinie</em></span></div>
      <div class="rz-act">${actions}</div>
    </div></section>`;
}
