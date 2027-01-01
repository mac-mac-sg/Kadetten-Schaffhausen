// Spielbericht: Matchbericht als Text, Spielverlauf, Teamvergleich, Spielerwerte, Wurfanalyse (EHL) mit allen Werten der Matchday-App.
import {html, raw, escapeHtml} from '../text.js';
import {icon} from '../icons.js';
import {href} from '../router.js';
import {shortTeam} from '../logic.js';
import {isOwn, displayName, storiesForGame} from '../match.js';
import {goalTimeline, flow, incidents, comparisonRows, fmtPct, pct, ZONES} from '../report.js';
import {favourite} from '../personal.js';
import {suggestions, numberFor, surname} from '../wahl.js';
import {sectionHead, notice, loading, listRow, storyRow, playerByNumber, playerPhoto} from './parts.js';

// Begriffe für die Beschriftung der «?»-Knöpfe (die Erklärungen selbst werden mit dem Wissen nachgeladen; ein Test prüft die Übereinstimmung).
export const RULE_LABELS = {
  '2min': 'Zeitstrafe',
  '7m': 'Siebenmeter',
  auszeit: 'Auszeit',
  gelb: 'Verwarnung',
  parade: 'Paraden und Fangquote',
  rot: 'Disqualifikation',
  tf: 'Technischer Fehler',
  tordifferenz: 'Tordifferenz',
  wurfquote: 'Wurfquote',
  wurfzonen: 'Wurfzonen'
};
export const ruleButton = id =>
  html`<button type="button" class="rule" data-rule="${id}" aria-label="${'Erklärung: ' + (RULE_LABELS[id] || 'Begriff')}">?</button>`;
const minute = sec => `${Math.floor(sec / 60) + 1}.`;

/** Grosse Zahl vor « · », der Zusatz (Quote, Wurfzahl) klein darunter. */
function skalaZahl(text) {
  const [big, ...rest] = String(text ?? '–').split(' · ');
  return rest.length ? html`${big}<small>${rest.join(' · ')}</small>` : big;
}

/** Beschriftung mit Erklärung: Das «?» bleibt beim letzten Wort, auch wenn die Beschriftung umbricht. */
function skalaLabel({label, rule}) {
  if (!rule) return label;
  const cut = label.lastIndexOf(' ') + 1;
  return html`${label.slice(0, cut)}<span class="nb">${label.slice(cut)}${ruleButton(rule)}</span>`;
}

/** Skalenzeile (Teamvergleich): grosse Zahlen aussen, in der Mitte Beschriftung und Skala; Orange gehört den Kadetten, der Strich markiert den Gegner. */
function cmpRow(c, ownHome) {
  const own = ownHome ? c.share : 1 - c.share;
  const [ownText, oppText] = ownHome ? [c.homeText, c.awayText] : [c.awayText, c.homeText];
  const better = c.lower ? own <= 0.5 : own >= 0.5;
  return html`<div class="cmp skala num">
    <b class="own">${skalaZahl(ownText)}</b><span class="bar"><span>${skalaLabel(c)}</span><i class="tr" aria-hidden="true"><b class="fi${better ? '' : ' weak'}" data-style="${'width:' + Math.round(own * 100) + '%'}"></b><b class="sk-mk" data-style="${'--p:' + Math.round(own * 100) + '%'}"></b></i></span><b>${skalaZahl(oppText)}</b></div>`;
}

/** Gleichmässige Kurve durch die Punkte (monotone kubische Interpolation: steigt nie zurück, kein Überschwingen). */
function monotonePath(points) {
  const f = v => +v.toFixed(2);
  const pts = points.filter((p, i) => i === points.length - 1 || p[0] !== points[i + 1][0]);
  const n = pts.length;
  if (n < 2) return '';
  const dx = [],
    m = [],
    t = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1][0] - pts[i][0];
    m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i];
  }
  t[0] = m[0];
  t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i],
      b = t[i + 1] / m[i],
      q = a * a + b * b;
    if (q > 9) {
      const k = 3 / Math.sqrt(q);
      t[i] = k * a * m[i];
      t[i + 1] = k * b * m[i];
    }
  }
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${f(pts[i][0] + h)} ${f(pts[i][1] + t[i] * h)} ${f(pts[i + 1][0] - h)} ${f(pts[i + 1][1] - t[i + 1] * h)} ${f(pts[i + 1][0])} ${f(pts[i + 1][1])}`;
  }
  return d;
}

/** Spielverlauf wie in Matchday: je Team eine Kurve der erzielten Tore über die Spielzeit, Halbzeitmarke, Endpunkte.
 * Kadetten: orange und kräftig; Gegner: neutral und gestrichelt (nie nur über Farbe unterscheidbar). */
export function curveChart(goals, ownHome, {ownName = 'Kadetten', oppName = 'Gegner', final = null, highlight = null} = {}) {
  if (!goals.length) return '';
  const left = 34,
    right = 384,
    top = 20,
    bottom = 176;
  const last = goals.at(-1).score;
  // Endstand aus dem Spiel; die Kurve läuft nur bis ans Ende, wenn die Torfolge vollständig ist (sonst bis zum letzten bekannten Tor).
  const total =
    Array.isArray(final) && final.length === 2 && final.every(Number.isInteger) && final[0] + final[1] >= last[0] + last[1] ? final : last;
  const complete = total[0] === last[0] && total[1] === last[1];
  const maximum = Math.max(10, Math.ceil(Math.max(...total) / 10) * 10);
  const end = Math.max(3600, goals.at(-1).sec);
  const x = sec => +(left + (sec / end) * (right - left)).toFixed(2),
    y = v => +(bottom - (v / maximum) * (bottom - top)).toFixed(2);
  const ownIdx = ownHome ? 0 : 1;
  const endX = complete ? right : x(goals.at(-1).sec);
  const curve = side => {
    const pts = [[left, bottom]];
    let prev = 0;
    for (const g of goals)
      if (g.score[side] !== prev) {
        prev = g.score[side];
        pts.push([x(g.sec), y(prev)]);
      }
    pts.push([endX, y(last[side])]);
    return monotonePath(pts);
  };
  const [own, opp] = [curve(ownIdx), curve(1 - ownIdx)];
  const ticks = [0, 600, 1200, 1800, 2400, 3000, 3600].filter(sec => sec <= end);
  const diff = total[ownIdx] - total[1 - ownIdx];
  // highlight: [Sekunde von, Sekunde bis] einer Phase (Lauf in der Spiel-Story), als Band hinter den Kurven.
  const band =
    Array.isArray(highlight) && highlight.every(Number.isFinite)
      ? (() => {
          const a = x(Math.min(...highlight)),
            b = x(Math.max(...highlight));
          const w = Math.max(8, b - a);
          return `<rect class="cv-run" x="${+Math.min(a, right - w).toFixed(2)}" y="${top}" width="${+w.toFixed(2)}" height="${bottom - top}"/>`;
        })()
      : '';
  const label = `Spielverlauf: ${ownName} ${total[ownIdx]} Tore, ${oppName} ${total[1 - ownIdx]} Tore, Tordifferenz ${diff > 0 ? '+' : ''}${diff}. Torfolge über die Spielzeit, Halbzeit nach 30 Minuten.${band ? ' Markiert: der Lauf.' : ''}`;
  return raw(`<svg class="curve" viewBox="0 0 400 206" role="img" aria-label="${escapeHtml(label)}">
    ${[0, maximum / 2, maximum].map(v => `<path class="cv-grid" d="M${left} ${y(v)}H${right}"/><text x="${left - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
    ${band}<path class="cv-half" d="M${x(1800)} ${top}V${bottom}"/>
    <path class="cv-area" d="${opp} V${bottom} H${left}Z"/><path class="cv-area own" d="${own} V${bottom} H${left}Z"/>
    <path class="cv-line opp" d="${opp}"/><path class="cv-line own" d="${own}"/>
    <circle class="cv-dot opp" cx="${endX}" cy="${y(last[1 - ownIdx])}" r="4"/><circle class="cv-dot own" cx="${endX}" cy="${y(last[ownIdx])}" r="5"/>
    ${ticks
      .map(
        sec =>
          `<text x="${x(sec)}" y="200" text-anchor="${sec === 0 ? 'start' : sec === 3600 ? 'end' : 'middle'}">${sec === 1800 ? '30′ · Pause' : sec / 60 + '′'}</text>`
      )
      .join('')}
  </svg>`);
}

/** Torverlauf als Linie der Tordifferenz aus Sicht der Kadetten, mit Halbzeitmarke. */
export function scoreChart(goals, ownHome, {timeouts = [], suspensions = []} = {}) {
  if (!goals.length) return '';
  const W = 320,
    H = 130,
    mid = H / 2;
  const end = Math.max(3600, goals.at(-1).sec);
  const diff = g => (ownHome ? g.score[0] - g.score[1] : g.score[1] - g.score[0]);
  const max = Math.max(3, ...goals.map(g => Math.abs(diff(g))));
  const x = sec => ((sec / end) * W).toFixed(1),
    y = d => (mid - (d / max) * (mid - 12)).toFixed(1);
  let path = `M0 ${mid}`,
    last = 0;
  for (const g of goals) {
    path += ` L${x(g.sec)} ${y(last)} L${x(g.sec)} ${y(diff(g))}`;
    last = diff(g);
  }
  path += ` L${W} ${y(last)}`;
  const area = `${path} L${W} ${mid} Z`;
  const final = diff(goals.at(-1));
  const label = `Torverlauf: grösste Führung Kadetten ${Math.max(0, ...goals.map(diff))} Tore, grösster Rückstand ${Math.max(0, ...goals.map(g => -diff(g)))} Tore, Schluss ${final > 0 ? '+' : ''}${final}.`;
  const marks = [
    ...timeouts.map(t => [t.sec, t.home === ownHome ? 'own' : 'opp', 'T']),
    ...suspensions.map(s => [s.sec, s.home === ownHome ? 'own' : 'opp', '2'])
  ];
  return raw(`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(label)}" preserveAspectRatio="none">
    <defs><clipPath id="c-up"><rect x="0" y="0" width="${W}" height="${mid}"/></clipPath><clipPath id="c-down"><rect x="0" y="${mid}" width="${W}" height="${mid}"/></clipPath></defs>
    <line x1="0" y1="${mid}" x2="${W}" y2="${mid}" class="c-zero"/>
    <line x1="${x(1800)}" y1="0" x2="${x(1800)}" y2="${H}" class="c-half"/>
    <path d="${area}" class="c-up" clip-path="url(#c-up)"/><path d="${area}" class="c-down" clip-path="url(#c-down)"/>
    <path d="${path}" class="c-line"/>
    ${marks.map(([sec, side, t]) => `<text x="${x(sec)}" y="${side === 'own' ? H - 3 : 11}" class="c-mark ${side}" text-anchor="middle">${t}</text>`).join('')}
  </svg>`);
}

async function loadAll(api, game) {
  const out = {shv: null, archive: null};
  if (game.league === 'EHL') {
    const {report} = await api.ehfReport(game.id);
    out.archive = report;
    return out;
  }
  const [shv, archive] = await Promise.allSettled([api.report(game.id).then(r => r.report), api.matchReport(game.id).then(r => r.report)]);
  out.shv = shv.status === 'fulfilled' ? shv.value : null;
  out.archive = archive.status === 'fulfilled' ? archive.value : null;
  if (!out.shv) {
    const local = await fetch('data/game-reports.json')
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null);
    out.shv = (local?.reports && Object.values(local.reports).find(r => String(r.gameId) === String(game.id))) || null;
  }
  if (!out.shv && !out.archive) throw Error('Kein Bericht');
  return out;
}

export const reportKey = game => 'bericht:' + game.id + ':' + game.score.join('-');
/** Vollständig: Spielerwerte und Torfolge liegen vor. Der Verbandsbericht kommt oft erst nach dem Schlusspfiff. */
export function reportComplete(value, game) {
  if (!value) return false;
  if (game.league === 'EHL') return Boolean(value.archive?.teams?.length && value.archive?.goals?.length);
  return Boolean(value.shv?.teams?.length && (value.archive?.goals?.length || value.shv?.events?.length));
}
// Vollständige Berichte 15 Minuten behalten, unvollständige nach einer Minute neu abfragen.
export const loadReportFor = (load, api, game) =>
  load(
    reportKey(game),
    () => loadAll(api, game),
    value => (reportComplete(value, game) ? 900000 : 60000)
  );

/** Unter der Spielertabelle: Legende, Angaben zum Spiel und Quelle je in einer eigenen Zeile. */
function tableNotes({spectators, referees, source}) {
  const legend = (text, rule) => html`<span class="nb">${text}${rule ? ruleButton(rule) : ''}</span>`;
  const facts = [
    spectators ? `${spectators.toLocaleString('de-CH')} Zuschauer` : '',
    referees?.length ? `Schiedsrichter: ${referees.join(', ')}` : ''
  ].filter(Boolean);
  return html`<p class="fine pad-top tbl-legend">${legend('Tore/W = Tore/Würfe')} ${legend('2′ = Zeitstrafen', '2min')} ${legend('G = Verwarnungen', 'gelb')} ${legend('R = Disqualifikationen', 'rot')}</p>
    ${facts.length ? html`<p class="fine pad-top">${facts.join(' · ')}</p>` : ''}
    <p class="fine pad-top">Quelle: ${source === 'EHF' ? 'EHF' : 'Schweizerischer Handball-Verband'}</p>`;
}

function playerTable(team, data, favNumber) {
  const favIds = favNumber
    ? [data.playerSeason?.players?.[favNumber]?.shvPlayerId, data.ehlPlayerSeason?.players?.[favNumber]?.ehfPlayerId].filter(Boolean)
    : [];
  const numberOf = p =>
    Object.entries(data.playerSeason?.players || {}).find(([, v]) => v.shvPlayerId === p.id)?.[0] ||
    Object.entries(data.ehlPlayerSeason?.players || {}).find(([, v]) => v.ehfPlayerId === p.id)?.[0];
  const name = p => {
    const nr = isOwn(team.name) ? numberOf(p) : null;
    return nr ? html`<a href="${href.spieler(nr)}">${playerByNumber(nr)?.name || displayName(p.name)}</a>` : displayName(p.name);
  };
  const field = team.players
    .filter(p => !p.keeper)
    .sort((a, b) => (b.goals ?? -1) - (a.goals ?? -1) || String(a.name).localeCompare(String(b.name), 'de'));
  const keepers = team.players.filter(p => p.keeper && (p.saves !== null || p.keeperShots !== null));
  const v = x => x ?? '–';
  const scorers = field.filter(p => p.goals > 0).slice(0, 5);
  const no = p => (p.number !== null && p.number !== undefined ? html`<span class="num muted">${p.number}</span> ` : '');
  return html`${
    scorers.length
      ? html`<h3 class="h4 first">Toptorschützen</h3>
    <ul class="scorers" role="list">
    ${scorers.map(p => html`<li><b class="num">${p.goals}</b><span>${displayName(p.name)}</span></li>`)}</ul>`
      : ''
  }<div class="tbl-scroll" role="region" aria-label="${'Spielerwerte ' + shortTeam(team.name)}" tabindex="0">
    <table class="tbl-real pstats">
      <thead>
        <tr>
        <th scope="col">Spieler</th>
          <th scope="col" class="n">Tore/W</th>
          <th scope="col" class="n">Quote</th>
          <th scope="col" class="n">7-m</th>
          <th scope="col" class="n">2′</th>
          <th scope="col" class="n">G</th>
          <th scope="col" class="n">R</th>
          </tr>
        </thead>
      <tbody>
        ${field.map(
          p => html`<tr${favIds.includes(p.id) ? html` class="fav-row"` : ''}><th scope="row">${
            favIds.includes(p.id) ? html`<span class="star" role="img" aria-label="Lieblingsspieler">${icon('star', 16)}</span>` : ''
          }${no(p)}${name(p)}</th>
          <td class="n num strong">${v(p.goals)}/${v(p.shots)}</td>
          <td class="n num">${fmtPct(pct(p.goals, p.shots))}</td>
          <td class="n num">${p.sevenShots ? `${v(p.seven)}/${p.sevenShots}` : '–'}</td>
          <td class="n num">${v(p.twoMinutes)}</td>
          <td class="n num">${v(p.warnings)}</td>
          <td class="n num">${v(p.redCards)}</td>
          </tr>`
        )}</tbody>
    </table></div>
    ${
      keepers.length
        ? html`<h3 class="h4">Torhüter</h3>
      <div class="card-in list">
      ${keepers.map(p =>
        listRow({
          title: html`${no(p)}${name(p)}`,
          sub: p.keeperShots ? `${fmtPct(pct(p.saves, p.keeperShots))} Fangquote` : '',
          end: html`<span class="res num">${v(p.saves)}<small> / ${v(p.keeperShots)}</small></span>`,
          cls: 'compact'
        })
      )}</div>`
        : ''
    }`;
}

const zoneName = code => ZONES.find(([c]) => c === code)?.[1] || 'Weitere Wurfzone';

/** Wurfanalyse der EHF wie in Matchday: wie die Würfe endeten (beide Teams), woher sie kamen (Zonen, Quote je Halbzeit)
 * und die Paraden der Torhüter nach Wurfzone. */
function shotAnalysis(shotStats, report) {
  if (!shotStats?.home || !shotStats?.away) return '';
  const ownHome = isOwn(report.teams[0].name),
    own = ownHome ? 'home' : 'away',
    opp = ownHome ? 'away' : 'home';
  const [homeName, awayName] = report.teams.map(t => shortTeam(t.name));
  const ended = [
    ['Tore', 'goals'],
    ['Vom Torhüter gehalten', 'saved'],
    ['Pfosten / Latte', 'post'],
    ['Daneben', 'missed'],
    ['Geblockt', 'blocked']
  ]
    .filter(([, k]) => Number.isInteger(shotStats.home[k]) && Number.isInteger(shotStats.away[k]))
    .map(([label, k]) => {
      const h = shotStats.home[k],
        a = shotStats.away[k];
      return {label, homeText: String(h), awayText: String(a), share: h + a > 0 ? h / (h + a) : 0.5};
    });
  const team = (key, label) => {
    const t = shotStats[key];
    const zones = [
      ...ZONES.map(([code, name]) => [name, t.zones?.find(z => z.zone === code)]),
      ...(t.zones || []).filter(z => !ZONES.some(([code]) => code === z.zone)).map(z => ['Weitere Wurfzone', z])
    ].filter(([, z]) => z?.shots);
    const halves = Array.isArray(t.halves) && t.halves.length === 2 ? t.halves : null;
    const keepers = (t.keepers || []).filter(k => Array.isArray(k.zones) && k.shots);
    return html`<div class="shots"><h3 class="h4">Woher die Würfe kamen · ${label} · ${t.shots} Würfe${ruleButton('wurfzonen')}</h3>
      ${
        zones.length
          ? html`<div class="zones">
        ${zones.map(
          ([name, z]) => html`<div class="zone">
        <span>${name}</span><b class="num">${z.goals}<small>/${z.shots}</small></b><em class="num">${fmtPct(pct(z.goals, z.shots))}</em></div>`
        )}</div>`
          : ''
      }
      ${
        halves
          ? html`<div class="halves">
        ${halves.map(
          (h, i) => html`<div>
        <span>${i + 1}. Halbzeit</span><b class="num">${fmtPct(pct(h.goals, h.shots))}</b><small class="num">${h.goals} Tore / ${h.shots} Würfe</small></div>`
        )}</div>`
          : ''
      }
      ${keepers.map(
        k => html`<details class="card more-card keeper-zones">
          <summary><span>${displayName(k.name)}<small class="muted"> · Paraden nach Wurfzone</small></span><b class="num">${fmtPct(pct(k.saves, k.shots))}</b></summary>
        <p class="fine">Siebenmeter gehalten: <b class="num">${k.sevenSaves ?? '–'} / ${k.sevenShots ?? '–'}</b></p>
        <div class="tbl-scroll" role="region" aria-label="${'Paraden nach Wurfzone ' + displayName(k.name)}" tabindex="0">
          <table class="tbl-real">
          <thead>
          <tr>
          <th scope="col">Wurfzone</th><th scope="col" class="n">Paraden/Würfe</th><th scope="col" class="n">Quote</th></tr>
          </thead>
        <tbody>
          ${k.zones
            .filter(z => z.shots)
            .map(
              z => html`<tr>
          <th scope="row" class="zn">${zoneName(z.zone)}</th>
            <td class="n num">${z.saved ?? 0}/${z.shots}</td>
            <td class="n num">${fmtPct(pct(z.saved ?? 0, z.shots))}</td>
            </tr>`
            )}</tbody>
          </table>
          </div>
          </details>`
      )}</div>`;
  };
  return html`<section class="sec" aria-labelledby="g-wurf">${sectionHead('Wurfanalyse', '', '', 'g-wurf')}
    <div class="card">
      ${
        ended.length
          ? html`<h3 class="h4 first">Wie die Würfe endeten</h3>
        <div class="cmp head">
        <span>${ownHome ? homeName : awayName}</span><span></span><span>${ownHome ? awayName : homeName}</span></div>
        ${ended.map(c => cmpRow(c, ownHome))}`
          : ''
      }
      ${team(own, 'Kadetten')}${team(opp, shortTeam(report.teams[ownHome ? 1 : 0].name))}
    </div>
    <p class="fine pad-top">Quelle: EHF-Liveticker, ohne Gewähr. Wurfzonen und Quoten gemäss EHF.</p></section>`;
}

/** Fan-Wahl «Spieler des Matchs». vote: Ergebnis von load('votes:…'); mine: eigene Stimme (Spieler-ID) oder null. */
export function voteSection({vote, mine, now, busy, message, failed = false, selected, data, pickId = null}) {
  const v = vote?.value;
  if (!v || !Array.isArray(v.candidates) || !v.candidates.length) {
    if (v && v.opensAt && now < v.opensAt)
      return html`<section class="sec" aria-labelledby="g-vote">
        ${sectionHead('Spieler des Matchs', '', '', 'g-vote')}${notice('Die Fan-Wahl öffnet mit dem Anpfiff und läuft bis zum Schlusspfiff.', 'star')}</section>`;
    return html`<section class="sec">
      ${
        vote?.status === 'loading'
          ? loading('Die Fan-Wahl wird geladen …')
          : notice('Die Fan-Wahl ist nur während des Spiels offen, vom Anpfiff bis zum Schlusspfiff.', 'star')
      }</section>`;
  }
  const total = v.total || 0,
    counts = v.counts || {};
  const showResults = !v.open;
  const sorted = [...v.candidates].sort((a, b) =>
    showResults ? (counts[b.id] || 0) - (counts[a.id] || 0) : (b.goals ?? b.saves ?? 0) - (a.goals ?? a.saves ?? 0)
  );
  const detail = c =>
    [
      Number.isInteger(c.goals) && c.goals > 0 ? `${c.goals} ${c.goals === 1 ? 'Tor' : 'Tore'}` : '',
      Number.isInteger(c.saves) && c.saves > 0 ? `${c.saves} Paraden` : ''
    ]
      .filter(Boolean)
      .join(' · ');
  const closes = v.closesAt
    ? new Date(v.closesAt).toLocaleString('de-CH', {timeZone: 'Europe/Zurich', weekday: 'short', hour: '2-digit', minute: '2-digit'})
    : 'zum Schlusspfiff';
  const playerInfo = c => {
    const nr = numberFor(data, c.id);
    return nr === null ? null : playerByNumber(nr);
  };
  const portrait = c => {
    const player = playerInfo(c);
    return player
      ? html`<span class="vp-img"><img src="${playerPhoto(player.number)}" alt="" width="124" height="112" loading="lazy"></span>`
      : html`<span class="vp-img" aria-hidden="true"><b>${surname(displayName(c.name)).slice(0, 2).toUpperCase()}</b></span>`;
  };
  const nameOf = c => {
    const player = playerInfo(c);
    return html`${player ? html`<span class="num vp-no">${player.number}</span> ` : ''}${player?.name || displayName(c.name)}`;
  };
  // Wahlliste: Vorschläge nach Spieldaten mit Begründung, die übrigen Spieler eingeklappt. Ein früher gemerkter Favorit ist vorgewählt.
  const row = (c, reason) => {
    const chosen = String(selected) === String(c.id),
      fav = pickId !== null && String(pickId) === String(c.id);
    return html`<button type="button" class="vote-player${chosen ? ' selected stripe-edge' : ''}" data-vote-select="${c.id}" aria-pressed="${String(chosen)}"${busy ? html` disabled` : ''}>${portrait(c)}<span class="grow"><span class="t">${nameOf(c)}</span>${detail(c) ? html`<span class="s">${detail(c)}</span>` : ''}${
      reason || fav
        ? html`<span class="why-row">${reason ? html`<span class="why">${reason}</span>` : ''}${fav ? html`<span class="why fav">Dein Favorit</span>` : ''}</span>`
        : ''
    }</span><span class="pk${chosen ? ' on' : ''}" aria-hidden="true">${chosen ? 'Gewählt' : 'Wählen'}</span></button>`;
  };
  const {picked, rest} = suggestions(v.candidates);
  const chosenC = v.candidates.find(c => String(c.id) === String(selected)),
    chosenName = chosenC ? surname(displayName(chosenC.name)) : '';
  const openList = html`<div class="vote-rows">
    ${picked.length ? html`<h3 class="h4">Vorschläge nach Spieldaten</h3>${picked.map(p => row(p.candidate, p.reason))}` : ''}
    ${
      rest.length
        ? html`<details class="more-card vote-rest" id="vote-rest"${picked.length ? '' : ' open'}>
      <summary>${picked.length ? 'Alle weiteren Spieler' : 'Alle Spieler'}<span class="num muted">${rest.length}</span></summary>
      <div class="vote-rest-rows">
      ${rest.map(c => row(c, ''))}</div>
      </details>`
        : ''
    }
  </div>`;
  // Ergebnis: Wer am meisten Stimmen hat, ist Spieler des Matchs (bei Gleichstand alle davon).
  const most = Math.max(0, ...v.candidates.map(c => counts[c.id] || 0));
  const results = () =>
    html`<div class="card list vote">${sorted.map(c => {
      const share = total ? Math.round(((counts[c.id] || 0) / total) * 100) : 0,
        won = most > 0 && counts[c.id] === most,
        own = String(mine) === String(c.id);
      return html`<div class="rl compact${won ? ' won' : ''}${own ? ' mine' : ''}">
        <span class="grow"><span class="t">${displayName(c.name)}</span>${
          won || own
            ? html`<span class="vote-tags">${won ? html`<span class="tag-ink sm">Spieler des Matchs</span>` : ''}${own ? html`<span class="tag">Deine Stimme</span>` : ''}</span>`
            : ''
        }<span class="vbar" aria-hidden="true"><b data-style="${'width:' + share + '%'}"></b></span></span><span class="res num">${share}<small> %</small></span></div>`;
    })}</div>`;
  // Quittung: nennt den gewählten Spieler, damit klar ist, dass die Stimme angekommen ist.
  const mineC = v.candidates.find(c => String(c.id) === String(mine));
  const receipt = () =>
    html`<div class="vote-player selected stripe-edge vote-done" role="status">${mineC ? portrait(mineC) : ''}<span class="grow"><span class="s">Deine Stimme ist gespeichert</span>${
      mineC ? html`<span class="t">${nameOf(mineC)}</span>` : ''
    }</span>${icon('check', 24)}</div>
    <p class="vote-note">Das Ergebnis erscheint nach dem Schlusspfiff.</p>`;
  const confirm = () =>
    html`<div class="vote-confirm">
      ${failed && message ? html`<p class="vote-error" role="alert">${icon('offline', 18)}<span>${message}</span></p>` : ''}
      <button class="btn pri wide" type="button" data-vote-confirm${
        !chosenC || busy ? html` disabled` : ''
      }>${busy ? 'Wird gespeichert …' : chosenName ? (failed ? 'Nochmals versuchen' : 'Stimme für ' + chosenName + ' abgeben') : 'Stimme abgeben'}</button></div>`;
  const hint = showResults
    ? `${total} ${total === 1 ? 'Stimme' : 'Stimmen'} · Wahl beendet.`
    : mine
      ? ''
      : `Wähle deinen Spieler und bestätige die Stimme. Eine Stimme pro Gerät, offen bis ${closes}.`;
  return html`<section class="sec vote-panel" aria-labelledby="g-vote">${sectionHead(showResults ? 'Das Ergebnis' : mine ? 'Danke fürs Abstimmen' : 'Deine Stimme zählt', '', '', 'g-vote')}
    ${showResults && failed && message && !mine ? notice(message) : ''}
    ${showResults ? results() : mine ? receipt() : html`${openList}${confirm()}`}
    <p class="fine pad-top">${hint} Inoffizielle Fan-Wahl, keine Auszeichnung des Vereins.</p>
  </section>`;
}

/** Zeitleiste: Tore der Kadetten oben, des Gegners unten, Zeitstrafen als Pillen, Regler wählt den Moment («Stand nach N Minuten»). */
export function zeitleiste(goals, ownHome, inc, game) {
  const total = Math.max(3600, ...goals.map(g => g.sec + 1));
  const mins = Math.ceil(total / 60);
  const X = sec => +(8 + (Math.min(sec, total) / total) * 280).toFixed(1);
  const ownIdx = ownHome ? 0 : 1;
  const stand = g => (g ? `${g.score[ownIdx]}:${g.score[1 - ownIdx]}` : '0:0');
  const oppName = shortTeam(ownHome ? game.away : game.home);
  const shown = new Set(goals.slice(-3));
  const ticks = Array.from({length: mins + 1}, (_, m) => m);
  return html`<div class="zl" data-zl>
    <div class="zl-head"><span>Stand nach <b data-zl-min>${mins}</b> Minuten</span><b class="zl-stand num" data-zl-stand>${stand(goals.at(-1))}</b></div>
    <div class="zl-key"><span class="own"><i aria-hidden="true"></i>Kadetten</span><span class="opp"><i aria-hidden="true"></i>${oppName}</span></div>
    <svg class="zl-svg" viewBox="0 0 296 100" role="img" aria-label="Zeitleiste mit allen Toren: Kadetten oben, Gegner unten">
      <g class="zl-ticks">${ticks.map(m => html`<path d="${'M' + X(m * 60) + ' 47v' + (m % 10 === 0 ? 6 : 3) + 'M' + X(m * 60) + ' 47'}"/>`)}</g>
      <path class="zl-pause" d="${'M' + X(1800) + ' 8v84'}"/>
      <path class="zl-axis" d="M8 50H288"/>
      ${inc.suspensions.map(s => html`<rect class="${'zl-pill ' + (s.home === ownHome ? 'own' : 'opp')}" x="${X(s.sec)}" y="${s.home === ownHome ? 24 : 70}" width="${+(X(s.sec + 120) - X(s.sec)).toFixed(1)}" height="6" rx="3"/>`)}
      ${inc.timeouts.map(t => html`<path class="zl-to" d="${'M' + X(t.sec) + ' ' + (t.home === ownHome ? 36 : 58) + 'v6'}"/>`)}
      ${goals.map(g => html`<circle class="${'zl-g ' + (g.home === ownHome ? 'own' : 'opp')}" cx="${X(g.sec)}" cy="${g.home === ownHome ? 38 : 62}" r="2.6"/>`)}
      <g class="zl-cur" data-zl-cur><path d="${'M' + X(total) + ' 8v84'}"/></g>
    </svg>
    <div class="chart-axis"><span>0</span><span>20</span><span>40</span><span>${mins}′</span></div>
    <input class="zl-range" type="range" min="0" max="${mins}" step="1" value="${mins}" data-zeit data-total="${total}" aria-label="Moment im Spiel wählen, in Minuten">
    <ol class="zl-list" aria-live="polite">${goals.map(g => html`<li data-sec="${g.sec}" data-stand="${stand(g)}"${shown.has(g) ? '' : raw(' hidden')} class="${g.home === ownHome ? 'own' : 'opp'}"><span class="num">${minute(g.sec)}</span><b class="num">${stand(g)}</b><span>${g.name ? displayName(g.name) : g.home === ownHome ? 'Kadetten' : oppName}${g.seven ? ' (7-m)' : ''}</span></li>`)}</ol>
    <p class="fine">Der Regler wählt den Moment; Stand und Liste folgen. Zeitstrafen als Balken (2 Min.), Auszeiten als Strich.</p>
  </div>`;
}

/** Kopf des Spielverlaufs: beide Teams mit Toren, dazwischen die Tordifferenz aus Sicht der Kadetten, darunter die beiden Kurven. */
function verlauf(goals, ownHome, game) {
  const final = Array.isArray(game.score) && game.score.length === 2 ? game.score : goals.at(-1).score,
    ownIdx = ownHome ? 0 : 1;
  const [own, opp] = [final[ownIdx], final[1 - ownIdx]],
    diff = own - opp;
  const oppName = shortTeam(ownHome ? game.away : game.home);
  return html`<div class="cv-legend">
    <span class="cv-team own"><i aria-hidden="true"></i><span>Kadetten</span><b class="num">${own}</b></span>
    <span class="cv-diff num" role="img" aria-label="${'Tordifferenz ' + (diff > 0 ? '+' : '') + diff}">${diff > 0 ? '+' : diff < 0 ? '−' : ''}${Math.abs(diff)}</span>
    <span class="cv-team opp"><i aria-hidden="true"></i><span>${oppName}</span><b class="num">${opp}</b></span></div>
    ${curveChart(goals, ownHome, {ownName: 'Kadetten', oppName, final})}`;
}

/** Inhalt des Berichts (Spielwerte, Spielverlauf, Artikel; es gibt keine Textberichte mehr). */
export function renderBericht({game, data, entry, ui, normalized, voting = '', part = 'alles', supported = true}) {
  const stories = storiesForGame(data.stories, game);
  const articles = stories.length
    ? html`<section class="sec" aria-labelledby="g-art">
      ${sectionHead('Artikel zum Spiel', '', '', 'g-art')}<div class="card list">
      ${stories.slice(0, 3).map(storyRow)}</div>
      </section>`
    : '';
  if (!supported)
    return html`${voting}<section class="sec">
      ${notice('Für dieses Spiel liefert die Quelle keine Spielwerte. Es zählt das Resultat.', 'doc')}</section>
      ${articles}`;
  if (!entry || entry.status === 'error')
    return html`${voting}<section class="sec">
      ${notice('Für dieses Spiel liegt noch kein bestätigter Spielbericht vor. Er erscheint in der Regel kurz nach Spielende.', 'doc')}</section>
      ${articles}`;
  if (entry.status === 'loading') return html`${voting}<section class="sec">${loading('Spielbericht wird geladen …')}</section>${articles}`;
  const {shv, archive} = entry.value;
  const report = normalized;
  const ownHome = isOwn(game.home);
  const goals = goalTimeline(archive, shv);
  const f = flow(goals),
    inc = incidents(archive, shv);
  const rows = report ? comparisonRows(report) : [];
  const favNumber = favourite();
  const teamIndex = ui.reportTeam === 'opp' ? (ownHome ? 1 : 0) : ownHome ? 0 : 1;
  const ownSide = ownHome ? 'home' : 'away';
  const sideText = side => (side === ownSide ? 'Kadetten' : shortTeam(ownHome ? game.away : game.home));
  return html`
    ${voting}
    ${
      goals.length
        ? html`<section class="sec" aria-labelledby="g-verlauf">${sectionHead('Spielverlauf', '', '', 'g-verlauf')}
      <div class="card">${verlauf(goals, ownHome, game)}
        ${zeitleiste(goals, ownHome, inc, game)}
        <h3 class="h4">Tordifferenz${ruleButton('tordifferenz')}</h3>
        <div class="chart-wrap">
          ${scoreChart(goals, ownHome, inc)}<div class="chart-axis">
          <span>1′</span><span>Halbzeit</span><span>60′</span></div>
          </div>
        <div class="facts3">
          <span><b class="num">${f.biggest[ownSide] > 0 ? '+' + f.biggest[ownSide] : '–'}</b><small>grösste Führung</small></span>
          <span><b class="num">${f.run.len}:0</b><small>bester Lauf ${sideText(f.run.side)}</small></span>
          <span><b class="num">${f.changes}</b><small>Führungswechsel</small></span>
        </div>
        ${
          inc.timeouts.length || inc.suspensions.length
            ? html`<p class="fine">${
                inc.timeouts.length ? html`T = Auszeit ${ruleButton('auszeit')}` : ''
              }${inc.timeouts.length && inc.suspensions.length ? ' · ' : ''}${
                inc.suspensions.length ? html`2 = Zeitstrafe ${ruleButton('2min')}` : ''
              } · unten Kadetten, oben Gegner</p>`
            : ''
        }
      </div>
      <details class="card more-card" id="g-torfolge"><summary>Torfolge (${goals.length} Tore)</summary>
        <ol class="goals">
          ${goals.map(
            g =>
              html`<li class="${g.home === ownHome ? 'own' : 'opp'}"><span class="num">${minute(g.sec)}</span><b class="num">${g.score[0]}:${g.score[1]}</b><span>${g.name ? displayName(g.name) : ''}${g.seven ? ' (7-m)' : ''}</span></li>`
          )}</ol>
          </details>
    </section>`
        : ''
    }
    ${
      rows.length
        ? html`<section class="sec" aria-labelledby="g-cmp">${sectionHead('Teamvergleich', '', '', 'g-cmp')}<div class="card list">
      <div class="cmp head"><span>${ownHome ? shortTeam(game.home) : shortTeam(game.away)}</span><span></span><span>${ownHome ? shortTeam(game.away) : shortTeam(game.home)}</span></div>
      ${rows.map(c => cmpRow(c, ownHome))}
    </div></section>`
        : ''
    }
    ${
      report
        ? html`<section class="sec" aria-labelledby="g-spieler">${sectionHead('Spielerwerte', '', '', 'g-spieler')}
      <div class="seg flush" role="group" aria-label="Mannschaft">${[
        ['own', 'Kadetten'],
        ['opp', shortTeam(ownHome ? game.away : game.home)]
      ].map(
        ([id, label]) =>
          html`<button type="button" data-ui="${'reportTeam:' + id}" aria-pressed="${String((ui.reportTeam || 'own') === id)}"${(ui.reportTeam || 'own') === id ? html` class="on"` : ''}>${label}</button>`
      )}</div>
      <div class="card pad-s">${playerTable(report.teams[teamIndex], data, favNumber)}</div>
      ${tableNotes(report)}

    </section>`
        : ''
    }
    ${report?.shotStats ? shotAnalysis(report.shotStats, report) : ''}
    ${articles}`;
}

/** Live: Team- und Spielerwerte aus /api/live (details), alle 30 s neu. Keine Ereignisliste. */
export function liveReport(match) {
  const d = match?.details;
  if (!d || !Array.isArray(d.players) || !d.players.length) return null;
  const v = x => (Number.isInteger(x) && x >= 0 ? x : null);
  const team = home => {
    const list = d.players.filter(p => p.home === home);
    const players = list.map(p => ({
      id: p.id,
      name: p.name,
      keeper: Boolean(p.goalkeeper),
      goals: v(p.goals),
      shots: v(p.shots),
      seven: v(p.seven),
      sevenShots: v(p.sevenShots),
      twoMinutes: v(p.twoMinutes),
      warnings: v(p.yellow),
      redCards: v(p.red),
      saves: p.goalkeeper ? v(p.saves) : null,
      keeperShots: p.goalkeeper ? v(p.savesFaced) : null
    }));
    const total = key =>
      players.length && players.every(p => p.keeper || p[key] !== null)
        ? players.filter(p => !p.keeper || p[key] !== null).reduce((n, p) => n + (p[key] || 0), 0)
        : null;
    const ts = d.teamStats?.[home ? 'home' : 'guest'] || {};
    return {
      name: home ? match.home : match.away,
      players,
      shots: v(ts.shots) ?? total('shots'),
      saves: null,
      savePercentage: null,
      throwPercentage: null,
      seven: v(ts.sevenGoals) ?? total('seven'),
      sevenShots: v(ts.sevenShots) ?? total('sevenShots'),
      twoMinutes: v(ts.twoMinutes) ?? total('twoMinutes'),
      warnings: v(ts.warnings) ?? total('warnings'),
      turnovers: v(ts.technicalFaults)
    };
  };
  if (!Array.isArray(match.score)) return null;
  return {
    score: match.score,
    half: Array.isArray(match.half) ? match.half : [null, null],
    teams: [team(true), team(false)],
    source: match.league === 'European League' ? 'EHF' : 'SHV',
    updatedAt: d.updatedAt || null,
    stale: d.ok === false
  };
}

/** Live-Spiel: Hinweis auf die Fan-Wahl. Sie ist nur während des Spiels offen, vom Anpfiff bis zum Schlusspfiff. */
export function liveVoteCard({game, vote, mine}) {
  const v = vote?.value;
  if (!game || !v) return '';
  if (v.open)
    return html`<section class="sec">
      <a class="card rowcard vote-teaser" href="${href.spiel(game.id, 'wahl')}"><span class="lead">${icon('star')}</span><span class="grow"><span class="t">${
        mine ? 'Deine Stimme ist gespeichert' : 'Wähle den Spieler des Matchs'
      }</span><span class="s">${mine ? 'Das Ergebnis erscheint nach dem Schlusspfiff' : 'Inoffizielle Fan-Wahl, offen bis zum Schlusspfiff'}</span></span>${icon('go')}</a></section>`;
  return html`<section class="sec">${notice('Die Fan-Wahl öffnet, sobald die Quelle die Spieler der Kadetten meldet, und läuft bis zum Schlusspfiff.', 'star')}</section>`;
}

export function renderLiveStats({match, data, ui, provisional = false}) {
  const report = liveReport(match);
  if (!report)
    return html`<section class="sec">
      ${notice('Spielerwerte erscheinen, sobald die Quelle sie während des Spiels meldet.', 'team')}</section>`;
  const ownHome = isOwn(match.home);
  const rows = comparisonRows(report).filter(r => !/Halbzeit/.test(r.label));
  const teamIndex = ui.reportTeam === 'opp' ? (ownHome ? 1 : 0) : ownHome ? 0 : 1;
  return html`
    ${
      rows.length > 1
        ? html`<section class="sec" aria-labelledby="l-cmp">${sectionHead(provisional ? 'Teamwerte (vorläufig)' : 'Teamwerte live', '', '', 'l-cmp')}<div class="card list">
      <div class="cmp head"><span>${ownHome ? shortTeam(match.home) : shortTeam(match.away)}</span><span></span><span>${ownHome ? shortTeam(match.away) : shortTeam(match.home)}</span></div>
      ${rows.map(c => cmpRow(c, ownHome))}
    </div></section>`
        : ''
    }
    <section class="sec" aria-labelledby="l-sp">${sectionHead(provisional ? 'Spielerwerte (vorläufig)' : 'Spielerwerte live', '', '', 'l-sp')}
      <div class="seg flush" role="group" aria-label="Mannschaft">${[
        ['own', 'Kadetten'],
        ['opp', shortTeam(ownHome ? match.away : match.home)]
      ].map(
        ([id, label]) =>
          html`<button type="button" data-ui="${'reportTeam:' + id}" aria-pressed="${String((ui.reportTeam || 'own') === id)}"${(ui.reportTeam || 'own') === id ? html` class="on"` : ''}>${label}</button>`
      )}</div>
      <div class="card pad-s">${playerTable(report.teams[teamIndex], data, favourite())}</div>
      <p class="fine pad-top">${
        report.stale ? 'Spielerwerte im Moment nicht erreichbar, angezeigt wird der letzte Stand. ' : ''
      }Werte werden alle 30 Sekunden aktualisiert. Massgebend ist der Spielbericht nach Abpfiff.</p>
    </section>`;
}
