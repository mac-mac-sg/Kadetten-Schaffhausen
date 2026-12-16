// Wissen: Regeln, Aufstellungen und Positionen. Alles liegt in der App, nichts wird geladen oder gespeichert.
import {html} from '../text.js';
import {icon} from '../icons.js';
import {href} from '../router.js';
import {CHAPTERS, GROUPS, ARTICLES, article, chipLabel} from '../wissen/inhalt.js';
import {feldbild} from '../wissen/feld.js';
import {subBand, backLink, sectionHead, listRow, segment} from './parts.js';

const firstSentence = text => String(text).split(/(?<=[.!?])\s/)[0];
const groupTitle = a => ((GROUPS[a.chapter] || []).find(([id]) => id === a.group) || [])[1] || '';
const head = chapter => html`${subBand(backLink('Mein Bereich', href.ich()), 'Wissen', 'Handball kurz erklärt')}
    ${segment(
      CHAPTERS.map(([id, label]) => [id, label, href.wissen(id)]),
      chapter,
      'Kapitel'
    )}`;

/** Regeln: Gruppen mit Zeilen, jede Zeile öffnet einen Artikel. */
function regeln() {
  const items = ARTICLES.filter(a => a.chapter === 'regeln');
  return html`${head('regeln')}
    ${GROUPS.regeln.map(
      ([group, title]) => html`<section class="sec" aria-labelledby="${'w-' + group}">${sectionHead(title, '', '', 'w-' + group)}
      <div class="plain-list">
        ${items.filter(a => a.group === group).map(a => listRow({title: a.title, sub: firstSentence(a.short), link: href.wissen('regeln', a.id)}))}</div>
        </section>`
    )}`;
}

function related(a) {
  const list = (a.related || []).map(article).filter(Boolean);
  if (!list.length) return '';
  return html`<section class="sec" aria-labelledby="w-rel">${sectionHead('Dazu passt', '', '', 'w-rel')}
    <div class="plain-list">
      ${list.map(r => listRow({title: r.title, sub: firstSentence(r.short), link: href.wissen(r.chapter, r.id)}))}</div>
      </section>`;
}

const inApp = a =>
  a.app ? html`<section class="sec"><p class="note">${icon('news', 18)}<span><b>In der App:</b> ${a.app}</span></p></section>` : '';

/** Übersicht: Mini-Feldbilder als Karten, ein Tipp öffnet die Detailseite. */
const overview = (items, lines, label) => html`<section class="sec" aria-label="${label}">
    <div class="wk-cmp">
      ${items.map(a => html`<a class="card wk-mini" href="${href.wissen(a.chapter, a.id)}">${feldbild({...a.field, mini: true})}<b class="wk-mt">${chipLabel(a)}</b>${lines(a)}</a>`)}</div>
    </section>`;

/** Aufstellungen: Umschalter Abwehr/Angriff, darunter alle Formationen der Art als Übersicht. */
function aufstellungen(route) {
  const group = GROUPS.aufstellungen.some(([g]) => g === route.id) ? route.id : 'abwehr';
  const items = ARTICLES.filter(a => a.chapter === 'aufstellungen' && a.group === group);
  const label = GROUPS.aufstellungen.find(([g]) => g === group)[1];
  return html`${head('aufstellungen')}
    <nav class="chips" aria-label="Art">${GROUPS.aufstellungen.map(
      ([g, title]) =>
        html`<a class="chip${g === group ? ' on' : ''}" href="${href.wissen('aufstellungen', g)}"${g === group ? html` aria-current="true"` : ''}>${title}</a>`
    )}</nav>
    ${overview(
      items,
      a =>
        a.idee
          ? html`<span class="wk-ms"><i>+</i> ${firstSentence(a.staerke)}</span><span class="wk-ms"><i>−</i> ${firstSentence(a.schwaeche)}</span>`
          : html`<span class="wk-ms">${firstSentence(a.short)}</span>`,
      label
    )}`;
}

/** Detail einer Formation: grosses Feldbild, Idee, Stärke und Schwäche; zurück zur Übersicht ihrer Art. */
function formation(a) {
  return html`${subBand(backLink('Aufstellungen', href.wissen('aufstellungen', a.group)), a.title, groupTitle(a))}
    <section class="sec after-band">
      ${feldbild(a.field)}
      <p class="wk-lead">${a.short}</p>
      ${
        a.idee
          ? html`<div class="wk-three">
            <div class="card">
            <h2 class="h4 first">Idee</h2>
            <p>${a.idee}</p>
            </div>
            <div class="card">
            <h2 class="h4 first">Stärke</h2>
            <p>${a.staerke}</p>
            </div>
            <div class="card">
            <h2 class="h4 first">Schwäche</h2>
            <p>${a.schwaeche}</p>
            </div>
            </div>`
          : html`<div class="prose">${a.body.map(t => html`<p>${t}</p>`)}</div>`
      }</section>
    ${related(a)}`;
}

/** Positionen: alle Positionen als Übersicht, jede mit hervorgehobenem Spieler im Feldbild. */
function positionen() {
  return html`${head('positionen')}
    ${overview(
      ARTICLES.filter(a => a.chapter === 'positionen'),
      a => html`<span class="wk-ms">${firstSentence(a.short)}</span>`,
      'Positionen'
    )}`;
}

function artikel(a) {
  const back = (CHAPTERS.find(([id]) => id === a.chapter) || [])[1] || 'Wissen';
  return html`${subBand(backLink(back, href.wissen(a.chapter)), a.title, groupTitle(a) || back)}
    ${
      a.field
        ? html`<section class="sec after-band">
      ${feldbild(a.field)}</section>`
        : ''
    }<section class="sec${a.field ? '' : ' after-band'}">
      <p class="wk-lead">${a.short}</p>
      <div class="prose">
      ${a.body.map(t => html`<p>${t}</p>`)}</div>
      </section>
    ${inApp(a)}${related(a)}`;
}

export function renderWissen({route}) {
  const a = route.id ? article(route.id) : null;
  if (route.chapter === 'aufstellungen') return a?.chapter === 'aufstellungen' ? formation(a) : aufstellungen(route);
  if (route.chapter === 'positionen') return a?.chapter === 'positionen' ? artikel(a) : positionen();
  return a && a.chapter === 'regeln' ? artikel(a) : regeln();
}
