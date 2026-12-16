// Testversion, Variante B aus dem Design-Canvas: ein dunkler Leitblock mit den wichtigsten Zahlen, der Rest flach.
// Spielvorschau: «Auf einen Blick» und aufklappbare «Details». Mein Bereich: Stand oben, danach Listen.
import {html} from '../text.js';
import {percents} from '../gewinnscore.js';
import {gsBar, gewinnWhy} from './gewinnscore.js';
import {formRow, sectionHead} from './parts.js';

const comma = v => String(v).replace('.', ',');

/** Eine Zahl im Leitblock: Wert gross, Beschriftung klein darunter. hot färbt den Wert in der Akzentfarbe. */
const fig = (value, label, hot = false) =>
  html`<span class="blick-f"><b class="num${hot ? ' hot' : ''}">${value}</b><small>${label}</small></span>`;

/**
 * Leitblock der Spielvorschau: Tabellenplätze, Sieg- oder Weiterkommenschance, Tore pro Spiel,
 * darunter der Balken des Gewinnscores und die Form der Kadetten. '' ohne Zahlen.
 * own/opp: Tabellenzeilen, ownForm: letzte Resultate (neueste zuerst), pre: Gewinnscore oder null.
 */
export function blickBlock({own, opp, ownForm = [], pre = null}) {
  const p = pre ? percents(pre) : null;
  const goals = own?.played > 0 && Number.isFinite(own.goalsFor) ? Math.round((own.goalsFor / own.played) * 10) / 10 : null;
  const figs = [
    own && opp ? fig(html`<span class="hot">${own.rank}.</span> – ${opp.rank}.`, 'Tabelle') : '',
    p ? fig(`${p[0]} %`, pre.cup ? 'Weiterkommen' : 'Siegchance', true) : '',
    goals !== null ? fig(comma(goals), 'Tore pro Spiel') : ''
  ].filter(Boolean);
  if (!figs.length) return '';
  return html`<section class="sec" aria-labelledby="g-blick"><div class="card blick">
    <h2 class="blick-k" id="g-blick">Auf einen Blick</h2>
    <div class="blick-figs">${figs}</div>
    ${p ? gsBar(p, pre.cup) : ''}
    ${ownForm.length ? html`<div class="blick-form"><span>Form Kadetten</span>${formRow(ownForm)}</div>` : ''}
  </div></section>`;
}

/** Aufklappbare Zeile: Titel, Unterzeile, Inhalt. */
const fold = (id, title, sub, body) =>
  html`<details class="more-card aktuell flat-fold" id="${id}"><summary><span><span class="t">${title}</span><span class="s">${sub}</span></span></summary>${body}</details>`;

/**
 * Flacher Abschnitt «Details» der Vorschau: Ausgangslage, Gegner-Check und die Rechnung hinter dem Gewinnscore,
 * jeweils aufklappbar. lage und check: fertiges HTML der Inhalte (oder ''), pre: Gewinnscore oder null.
 */
export function detailsBlock({lage = '', check = '', pre = null}) {
  const rows = [
    lage ? fold('g-lage', 'Ausgangslage und Form', 'Beide Teams, letzte 5 Spiele', lage) : '',
    check ? fold('g-check', 'Gegner-Check', 'Tore und Gegentore pro Spiel', check) : '',
    pre ? fold('g-score-more', 'So gerechnet', 'Wie die Siegchance entsteht', html`<div class="flat-body">${gewinnWhy(pre)}</div>`) : ''
  ].filter(Boolean);
  if (!rows.length) return '';
  return html`<section class="sec flat" aria-labelledby="g-details">${sectionHead('Details', '', '', 'g-details')}
    <div class="flat-list">${rows}</div></section>`;
}
