// Teilen-Bild auf dem Gerät zeichnen: Story (1080 × 1920) mit Halbzeit, Spielstand oder Endstand, Saisonrückblick (1080 × 1350). Kein Dienst, kein Upload.
import {SEASON} from './season.js';
import {shortDate} from './logic.js';
import {isOwn} from './match.js';
import {competitionName, winStamp} from './cup.js';
const W = 1080,
  H = 1350;
const load = src =>
  new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

function base(ctx, arena) {
  ctx.fillStyle = '#141415';
  ctx.fillRect(0, 0, W, H);
  if (arena) {
    const scale = Math.max(W / arena.width, (H * 0.62) / arena.height);
    ctx.globalAlpha = 0.55;
    ctx.drawImage(arena, (W - arena.width * scale) / 2, 0, arena.width * scale, arena.height * scale);
    ctx.globalAlpha = 1;
  }
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(12,12,13,.35)');
  g.addColorStop(0.55, 'rgba(12,12,13,.9)');
  g.addColorStop(1, '#141415');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
function text(ctx, value, x, y, font, color = '#f5f5f5', align = 'center') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}
function pill(ctx, value, x, y) {
  ctx.font = '500 40px Inter, sans-serif';
  const w = ctx.measureText(value).width + 64;
  ctx.fillStyle = '#ff790e';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 52, w, 76, 12);
  ctx.fill();
  text(ctx, value, x, y, '500 40px Inter, sans-serif', '#171717');
}
function footer(ctx, logo) {
  if (logo) ctx.drawImage(logo, 80, H - 150, 70, 70);
  text(ctx, 'Kadetten Fan-App · inoffiziell', 170, H - 102, '400 34px Inter, sans-serif', '#d4d4d8', 'left');
}

async function canvasWith(draw) {
  await document.fonts?.ready;
  const canvas = Object.assign(document.createElement('canvas'), {width: W, height: H});
  const ctx = canvas.getContext('2d');
  const [arena, logo] = await Promise.all([load('assets/bbc-arena.webp'), load('assets/kadetten-logo.png')]);
  base(ctx, arena);
  await draw(ctx, logo);
  footer(ctx, logo);
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}

// ---------- Story-Bilder «im Schnitt»: Halbzeit, Spielstand, Endstand (1080 × 1920) ----------
// Wichtiges bleibt zwischen y 250 und 1650, damit Instagram nichts überdeckt. Konzept: Design-Canvas «Teilbilder», Stil «kräftig».
const SW = 1080,
  SH = 1920;
const KIND_LABEL = {half: 'Halbzeit', live: 'Spielstand', end: 'Endstand'};

/**
 * scorer: bester Werfer der Kadetten {name, goals, photo}; nur beim Sieg, dann wird das Bild zum Plakat.
 * Inhalt des Story-Bilds (rein, getestet). kind: 'half' | 'live' | 'end'; game: {home, away, homeShort, awayShort, score, league, date};
 * minute: gespielte Minuten (nur 'live'); outcome und game.cupStage: für den Stempel beim Endstand.
 * Gibt null zurück, wenn kein gültiger Spielstand vorliegt.
 */
export function matchImageModel({kind, game, minute = null, outcome = null, scorer = null}) {
  const score = game?.score;
  if (!KIND_LABEL[kind] || !Array.isArray(score) || score.length !== 2 || !score.every(Number.isInteger)) return null;
  const side = (name, short, value) => ({name: short || name, score: value, own: isOwn(name)});
  return {
    kind,
    label: KIND_LABEL[kind],
    tag: [competitionName(game), game.date ? shortDate(game.date) : ''].filter(Boolean).join(' · ') || 'Kadetten',
    home: side(game.home, game.homeShort, score[0]),
    away: side(game.away, game.awayShort, score[1]),
    minute: kind === 'live' && Number.isFinite(minute) ? Math.floor(minute) : null,
    half:
      kind === 'end' && Array.isArray(game.half) && game.half.length === 2 && game.half.every(Number.isInteger)
        ? `Halbzeit ${game.half[0]}:${game.half[1]}`
        : '',
    scorer: kind === 'end' && outcome === 'S' && scorer?.photo && scorer.goals > 0 ? scorer : null,
    stamp: kind === 'end' && outcome === 'S' ? winStamp(game) : null,
    result: kind === 'end' && outcome && outcome !== 'S' ? (outcome === 'U' ? 'Unentschieden' : 'Niederlage') : null
  };
}

const INK = '#141415',
  HOT = '#ff8a4d';
/** Zeichnen mit der Schräge des Schnitts (skewX −8°) um den Punkt (x, y). */
function skew(ctx, x, y, draw) {
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, 0, -Math.tan((8 * Math.PI) / 180), 1, 0, 0);
  draw();
  ctx.restore();
}
const display = size => `italic 600 ${size}px 'Barlow Condensed', sans-serif`;

function wedge(ctx) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, SW, SH);
  const top = SH * 0.4,
    bottom = SH * 0.52;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(SW, 0);
  ctx.lineTo(SW, top);
  ctx.lineTo(0, bottom);
  ctx.closePath();
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, SW, SH * 0.5);
  g.addColorStop(0, '#ff7d26');
  g.addColorStop(0.5, '#ff5d00');
  g.addColorStop(1, '#f05600');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SW, SH);
  const glow = ctx.createRadialGradient(SW * 0.1, 0, 0, SW * 0.1, 0, SW * 0.7);
  glow.addColorStop(0, 'rgba(255,255,255,.25)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SW, SH);
  ctx.restore();
  // Streifenband an der Schnittkante
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, SH * 0.47);
  ctx.lineTo(SW, SH * 0.35);
  ctx.lineTo(SW, top);
  ctx.lineTo(0, bottom);
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(20,20,21,.8)';
  ctx.lineWidth = 17;
  for (let x = -SH; x < SW + SH; x += 43) {
    ctx.beginPath();
    ctx.moveTo(x, SH * 0.6);
    ctx.lineTo(x + SH * 0.6 * Math.tan((30 * Math.PI) / 180), 0);
    ctx.stroke();
  }
  ctx.restore();
}

function tag(ctx, value, x, y, fill = INK) {
  ctx.font = '600 34px Inter, sans-serif';
  const w = ctx.measureText(value.toUpperCase()).width + 56;
  skew(ctx, x, y, () => {
    ctx.fillStyle = fill;
    ctx.fillRect(0, -50, w, 76);
  });
  text(ctx, value.toUpperCase(), x + 28, y, '600 34px Inter, sans-serif', HOT, 'left');
}

function crestCircle(ctx, img, x, y, r) {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  if (img) {
    const s = (r * 1.35) / Math.max(img.width, img.height);
    ctx.drawImage(img, x - (img.width * s) / 2, y - (img.height * s) / 2, img.width * s, img.height * s);
  }
}

function storyFooter(ctx, logo) {
  skew(ctx, 80, 1660, () => {
    ctx.fillStyle = '#ff5d00';
    ctx.fillRect(0, -22, 46, 16);
  });
  text(ctx, 'Kadetten Fan-App · inoffiziell', 150, 1666, '400 34px Inter, sans-serif', '#d4d4d8', 'left');
  if (logo) ctx.drawImage(logo, SW - 150, 1620, 70, 70);
}

const CUT = Math.tan((8 * Math.PI) / 180) * SW; // Höhe des Schnitts über die ganze Breite
/** Fläche zwischen zwei Schnitten: links von y1 bis y2, rechts um den Schnitt höher. */
function slice(ctx, y1, y2) {
  ctx.beginPath();
  ctx.moveTo(0, y1);
  ctx.lineTo(SW, y1 - CUT);
  ctx.lineTo(SW, y2 - CUT);
  ctx.lineTo(0, y2);
  ctx.closePath();
}

/** Orange Fläche mit Strahlen wie auf der Siegerkarte der Spiel-Story. */
function winGround(ctx) {
  const g = ctx.createLinearGradient(0, 0, SW * 0.3, SH * 0.62);
  g.addColorStop(0, '#ff7d26');
  g.addColorStop(0.5, '#ff5d00');
  g.addColorStop(1, '#f05600');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SW, SH);
  const cx = SW / 2,
    cy = SH * 0.5,
    rays = ctx.createRadialGradient(cx, cy, 40, cx, cy, SH * 0.5);
  rays.addColorStop(0, 'rgba(255,255,255,.26)');
  rays.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rays;
  for (let a = 0; a < 360; a += 16) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, SH, (a * Math.PI) / 180, ((a + 6) * Math.PI) / 180);
    ctx.fill();
  }
}

/** Streifenband in Orange und Tinte entlang des Schnitts, obere Kante links bei y. */
function stripes(ctx, y, height) {
  ctx.save();
  slice(ctx, y, y + height);
  ctx.clip();
  ctx.fillStyle = '#ff5d00';
  ctx.fillRect(0, 0, SW, SH);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 22;
  for (let x = -SH; x < SW + SH; x += 52) {
    ctx.beginPath();
    ctx.moveTo(x, SH);
    ctx.lineTo(x + SH * Math.tan((30 * Math.PI) / 180), 0);
    ctx.stroke();
  }
  ctx.restore();
}

function stampAt(ctx, value, right, y, size) {
  ctx.font = display(size);
  const label = value.toUpperCase(),
    w = ctx.measureText(label).width + size * 0.9,
    h = size * 1.45;
  ctx.save();
  ctx.translate(right - w / 2, y);
  ctx.rotate((-7 * Math.PI) / 180);
  ctx.fillStyle = INK;
  ctx.fillRect(-w / 2 - 12, -h / 2 - 12, w + 24, h + 24);
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#ff5d00';
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  text(ctx, label, 0, size * 0.34, display(size), '#ff5d00');
  ctx.restore();
}

/** Grösste Schrift, mit der der Text in die Breite passt. */
function fit(ctx, value, size, width, font = display) {
  ctx.font = font(size);
  return Math.min(size, Math.floor((size * width) / ctx.measureText(value).width));
}

/** Beide Mannschaften als Zeilen mit Wappen und Toren auf dunklem Grund. */
function teamRows(ctx, model, crests) {
  [model.home, model.away].forEach((side, i) => {
    const y = 1340 + i * 130;
    crestCircle(ctx, crests[i], 128, y, 48);
    text(ctx, side.name, 210, y + 16, '600 46px Inter, sans-serif', '#ffffff', 'left');
    text(ctx, String(side.score), SW - 80, y + 26, display(84), side.own ? HOT : '#ffffff', 'right');
  });
}

/** Sieg: oben das Resultat auf Orange, unten der beste Werfer im Schnitt; ohne Bild stehen dort die Mannschaften. */
function drawPoster(ctx, model, photo, logo, crests) {
  const score = `${model.home.score}:${model.away.score}`,
    teams = `${model.home.name} – ${model.away.name}`,
    edge = 1150;
  winGround(ctx);
  tag(ctx, model.tag, 80, 320);
  const size = fit(ctx, score, 520, 940);
  text(ctx, score, 72, 740 + 16, display(size), 'rgba(255,255,255,.3)', 'left');
  text(ctx, score, 72, 740, display(size), INK, 'left');
  crests.forEach((img, i) => crestCircle(ctx, img, 128 + i * 112, 852, 48));
  const bold = px => `600 ${px}px Inter, sans-serif`,
    teamSize = fit(ctx, teams, 46, 640, bold);
  text(ctx, teams, 320, model.half ? 842 : 868, bold(teamSize), INK, 'left');
  if (model.half) text(ctx, model.half, 320, 896, '400 38px Inter, sans-serif', INK, 'left');
  ctx.save();
  slice(ctx, edge, SH + CUT + 10);
  ctx.clip();
  ctx.fillStyle = photo ? '#000000' : INK;
  ctx.fillRect(0, 0, SW, SH);
  if (photo) {
    // Doppelte Grösse des Originals, damit das Bild auf dem Telefon scharf genug bleibt; nach rechts gerückt, links steht der Text.
    const h = 800,
      w = (photo.width * h) / photo.height;
    ctx.drawImage(photo, (SW - w) / 2 + 170, SH - h, w, h);
    const shade = ctx.createLinearGradient(0, SH - 560, 0, SH - 200);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,.82)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, SW, SH);
  }
  ctx.restore();
  stripes(ctx, edge, 44);
  stampAt(ctx, model.stamp, SW - 80, edge - CUT - 6, fit(ctx, model.stamp.toUpperCase(), 92, 520));
  if (!photo) {
    teamRows(ctx, model, crests);
    storyFooter(ctx, logo);
    return;
  }
  const goals = String(model.scorer.goals);
  text(ctx, goals, 72, 1590, display(300), '#ff5d00', 'left');
  ctx.font = display(300);
  const x = 72 + ctx.measureText(goals).width + 36,
    nameSize = fit(ctx, model.scorer.name, 92, SW - 80 - x);
  text(ctx, model.scorer.goals === 1 ? 'Tor von' : 'Tore von', x, 1590 - nameSize, '600 44px Inter, sans-serif', '#ffffff', 'left');
  text(ctx, model.scorer.name, x, 1590, display(nameSize), '#ffffff', 'left');
  storyFooter(ctx, logo);
  text(ctx, 'Foto: kadettensh.ch', 150, 1712, '400 28px Inter, sans-serif', '#b0b0b6', 'left');
}

/** Niederlage und Unentschieden: ruhig, ohne orange Fläche und Stempel. Orange bleibt nur die Zahl der Kadetten. */
function drawQuiet(ctx, model, logo, crests) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, SW, SH);
  ctx.save();
  slice(ctx, 1240, SH + CUT);
  ctx.clip();
  ctx.fillStyle = '#232326';
  ctx.fillRect(0, 0, SW, SH);
  ctx.restore();
  tag(ctx, model.tag, 80, 320, '#2a2a2d');
  text(ctx, model.result, 76, 520, display(fit(ctx, model.result, 150, 920)), '#ffffff', 'left');
  const parts = [
      [String(model.home.score), model.home.own ? HOT : '#ffffff'],
      [':', '#8e8e93'],
      [String(model.away.score), model.away.own ? HOT : '#ffffff']
    ],
    size = fit(ctx, parts.map(p => p[0]).join(''), 480, 920);
  let x = 72;
  for (const [value, color] of parts) {
    text(ctx, value, x, 960, display(size), color, 'left');
    x += ctx.measureText(value).width;
  }
  if (model.half) text(ctx, model.half, 80, 1050, '400 42px Inter, sans-serif', '#b0b0b6', 'left');
  teamRows(ctx, model, crests);
  storyFooter(ctx, logo);
}

/** Story-Bild 1080 × 1920 aus einem Modell von matchImageModel. crests: [Heimwappen, Auswärtswappen] (Pfade). */
export async function matchImage(model, crests = []) {
  if (!model) return null;
  await Promise.all([document.fonts?.load("italic 600 100px 'Barlow Condensed'"), document.fonts?.load('600 34px Inter')].filter(Boolean));
  await document.fonts?.ready;
  const canvas = Object.assign(document.createElement('canvas'), {width: SW, height: SH});
  const ctx = canvas.getContext('2d');
  const [logo, photo, home, away] = await Promise.all([
    load('assets/kadetten-logo.png'),
    model.scorer ? load(model.scorer.photo) : null,
    ...crests.map(src => (src ? load(src) : null))
  ]);
  const finish = () => new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (model.stamp) {
    drawPoster(ctx, model, photo, logo, [home, away]);
    return finish();
  }
  if (model.result) {
    drawQuiet(ctx, model, logo, [home, away]);
    return finish();
  }
  wedge(ctx);
  tag(ctx, model.tag, 80, 330);
  text(ctx, model.label.toUpperCase(), 80, 600, display(210), INK, 'left');
  const color = side => (side.own ? HOT : '#ffffff');
  if (model.kind === 'live') {
    if (model.minute !== null) text(ctx, `${model.minute}′`, 80, 860, display(240), INK, 'left');
    [model.home, model.away].forEach((side, i) => {
      const y = 1040 + i * 310;
      text(ctx, side.name.toUpperCase(), 80, y, '600 42px Inter, sans-serif', '#d4d4d8', 'left');
      text(ctx, String(side.score), 80, y + 230, display(300), color(side), 'left');
    });
  } else {
    const baseline = 1220,
      gap = 40,
      maxWidth = 940;
    // Zweistellige Zahlen werden verkleinert, bis sie in die Breite passen.
    let size = 540;
    const measure = () => {
      ctx.font = display(size);
      return [ctx.measureText(String(model.home.score)).width, ctx.measureText(String(model.away.score)).width, ctx.measureText(':').width];
    };
    let [wl, wr, wc] = measure();
    if (wl + wr + wc + 2 * gap > maxWidth) {
      size = Math.floor((size * maxWidth) / (wl + wr + wc + 2 * gap));
      [wl, wr, wc] = measure();
    }
    const x0 = (SW - (wl + gap + wc + gap + wr)) / 2,
      xr = x0 + wl + gap + wc + gap;
    ctx.globalAlpha = 0.4;
    text(ctx, String(model.home.score), x0, baseline + 14, display(size), '#ff5d00', 'left');
    text(ctx, String(model.away.score), xr, baseline + 14, display(size), '#ff5d00', 'left');
    ctx.globalAlpha = 1;
    text(ctx, String(model.home.score), x0, baseline, display(size), color(model.home), 'left');
    text(ctx, ':', x0 + wl + gap, baseline, display(size), HOT, 'left');
    text(ctx, String(model.away.score), xr, baseline, display(size), color(model.away), 'left');
    for (const [img, x, side] of [
      [home, 270, model.home],
      [away, 810, model.away]
    ]) {
      crestCircle(ctx, img, x, 1370, 95);
      text(ctx, side.name, x, 1530, '600 44px Inter, sans-serif');
    }
  }
  storyFooter(ctx, logo);
  return finish();
}

/** Saison- oder Halbzeitrückblick als Bild: Fan-Typ und bis zu vier Kennzahlen. tiles: [[Wert, Beschriftung], …]. */
export function recapCard({fan, tiles, title = 'Meine Saison', sub = ''}, season = SEASON) {
  return canvasWith(async ctx => {
    text(ctx, title, W / 2, 200, "600 120px 'Barlow Condensed', sans-serif");
    text(ctx, `Kadetten Schaffhausen · ${sub ? `${sub} ` : ''}${season}`, W / 2, 275, '400 40px Inter, sans-serif', '#d4d4d8');
    pill(ctx, fan.toUpperCase(), W / 2, 395);
    const shown = tiles.slice(0, 4);
    shown.forEach(([value, label], i) => {
      // Eine einzelne Kachel in der letzten Reihe steht mittig.
      const x = i === shown.length - 1 && i % 2 === 0 ? W / 2 : i % 2 ? 810 : 270,
        y = 610 + Math.floor(i / 2) * 320;
      ctx.fillStyle = 'rgba(255,255,255,.06)';
      ctx.beginPath();
      ctx.roundRect(x - 230, y - 160, 460, 280, 32);
      ctx.fill();
      // Lange Werte wie «Cupsieger» passen mit kleinerer Schrift in die Kachel.
      text(ctx, String(value), x, y + 20, `600 ${String(value).length > 6 ? 100 : 140}px 'Barlow Condensed', sans-serif`);
      text(ctx, label, x, y + 85, '400 32px Inter, sans-serif', '#d4d4d8');
    });
  });
}

/** Bild teilen (Systemdialog) oder herunterladen. */
export async function shareImage(blob, name, title) {
  if (!blob) return false;
  const file = new File([blob], name, {type: 'image/png'});
  try {
    if (navigator.canShare?.({files: [file]})) {
      await navigator.share({files: [file], title});
      return true;
    }
  } catch (error) {
    if (error?.name === 'AbortError') return true;
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), {href: url, download: name});
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}
