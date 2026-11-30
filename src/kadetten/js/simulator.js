// Koordinaten in Metern ab Tormitte, Höhe ab Hallenboden. Zeit in Sekunden.
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const ease = t => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t));
export function target(dx, up, width) {
  return [clamp((dx / width) * 5, -1.78, 1.78), clamp((up / width) * 6 - 0.12, 0.04, 2.28)];
}
export function keeper(time, side) {
  const lean = ease((time - 0.35) / 0.65);
  const push = ease((time - 0.95) / 0.45);
  const x = side * (0.15 * lean + 0.54 * push);
  const limb = (a, b, r, color) => ({a, b, r, color});
  const parts = [];
  for (const s of [-1, 1]) {
    const stretch = s === side ? push : 0;
    const hip = [x + s * 0.11, 0.87],
      knee = [x + s * (0.2 + 0.19 * stretch), 0.49 - 0.12 * stretch],
      shoe = [x + s * (0.25 + 0.52 * stretch), 0.1];
    parts.push(
      limb(hip, knee, 0.105, '#242d41'),
      limb(knee, shoe, 0.09, '#293449'),
      limb(shoe, [shoe[0] + s * 0.075, 0.085], 0.075, '#e8edf3')
    );
  }
  parts.push(limb([x, 0.91], [x + side * 0.05 * lean, 1.38], 0.2, '#214fa2'));
  for (const s of [-1, 1]) {
    const shoulder = [x + s * 0.17, 1.41],
      elbow = [x + s * (0.39 + 0.12 * push), 1.51],
      hand = [x + s * (0.42 + 0.27 * push), 1.8 - 0.19 * push];
    parts.push(limb(shoulder, elbow, 0.079, '#245ab1'), limb(elbow, hand, 0.061, '#3269bc'), limb(hand, hand, 0.066, '#dcaa87'));
  }
  const head = [x + side * 0.06 * lean, 1.68];
  parts.push(limb(head, head, 0.123, '#dcaa87'));
  return parts;
}
const depth = 0.82;
export function flight(aim, fraction) {
  return [aim[0] * fraction, 1.48 + (aim[1] - 1.48) * fraction + 0.18 * fraction * (1 - fraction)];
}
export function simulate(aim, speed, age, side) {
  const duration = 7 / clamp(speed, 9, 28),
    contactTime = duration * depth;
  const p = flight(aim, depth);
  const hit = keeper(age + contactTime, side).some(({a, b, r}) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1];
    const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t) <= r + 0.09;
  });
  const [x, y] = aim;
  const frame = (Math.abs(Math.abs(x) - 1.54) <= 0.13 && y <= 2.17) || (Math.abs(y - 2.04) <= 0.13 && Math.abs(x) <= 1.67);
  const result = hit ? 'Parade' : frame ? 'Pfosten / Latte' : Math.abs(x) < 1.5 && y < 2 ? 'Tor' : 'Daneben';
  return {aim, duration, contact: hit ? depth : 1, result};
}
