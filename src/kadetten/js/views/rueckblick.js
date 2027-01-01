// Saisonrückblick «Deine Saison» (#/rueckblick): Vollbild-Karten wie eine Geschichte. Tippen rechts weiter, links zurück,
// Pfeiltasten und Wischen ebenso. Keine Navigation, Schliessen führt zu «Mein Bereich».
import {html} from '../text.js';
import {icon} from '../icons.js';
import {href} from '../router.js';
import {myGames, tips} from '../personal.js';
import {liveSeen} from '../sammeln.js';
import {quizAnswers} from '../quiz.js';
import {recap, seasonOver, winterBreak} from '../rueckblick.js';
import {loading, playerPhoto} from './parts.js';
import {shortDate, shortTeam} from '../logic.js';
import {storyPoster, storyShell, storyState} from './story.js';

const word = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const CUP_TITLE = {sieger: 'Cup\u00adsieger.', final: 'Im Final.', platz3: 'Platz 3.', platz4: 'Platz 4.'};
const OUTCOME = {S: 'Sieg', U: 'Unentschieden', N: 'Niederlage'};

export function recapInput(state, now) {
  return {data: state.data, now, visited: myGames(), tips: tips(), live: liveSeen(), answers: quizAnswers()};
}

/** Kennzahlen für das Teilen-Bild: zuerst die Saison der Kadetten, dann das Persönliche. */
export function recapTiles(r) {
  const by = id => r.slides.find(s => s.id === id);
  const bilanz = by('bilanz'),
    tore = by('tore'),
    team = by('team'),
    serien = by('serien'),
    fan = by('fan'),
    heimtore = by('heimtore'),
    pokal = by('pokal') && ['Cupsieger', `Mobiliar-Cup ${r.season}`];
  if (r.half)
    return [
      pokal,
      fan && fan.visits && [fan.visits, fan.visits === 1 ? 'Spiel in der Halle' : 'Spiele in der Halle'],
      heimtore && heimtore.seen && [heimtore.seen, 'Tore live gesehen'],
      fan && fan.points !== null && [fan.points, 'Tipp-Punkte'],
      fan && fan.have && [fan.have, 'Sammelkarten'],
      bilanz && [`${bilanz.record.S}-${bilanz.record.U}-${bilanz.record.N}`, 'Bilanz (S-U-N)'],
      team && team.rank && [team.rank + '.', 'Rang zur Winterpause'],
      tore && [tore.goalsFor, 'Tore der Kadetten']
    ]
      .filter(Boolean)
      .slice(0, 4);
  return [
    pokal,
    bilanz && [bilanz.games, 'Pflichtspiele'],
    bilanz && [`${bilanz.record.S}-${bilanz.record.U}-${bilanz.record.N}`, 'Bilanz (S-U-N)'],
    tore && [tore.goalsFor, 'Tore der Kadetten'],
    serien && [serien.len, 'Siege in Folge'],
    team && team.rank && [team.rank + '.', 'Rang der Kadetten'],
    fan && fan.visits && [fan.visits, fan.visits === 1 ? 'Spiel in der Halle' : 'Spiele in der Halle'],
    fan && fan.points !== null && [fan.points, 'Tipp-Punkte']
  ]
    .filter(Boolean)
    .slice(0, 6);
}

/** Rangkurve: Runde nach rechts, Rang 1 oben. */
function curve(ranks, teams) {
  if (ranks.length < 2) return '';
  const maxX = Math.max(...ranks.map(r => r[0])),
    maxY = Math.max(teams || 0, ...ranks.map(r => r[1]));
  const pts = ranks
    .map(([x, y]) => `${Math.round((x / maxX) * 252) + 2},${Math.round(((y - 1) / Math.max(1, maxY - 1)) * 110) + 6}`)
    .join(' ');
  return html`<svg class="rb-curve" viewBox="0 0 256 122" aria-hidden="true"><polyline class="rb-draw" pathLength="1" points="${pts}"/><circle cx="${pts.split(' ').at(-1).split(',')[0]}" cy="${pts.split(' ').at(-1).split(',')[1]}" r="6"/></svg>`;
}

/** Zahl, die beim Einblenden hochzählt (CSS, kein Skript); ohne Bewegung steht sie fertig da. */
const count = n => html`<span class="rb-cnt" data-style="--to:${n}"></span>`;
const bar = (p, i = 0, cls = '') =>
  html`<i class="rb-bar${cls}" data-style="--p:${Math.max(0, Math.min(100, Math.round(p)))};--i:${i}"></i>`;

/** Datum am Satzende: «05.12.» bringt seinen Punkt schon mit. */
const dateEnd = date => shortDate(date, false).replace(/\.$/, '');
const won = s => s.score[s.ownHome ? 0 : 1] > s.score[s.ownHome ? 1 : 0];
const ARENA = storyPoster('assets/bbc-arena.webp');
const BURST = html`<i class="rb-burst" aria-hidden="true"></i><i class="rb-confetti" aria-hidden="true"></i>`;

/**
 * Farbfolge: Orange nur für die Höhepunkte (Auftakt, Cupsieg, gewonnenes Spiel der Saison, Fan-Typ), die Statistik dazwischen
 * wechselt ruhig zwischen Tinte und Papier. Cupweg und Torjäger (Bild oben) sind immer dunkel.
 */
export function recapThemes(slides) {
  const fixed = s => {
    if (['intro', 'pokal', 'fan'].includes(s.id)) return 'or';
    if (s.id === 'spiel') return won(s) ? 'or' : 'bk';
    return ['cupweg', 'torjaeger'].includes(s.id) ? 'bk' : null;
  };
  const out = [];
  slides.forEach((s, i) => out.push(fixed(s) || (out[i - 1] === 'bk' || (slides[i + 1] && fixed(slides[i + 1]) === 'bk') ? 'cr' : 'bk')));
  return out;
}

function slide(s) {
  switch (s.id) {
    case 'intro':
      if (s.half)
        return html`${ARENA}<p class="rb-k">Hinrunde ${s.season}</p><div class="rb-body"><h1 class="rb-big xl">Deine<br>Halbzeit.</h1>
        <p>Das erste halbe Jahr Kadetten, und du warst dabei. Zeit für deinen Rückblick.</p>${s.trophy ? html`<span class="rb-tag">Mit Pokal in die Pause.</span>` : ''}</div><p class="rb-hint">Tippen für weiter</p>`;
      return html`${ARENA}<p class="rb-k">Saison ${s.season}</p><div class="rb-body"><h1 class="rb-big xl">Dein<br>Kadetten-<br>Jahr.</h1>
        <p>Was die Kadetten gespielt, getroffen und erreicht haben.</p>${s.trophy ? html`<span class="rb-tag">Cupsieger ${s.season}</span>` : ''}</div><p class="rb-hint">Tippen für weiter</p>`;
    case 'bilanz': {
      const total = s.games || 1;
      return html`<p class="rb-k">Die Bilanz</p><div class="rb-body"><p class="rb-big xxl">${count(s.games)}</p>
        <p class="rb-lead">Pflichtspiele ${s.half ? 'in der Hinrunde' : 'in dieser Saison'}</p>
        <div class="rb-low"><div class="rb-wld" role="img" aria-label="${`${s.record.S} Siege, ${s.record.U} Unentschieden, ${s.record.N} Niederlagen`}">
          <span class="s" data-style="flex:${s.record.S}"></span><span class="u" data-style="flex:${s.record.U}"></span><span class="n" data-style="flex:${s.record.N}"></span></div>
        <div class="rb-leg"><span>${word(s.record.S, 'Sieg', 'Siege')}</span><span>${word(s.record.U, 'Remis', 'Remis')}</span><span>${word(s.record.N, 'Niederlage', 'Niederlagen')}</span></div>
        ${s.quote !== null ? html`<p class="fine">${s.quote} % Siegquote über alle Wettbewerbe, ${total} Spiele.</p>` : ''}</div></div>`;
    }
    case 'pokal':
      return html`${BURST}<p class="rb-k">Mobiliar-Cup ${s.season}</p><div class="rb-body rb-win">
        <h2 class="rb-big lg">Cup&shy;sieger.</h2>
        <p class="rb-big xl rb-pop">${s.final.score[0]}:${s.final.score[1]}</p>
        <p>Final gegen ${shortTeam(s.final.opponent)}, ${shortDate(s.final.date, false)}${s.place ? `, ${s.place}` : ''}.</p>
        <ol class="rb-path" aria-label="Cupweg">${s.steps.map((t, i) => html`<li data-style="--i:${i}">${t}</li>`)}</ol>
        ${s.seen ? html`<span class="rb-tag">Du warst in ${s.place} dabei.</span>` : ''}</div><i class="rb-stripe low" aria-hidden="true"></i>`;
    case 'cupweg': {
      const title = CUP_TITLE[s.result];
      const wins = s.rows.filter(r => r.outcome === 'S').length;
      return html`<p class="rb-k">Mobiliar-Cup ${s.season}</p><div class="rb-body">
        ${title ? html`<h2 class="rb-big xl${s.result === 'sieger' ? ' acc' : ''}">${title}</h2>` : html`<h2 class="rb-big md">Der Cupweg.</h2>`}
        ${s.result === 'sieger' && wins === s.rows.length ? html`<p>${word(s.rows.length, 'Spiel', 'Spiele')}, ${word(wins, 'Sieg', 'Siege')}.</p>` : ''}
        <ol class="rb-steps">${s.rows
          .map(
            (r, i) =>
              html`<li class="${i === s.rows.length - 1 ? 'top' : ''}" data-style="--i:${i}"><span><small>${shortDate(r.date, false)} · ${r.label}</small><b>${shortTeam(r.opponent)} · ${OUTCOME[r.outcome] || ''}</b>${r.seen ? html`<em>Du warst dabei</em>` : ''}</span><strong>${r.score[0]}:${r.score[1]}</strong></li>`
          )
          .reverse()}</ol>
        <p class="fine">${s.place ? `Final4 in ${s.place}.` : ''}</p></div>`;
    }
    case 'tore':
      return html`<p class="rb-k">Die Tore</p><div class="rb-body"><p class="rb-big xxl">${count(s.goalsFor)}</p>
        <p class="rb-lead">Tore der Kadetten</p>
        <div class="rb-low"><div class="rb-vs"><p><b>Erzielt</b><span>${s.goalsFor}</span></p>${bar(100)}<p><b>Kassiert</b><span>${s.goalsAgainst}</span></p>${bar(s.against, 1, ' alt')}</div>
        <dl class="rb-rows"><div><dt>Tore pro Spiel</dt><dd>${String(s.perGame).replace('.', ',')}</dd></div><div><dt>Tordifferenz</dt><dd>${s.diff > 0 ? '+' : s.diff < 0 ? '−' : ''}${Math.abs(s.diff)}</dd></div></dl></div></div>`;
    case 'halbzeit': {
      const max = Math.max(s.first, s.second, 1);
      return html`<p class="rb-k">Erste und zweite Halbzeit</p><div class="rb-body">
        <p class="rb-big md">${s.second > s.first ? 'Nach der Pause legen die Kadetten zu.' : s.second < s.first ? 'Vor der Pause sind die Kadetten stärker.' : 'In beiden Hälften gleich stark.'}</p>
        <div class="rb-low"><div class="rb-cols" role="img" aria-label="${`Durchschnittliche Tore: erste Halbzeit ${s.first}, zweite Halbzeit ${s.second}`}">
          <div><b class="rb-big md">${String(s.first).replace('.', ',')}</b>${bar((s.first / max) * 100, 0, ' col')}<span>1. Halbzeit<br>Ø Tore</span></div>
          <div><b class="rb-big md acc">${String(s.second).replace('.', ',')}</b>${bar((s.second / max) * 100, 1, ' col hot')}<span>2. Halbzeit<br>Ø Tore</span></div></div>
        <p class="fine">${s.turned ? `${word(s.turned, 'Spiel', 'Spiele')} gedreht (zur Pause hinten, am Ende gewonnen). ` : ''}${s.led ? `Nach einer Führung zur Pause ${s.ledLost === 0 ? 'nie' : `${s.ledLost} Mal`} verloren.` : ''}</p></div></div>`;
    }
    case 'team':
      return html`<p class="rb-k">Der Weg in der Tabelle</p><div class="rb-body">${
        s.start && s.rank && s.start !== s.rank
          ? html`<p class="rb-big md">Von Platz ${s.start} auf Platz ${s.rank}.</p>`
          : s.rank
            ? html`<p class="rb-big xl">${s.rank}. Platz</p>`
            : html`<p class="rb-big xl">QHL</p>`
      }<p>${s.record.S}-${s.record.U}-${s.record.N} in der QHL, ${s.goalsFor}:${s.goalsAgainst} Tore${s.points !== null ? `, ${s.points} Punkte` : ''}.</p>
        ${s.ranks.length > 1 ? html`<div class="rb-low">${curve(s.ranks, s.teams)}<p class="fine">Rang nach jeder Runde${s.best ? `, höchster Rang: ${s.best}.` : '.'}</p></div>` : ''}</div>`;
    case 'spiel': {
      const head = s.kind === 'comeback' ? 'Spiel der Saison: die Aufholjagd' : 'Spiel der Saison: der höchste Sieg';
      const pause = s.half ? (s.ownHome ? s.half : [s.half[1], s.half[0]]) : null;
      return html`<p class="rb-k">${head}</p><div class="rb-body${won(s) ? ' rb-win' : ''}"><span class="rb-tag">${[shortDate(s.date, false), s.league].filter(Boolean).join(' · ')}</span>
        <p class="rb-big md">${s.home} – ${s.away}</p>
        <p class="rb-big xl acc rb-pop">${s.score[0]}:${s.score[1]}</p>
        ${pause ? html`<p>Zur Pause ${s.ownHome ? `${pause[0]}:${pause[1]}` : `${s.half[0]}:${s.half[1]}`}${s.kind === 'comeback' ? `, ${word(s.deficit, 'Tor', 'Tore')} Rückstand aufgeholt` : ''}.</p>` : ''}</div>${won(s) ? html`<i class="rb-stripe" aria-hidden="true"></i>` : ''}`;
    }
    case 'serien':
      return html`<p class="rb-k">Die längste Serie</p><div class="rb-body"><p class="rb-big xxl">${count(s.len)}</p>
        <p class="rb-lead">Siege in Folge</p>
        <div class="rb-low"><div class="rb-marks" aria-hidden="true">${Array.from({length: Math.min(s.len, 16)}, (_, i) => html`<i data-style="--i:${i}"></i>`)}</div>
        <p class="fine">Vom ${shortDate(s.from, false)} bis zum ${dateEnd(s.to)}.</p></div></div>`;
    case 'halle':
      return html`<p class="rb-k">In der Halle</p><div class="rb-body"><p class="rb-big md">Schön, dass du in der BBC Arena warst.</p>
        <p class="rb-big xxl">${count(s.visits)}</p><p class="rb-lead">${s.visits === 1 ? 'Heimspiel' : 'Heimspiele'} live erlebt</p>
        <div class="rb-low"><div class="rb-marks rb-seen" role="img" aria-label="${`${s.visits} von ${s.home} Heimspielen in der Halle`}">${s.marks.map(
          (m, i) => html`<i class="${m ? '' : 'off'}" data-style="--i:${i}"></i>`
        )}</div>
        <p class="fine">${s.visits} von ${s.home} Heimspielen der Hinrunde.</p></div></div>`;
    case 'heimtore': {
      const max = Math.max(1, ...s.rows.map(r => r.goals));
      return html`<p class="rb-k">Jedes Heimtor zählt</p><div class="rb-body"><p class="rb-big md">Wie viele hast du gesehen?</p>
        <ol class="rb-goals">${s.rows.map(
          (r, i) =>
            html`<li class="${r.seen ? 'seen' : ''}"><span>${r.team}</span>${bar((r.goals / max) * 100, i, r.seen ? ' hot' : ' alt')}<b>${r.goals}</b></li>`
        )}</ol>
        <p class="rb-big xl acc">${count(s.seen)}</p><p>von ${s.total} Heimtoren hast du live in der Halle bejubelt.</p></div>`;
    }
    case 'torjaeger': {
      const max = s.top[0].goals;
      const best = s.top[0],
        photo = playerPhoto(best.number);
      const race = (list, from) =>
        html`<ol class="rb-race" start="${from + 1}">${list.map(
          (p, i) =>
            html`<li><span class="rb-rn"><b>${from + i + 1} · ${p.name}</b><em>${p.goals}</em></span>${bar((p.goals / max) * 100, i, from + i === 0 ? ' hot' : '')}</li>`
        )}</ol>`;
      const share = `${s.top.length === 5 ? 'Die fünf' : 'Die'} besten erzielten ${s.share} % aller QHL-Tore.`;
      // Mit Bild wie die Karte «Bester Werfer» der Spiel-Story: Bild oben im Schnitt, darunter die Zahl und die Verfolger.
      if (photo)
        return html`${storyPoster(photo, {at: 'top'})}<p class="rb-k">Die Torjäger</p><div class="rb-body"><p class="rb-big xl acc">${best.goals}</p>
        <p class="rb-big md">Tore von ${best.name}</p>${race(s.top.slice(1), 1)}<p class="fine">${share}</p></div>`;
      return html`<p class="rb-k">Die Torjäger</p><div class="rb-body"><p class="rb-big md">Fünf Spieler, ${s.share} % aller Tore.</p>
        ${race(s.top, 0)}<p class="fine">${share}</p></div>`;
    }
    case 'torhueter':
      return html`<p class="rb-k">Die Torhüter</p><div class="rb-body"><p class="rb-big xxl">${count(s.quote)}<small>%</small></p>
        <p class="rb-lead">Fangquote</p>
        <div class="rb-low"><div class="rb-ring" role="img" aria-label="${`${s.saves} von ${s.faced} Würfen gehalten`}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="bg" cx="60" cy="60" r="52" pathLength="1"/><circle class="fg" cx="60" cy="60" r="52" pathLength="1" data-style="--p:${s.quote}"/></svg></div>
        <p class="fine">${s.saves} von ${s.faced} Würfen gehalten (QHL).</p></div></div>`;
    case 'fan':
      return html`<i class="rb-burst" aria-hidden="true"></i><p class="rb-k">Und du?</p><div class="rb-body"><p class="rb-big md">${s.half ? 'Dein Anteil an der Hinrunde.' : 'Dein Anteil am Jahr.'}</p>
        <div class="rb-kn">${[
          [s.visits, s.visits === 1 ? 'Spiel in der Halle' : 'Spiele in der Halle'],
          [s.tipRate === null ? null : s.tipRate, '% Tipps richtig'],
          [s.weeks, s.weeks === 1 ? 'Quiz-Woche' : 'Quiz-Wochen'],
          [s.have, 'Sammelkarten']
        ]
          .filter(([v]) => v)
          .map(([v, label]) => html`<span class="rb-k2"><b class="rb-big md">${count(v)}</b><small>${label}</small></span>`)}</div>
        ${s.half ? html`<p class="rb-label">Bis jetzt bist du</p>` : ''}<p class="rb-type">${s.name}</p><p class="fine">${s.why} ${s.half ? 'Stand Winterpause' : `Saison ${s.season}`}.</p></div>
        <button class="rb-share" type="button" data-rb-share>${icon('share')}<span>Als Bild teilen</span></button>`;
    default:
      return '';
  }
}

export function renderRueckblick({state, now, ui = {}}) {
  if (!state.data) return html`<section class="sec">${loading()}</section>`;
  const r = recap({...recapInput(state, now)});
  const themes = recapThemes(r.slides);
  return storyShell({
    slides: r.slides.map((s, i) => ({id: s.id, theme: themes[i], body: slide(s)})),
    ...storyState(ui),
    close: ui.recapFromStart ? href.jetzt() : href.ich(),
    closeLabel: 'Rückblick schliessen',
    note: r.over || r.half ? '' : 'Zwischenstand, die Saison läuft noch.'
  });
}

/** Hinweis auf den Rückblick: in der Winterpause «Deine Halbzeit», nach Saisonende «Deine Saison» (Titelseite, Mein Bereich), sonst leer. */
export function recapTeaser(games, now, after = false) {
  if (winterBreak(games, now))
    return html`<section class="sec${after ? ' after-band' : ''}"><a class="card teaser" href="${href.rueckblick()}">
    <span class="teaser-k">Winterpause</span><span class="teaser-t">Deine Halbzeit ist da.</span>
    <span class="teaser-s">Hinrunde, Halle, Tipps und Karten</span>${icon('go')}</a></section>`;
  if (!seasonOver(games, now)) return '';
  return html`<section class="sec${after ? ' after-band' : ''}"><a class="card teaser" href="${href.rueckblick()}">
    <span class="teaser-k">Saisonrückblick</span><span class="teaser-t">Deine Saison ist da.</span>
    <span class="teaser-s">Halle, Tipps, Quiz, Karten und dein Fan-Typ</span>${icon('go')}</a></section>`;
}
