import {keeper, flight, simulate, target} from './simulator.js';
import {SHOTS} from './duell.js';
export function newSimulation() {
  return {results: [], since: performance.now(), side: Math.random() < 0.5 ? -1 : 1, shot: null};
}
function project([x, y], z) {
  const scale = 105 / (0.47 + 0.53 * z);
  return [200 + x * scale, 108 + (1.55 - y) * scale];
}
export function mountSimulator(canvas, state, finish) {
  const ctx = canvas.getContext('2d');
  const scale = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = 400 * scale;
  canvas.height = 360 * scale;
  ctx.scale(scale, scale);
  let drag = null,
    frame;
  const report = canvas.parentElement.querySelector('[role=status]');
  function line(a, b, color, width) {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function dot(p, r, color) {
    ctx.beginPath();
    ctx.arc(...p, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function draw(now) {
    const shot = state.shot;
    const age = (now - state.since) / 1000;
    const elapsed = shot ? (now - shot.at) / 1000 : 0;
    ctx.fillStyle = '#182331';
    ctx.fillRect(0, 0, 400, 360);
    ctx.fillStyle = '#285461';
    ctx.fillRect(0, 221, 400, 139);
    const goal = p => project(p, 1);
    for (let i = -15; i <= 15; i++) line(goal([i / 10, 0]), goal([i / 10, 2]), '#354452', 1);
    for (let i = 0; i <= 20; i++) line(goal([-1.5, i / 10]), goal([1.5, i / 10]), '#354452', 1);
    ctx.lineCap = 'butt';
    for (const x of [-1.54, 1.54])
      for (let i = 0; i < 10; i++) line(goal([x, i * 0.205]), goal([x, (i + 1) * 0.205]), i % 2 ? '#ce5147' : '#f4efe7', 8);
    for (let i = 0; i < 15; i++)
      line(goal([-1.58 + (i * 3.16) / 15, 2.04]), goal([-1.58 + ((i + 1) * 3.16) / 15, 2.04]), i % 2 ? '#ce5147' : '#f4efe7', 8);
    ctx.lineCap = 'round';
    for (const {a, b, r, color} of keeper(age, state.side)) {
      const pa = project(a, 0.82),
        pb = project(b, 0.82),
        radius = (r * 105) / (0.47 + 0.53 * 0.82);
      line(pa, pb, color, 2 * radius);
      dot(pa, radius, color);
      dot(pb, radius, color);
    }
    let ball = [200, 319],
      radius = 14;
    if (shot) {
      const fraction = Math.min(shot.contact, elapsed / shot.duration);
      ball = project(flight(shot.aim, fraction), fraction);
      radius = 10 / (0.47 + 0.53 * fraction);
      const after = Math.max(0, elapsed - shot.duration * shot.contact);
      if (after) {
        if (shot.result === 'Parade' || shot.result === 'Pfosten / Latte') {
          ball[0] += Math.sign(shot.aim[0] || 1) * 75 * after;
          ball[1] += 85 * after * after;
        }
        report.textContent = shot.result;
      }
      if (after > 0.85) {
        state.results.push(shot.result);
        state.shot = null;
        state.since = now;
        state.side = Math.random() < 0.5 ? -1 : 1;
        finish();
        return;
      }
    }
    if (drag?.aim) {
      const p = goal(drag.aim);
      dot(p, 5, 'white');
      dot(p, 2, '#ff802c');
    }
    dot(ball, radius, '#ff922f');
    line([ball[0] - radius * 0.7, ball[1] - radius * 0.25], [ball[0] + radius * 0.7, ball[1] + radius * 0.25], '#8c461d', 2);
    frame = requestAnimationFrame(draw);
  }
  function release(aim, speed) {
    if (state.shot || state.results.length >= SHOTS) return;
    const now = performance.now();
    state.shot = {...simulate(aim, speed, (now - state.since) / 1000, state.side), at: now};
  }
  canvas.onpointerdown = e => {
    if (state.shot || drag || e.button !== 0) return;
    const box = canvas.getBoundingClientRect();
    if ((e.clientY - box.top) / box.height < 0.66) return;
    canvas.setPointerCapture(e.pointerId);
    drag = {id: e.pointerId, x: e.clientX, y: e.clientY, w: box.width, samples: [[e.timeStamp, e.clientX, e.clientY]]};
  };
  function sample(e) {
    const d = drag;
    d.aim = target(e.clientX - d.x, d.y - e.clientY, d.w);
    d.samples.push([e.timeStamp, e.clientX, e.clientY]);
    while (d.samples.length > 1 && d.samples[0][0] < e.timeStamp - 120) d.samples.shift();
  }
  canvas.onpointermove = e => {
    if (drag?.id === e.pointerId) sample(e);
  };
  canvas.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    sample(e);
    const d = drag;
    drag = null;
    if (d.y - e.clientY < 5) return;
    const [at, x, y] = d.samples[0];
    release(d.aim, 9 + (Math.hypot(e.clientX - x, e.clientY - y) / d.w / Math.max(0.016, (e.timeStamp - at) / 1000)) * 8);
  };
  canvas.onpointercancel = canvas.onlostpointercapture = () => {
    drag = null;
  };
  let keyboard = [0, 1];
  canvas.onkeydown = e => {
    if (state.shot) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      drag = null;
      release(keyboard, 18);
      return;
    }
    const delta = {ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12]}[e.key];
    if (delta) {
      e.preventDefault();
      keyboard = target((keyboard[0] + delta[0]) / 5, (keyboard[1] + delta[1] + 0.12) / 6, 1);
      drag = {aim: keyboard};
    }
  };
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}
