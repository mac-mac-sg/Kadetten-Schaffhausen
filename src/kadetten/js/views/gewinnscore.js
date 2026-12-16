// Karte «Kadetten-Gewinnscore» für Vorschau und Live-Reiter der Spielseite.
import {html} from '../text.js';
import {OWN_TEAM, form, standings, shortTeam} from '../logic.js';
import {sameTeam, isOwn} from '../match.js';
import {gewinnscore, liveScore, percents, isScored, MODEL} from '../gewinnscore.js';
import {sectionHead} from './parts.js';

const signed = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + String(Math.abs(Math.round(v * 10) / 10)).replace('.', ',');
const points = list => (list || []).slice(0, 5).reduce((a, x) => a + (x === 'S' ? 2 : x === 'U' ? 1 : 0), 0);

/** Gewinnscore vor dem Spiel aus den geladenen Daten; null ohne Grundlage. */
export function preScore({game, data, oppForm}) {
  if (!isScored(game)) return null;
  const table = standings(data?.tables?.QHL);
  const opponent = isOwn(game.home) ? game.away : game.home;
  const own = table.find(r => r.team === OWN_TEAM || isOwn(r.team)),
    opp = table.find(r => sameTeam(r.team, opponent));
  const ownForm = form(
    (data?.games || []).filter(g => String(g.id) !== String(game.id)),
    OWN_TEAM,
    5,
    'QHL'
  );
  const score = gewinnscore({game, own, opp, ownForm, oppForm: oppForm || []});
  return score && {...score, opponent, ownForm, oppForm: oppForm || []};
}

export const gsBar = (p, cup) =>
  html`<span class="gs-bar" role="img" aria-label="${cup ? `Weiterkommen ${p[0]} %, Ausscheiden ${p[2]} %` : `Sieg ${p[0]} %, Unentschieden ${p[1]} %, Niederlage ${p[2]} %`}"><i class="w" data-style="${'flex:' + p[0]}"></i>${
    cup ? '' : html`<i class="d" data-style="${'flex:' + p[1]}"></i>`
  }<i class="l" data-style="${'flex:' + p[2]}"></i></span>
  <span class="gs-leg" aria-hidden="true">${
    cup
      ? html`<span>Weiterkommen ${p[0]} %</span><span>Ausscheiden ${p[2]} %</span>`
      : html`<span>Sieg ${p[0]} %</span><span>Remis ${p[1]} %</span><span>Niederlage ${p[2]} %</span>`
  }</span>`;

/** Begründung des Gewinnscores (Faktoren und Hinweis zur Rechnung). Für «So gerechnet» in Karte und Leitblock. */
export function gewinnWhy(score) {
  const opp = shortTeam(score.opponent);
  return html`<dl class="gs-why">
        <div><dt>Heimvorteil</dt><dd>${score.home > 0 ? 'Kadetten' : opp} +${String(Math.abs(score.home)).replace('.', ',')} Tore</dd></div>
        <div><dt>Stärke (Tordifferenz je Spiel)</dt><dd class="num">${signed(score.strength[0])} zu ${signed(score.strength[1])}</dd></div>
        ${
          score.ownForm.length >= 3 && score.oppForm.length >= 3
            ? html`<div><dt>Form (Punkte aus 5 Spielen)</dt><dd class="num">${points(score.ownForm)} zu ${points(score.oppForm)}</dd></div>`
            : ''
        }
        <div><dt>Erwartet</dt><dd class="num">Kadetten ${signed(score.margin)} Tore</dd></div>
      </dl>
      ${
        score.cup
          ? html`<p class="fine">Gerechnet aus der QHL-Tabelle, Vorsaison, Form und Heimvorteil (im Cup ${String(MODEL.cupHome).replace('.', ',')} Tore). Im Cup gibt es kein Remis: Gleichstand nach 60 Minuten geht in die Verlängerung, diese Chance ist je zur Hälfte auf Weiterkommen und Ausscheiden verteilt. Nur bei Spielen zwischen zwei QHL-Teams. Aus 31 solchen Cup-Spielen 2022 bis 2025 hatte der Favorit in 3 von 4 Fällen recht (24 von 31). Verletzungen und Aufstellung kennt die Rechnung nicht.</p>`
          : html`<p class="fine">Gerechnet aus Tabelle, Vorsaison, Form und Heimvorteil. In der Saison 2025/26 lag der Favorit so in 3 von 4 Spielen richtig. Verletzungen und Aufstellung kennt die Rechnung nicht.</p>`
      }`;
}

/** Vorschau: Siegchance, Balken und die Gründe dahinter. */
export function gewinnCard(score) {
  if (!score) return '';
  const p = percents(score);
  return html`<section class="sec" aria-labelledby="g-score">${sectionHead('Kadetten-Gewinnscore', '', '', 'g-score')}
    <div class="card gscore">
      <p class="gs-big"><b class="num">${p[0]} %</b><span>${score.cup ? 'Weiterkommen' : 'Siegchance'}</span></p>
      ${gsBar(p, score.cup)}
      <details class="more-card gs-more" id="g-score-more"><summary>So gerechnet</summary>
      ${gewinnWhy(score)}
      </details>
    </div></section>`;
}

/** Live-Reiter: Siegchance aus Spielstand und Restzeit, mit Veränderung seit Anpfiff. */
export function gewinnLive(pre, match, game) {
  const now = liveScore(pre, match, game);
  if (!now) return '';
  const p = percents(now),
    start = percents(pre)[0],
    delta = p[0] - start;
  return html`<section class="sec" aria-labelledby="g-score">${sectionHead('Gewinnscore live', '', '', 'g-score')}
    <div class="card gscore">
      <p class="gs-big"><b class="num">${p[0]} %</b><span>${now.cup ? 'Weiterkommen' : 'Siegchance'}</span>${
        delta ? html`<em class="${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '▲' : '▼'} ${Math.abs(delta)} seit Anpfiff</em>` : ''
      }</p>
      ${gsBar(p, now.cup)}
      <p class="fine">Vor dem Spiel ${start} %. Der Vorsprung zählt voll, die Erwartung nur noch für die Restzeit.</p>
    </div></section>`;
}
