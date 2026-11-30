// 7-Meter-Duell (#/duell): Spielfläche mit Tor, Torhüter (erfundene KI-Figur) und Ball, danach das Ergebnis der Runde.
// Zustand in ui.duell (controllers/duell.js); Logik in duell.js.
import {html} from '../text.js';
import {icon} from '../icons.js';
import {href} from '../router.js';
import {SHOTS, ZONES, DIVE, POSES, poseSrc, zoneLabel, goals, verdict, duellStats, quote} from '../duell.js';
import {subBand, backLink} from './parts.js';

const RESULT = {tor: 'Tor!', gehalten: 'Gehalten', daneben: 'Daneben'};

/** Ein Strich je Wurf: orange Tor, grau gehalten oder daneben, leer noch offen. */
const shotDots = shots =>
  html`<span class="qdots duell-dots" aria-hidden="true">${Array.from({length: SHOTS}, (_, i) =>
    shots[i] ? html`<i class="${shots[i].result === 'tor' ? 'on' : 'miss'}"></i>` : html`<i></i>`
  )}</span>`;

export const shotText = shot =>
  shot.result === 'tor'
    ? `Tor ${zoneLabel(shot.zone)}${shot.power === 'hart' ? ', hart' : ''}.`
    : shot.result === 'gehalten'
      ? `Gehalten. Der Torhüter war ${shot.guess === shot.zone ? 'in der Ecke' : 'auf der richtigen Seite'}.`
      : 'Daneben, am Pfosten vorbei.';

/** Bilder des Torhüters: alle Posen liegen übereinander (vorgeladen), sichtbar sind Grundstellung oder Sprung und Reaktion. */
function keeper(shot) {
  const dive = shot ? DIVE[shot.guess] : null,
    react = shot ? (shot.result === 'tor' ? 'geschlagen' : 'parade') : 'bereit';
  return POSES.map(pose => {
    const cls = !shot
      ? pose === 'bereit'
        ? 'show'
        : ''
      : pose === 'bereit'
        ? 'out'
        : pose === dive
          ? 'dive'
          : pose === react
            ? 'react'
            : '';
    return html`<img class="tw${cls ? ' ' + cls : ''}" src="${poseSrc(pose)}" alt="" decoding="async">`;
  });
}

function pitch(d) {
  const shot = d.current;
  const label = shot ? `Torhüter springt ${zoneLabel(shot.guess)}. ${RESULT[shot.result]}` : 'Torhüter in Grundstellung. Wähle eine Ecke.';
  return html`<div class="duell-pitch${d.anim ? ' play' : ''}" data-duell-pitch role="group" aria-label="Spielfläche">
    <div class="duell-frame">
      <div class="duell-net" aria-hidden="true"></div>
      <div class="duell-kp" role="img" aria-label="${label}">${keeper(shot)}</div>
      <div class="duell-posts" aria-hidden="true"></div>
      <div class="duell-zones">${ZONES.map(
        ([id, text]) =>
          html`<button type="button" class="duell-zone" data-duell-zone="${id}" aria-label="${`Wurf ${text}`}"${shot ? html` disabled` : ''}></button>`
      )}</div>
      <span class="duell-ball${shot ? ' z-' + shot.zone + ' ' + shot.result + (shot.result === 'daneben' ? ' out' : '') : ''}" aria-hidden="true"></span>
      ${shot ? html`<b class="duell-stamp ${shot.result}" aria-hidden="true">${RESULT[shot.result]}</b>` : ''}
    </div>
  </div>`;
}

/** Mini-Tor mit den Würfen der Runde (Nummer, orange = Tor). */
function shotMap(shots) {
  return html`<div class="duell-map" role="img" aria-label="${shots.map((s, i) => `Wurf ${i + 1} ${zoneLabel(s.zone)}: ${RESULT[s.result]}`).join('. ')}">${shots.map(
    (s, i) => html`<span class="duell-mark z-${s.zone} ${s.result} n${i}" aria-hidden="true">${i + 1}</span>`
  )}</div>`;
}

function result(d) {
  const score = goals(d.shots),
    stats = d.record || duellStats();
  const share = `7-Meter-Duell in der Kadetten-App: ${score} von ${SHOTS} verwandelt. «${verdict(score)}»`;
  return html`<section class="sec" aria-labelledby="d-res">
    <div class="card duell-result">
      <h2 class="sr" id="d-res">Ergebnis</h2>
      <span class="duell-k">7-Meter-Duell</span>
      <b class="duell-score num">${score}/${SHOTS}</b>
      <b class="duell-verdict">${verdict(score)}</b>
      ${d.record?.newBest && d.record.rounds > 1 ? html`<span class="duell-new">Neuer Bestwert</span>` : ''}
      ${shotMap(d.shots)}
      <div class="kn-row duell-kn">
        <span class="card kn"><span class="v num">${stats.best}/${SHOTS}</span><span class="k">Bestwert</span></span>
        <span class="card kn"><span class="v num">${stats.streak}</span><span class="k">Tore in Serie</span></span>
        <span class="card kn"><span class="v num">${quote(stats) === null ? '–' : quote(stats) + ' %'}</span><span class="k">Trefferquote</span></span>
      </div>
      <div class="acts single"><button class="btn pri" type="button" data-duell="neu">Nochmals</button><button class="btn" type="button" data-share="${share}">${icon('share')}Ergebnis teilen</button></div>
    </div></section>`;
}

export function renderDuell({ui}) {
  if (ui.simulator) {
    const {results} = ui.simulator,
      done = results.length === SHOTS;
    return html`${subBand(backLink('Einstellungen', href.einstellungen()), '7-Meter-Simulator', done ? 'Runde vorbei' : `Wurf ${results.length + 1} von ${SHOTS}`)}
    <section class="sec duell"><div class="duell-head"><h2 class="h3">${done ? 'Ergebnis' : 'Deine Würfe'}</h2>${shotDots(results.map(r => ({result: r === 'Tor' ? 'tor' : 'miss'})))}<b class="duell-goals num">${results.filter(r => r === 'Tor').length}/5</b></div>
    ${
      done
        ? html`<p>${results.join(' · ')}</p><button class="btn pri" data-simulator="start">Nochmals werfen</button>`
        : html`<canvas class="simulator-court" data-simulator-court tabindex="0" aria-label="Siebenmeter werfen" aria-describedby="sim-help"></canvas>
    <p role="status" class="duell-status">${results.length ? 'Letzter Wurf · ' + results.at(-1) : 'Bereit zum Wurf'}</p>
    <p class="fine" id="sim-help">Vom unteren Spielfeld nach vorne wischen. Ein längerer Wisch zielt höher. Beim Loslassen wirfst du. Mit Tastatur über die Pfeiltasten zielen und mit Enter werfen.</p>`
    }
    <button class="btn" data-simulator="exit">Zum klassischen Duell</button></section>`;
  }
  const d = ui.duell || {shots: []};
  const n = d.shots.length,
    shot = d.current;
  if (d.done)
    return html`${subBand(backLink('Einstellungen', href.einstellungen()), '7-Meter-Duell', 'Runde vorbei')}${result(d)}
    <section class="sec"><p class="fine">Der Torhüter ist eine erfundene, KI-generierte Figur. Rekorde bleiben auf diesem Gerät.</p></section>`;
  const last = shot || d.shots.at(-1);
  return html`${subBand(backLink('Einstellungen', href.einstellungen()), '7-Meter-Duell', `Wurf ${Math.min(n + (shot ? 0 : 1), SHOTS)} von ${SHOTS}`)}
    <section class="sec duell" aria-labelledby="d-spiel">
      <div class="duell-head"><h2 class="h3" id="d-spiel">Du gegen den Torhüter</h2>${shotDots(d.shots)}<b class="duell-goals num" aria-label="${`${goals(d.shots)} Tore`}">${goals(d.shots)}</b></div>
      ${pitch(d)}
      <p class="duell-status" role="status">${shot ? shotText(shot) : last ? 'Letzter Wurf: ' + shotText(last) : 'Wische vom Ball in eine Ecke oder tippe ins Tor.'}</p>
      ${
        shot
          ? html`<div class="acts single"><button class="btn pri" type="button" data-duell="weiter">${n >= SHOTS ? 'Zum Ergebnis' : 'Nächster Wurf'}</button></div>`
          : html`<p class="fine">Wischen: Richtung wählt die Ecke, ein langer Wisch geht hoch, ein schneller ist hart (schwerer zu halten, aber öfter daneben). Tippen wirft platziert.</p>`
      }
    ${!shot ? html`<button class="btn" data-simulator="start">Simulator ausprobieren</button>` : ''}
    </section>`;
}
