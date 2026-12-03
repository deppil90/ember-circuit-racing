// Track geometry: a smooth closed centreline built from the control points,
// plus every query the cars and the race logic need (nearest sample, progress,
// curvature, distance from the asphalt).

import { TRACK_POINTS, TRACK_HALF_WIDTH } from './config.js';

const SAMPLES_PER_SEGMENT = 24;

// One Catmull-Rom point between p1 and p2, guided by p0 and p3.
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed spline into a dense list of centreline points, each with
// its heading and a curvature estimate (how sharply the road turns there).
export function buildCentreline() {
  const points = TRACK_POINTS;
  const n = points.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT);
      samples.push({ x, y, angle: 0, curve: 0 });
    }
  }
  const m = samples.length;
  for (let i = 0; i < m; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % m];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  // Curvature: the heading change over the next few samples, signed.
  for (let i = 0; i < m; i++) {
    const ahead = samples[(i + 10) % m];
    let d = ahead.angle - samples[i].angle;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    samples[i].curve = d;
  }
  return samples;
}

// The start/finish line sits on the southern straight, near x = 1100.
export function findStartIndex(samples) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const dx = samples[i].x - 1100;
    const dy = samples[i].y - 1350;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

// Nearest centreline sample to (x, y), searching a window around the hint so
// a car never snaps across the circuit. Returns { index, dist }.
export function nearestSample(samples, x, y, hint) {
  const m = samples.length;
  const window = 48;
  let best = hint;
  let bestDist = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = (((hint + k) % m) + m) % m;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestDist) };
}

// True when the car is off the asphalt (beyond the half-width).
export function isOffTrack(dist) {
  return dist > TRACK_HALF_WIDTH - 6;
}

// Push a car that has left the road back inside the barrier line and report
// how hard it hit, for the scrape sound and the speed cut.
export function clampToTrack(samples, car) {
  const edge = TRACK_HALF_WIDTH + 16;
  if (car.trackDist <= edge) return 0;
  const s = samples[car.trackIndex];
  const nx = (car.x - s.x) / car.trackDist;
  const ny = (car.y - s.y) / car.trackDist;
  car.x = s.x + nx * edge;
  car.y = s.y + ny * edge;
  const hit = Math.min(1, (car.trackDist - edge) / 40 + 0.3);
  return hit;
}

// A point on the centreline `ahead` samples past `index`, shifted sideways
// by `lateral` pixels (positive = left of travel).
export function pointAhead(samples, index, ahead, lateral) {
  const m = samples.length;
  const s = samples[(((index + ahead) % m) + m) % m];
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  return { x: s.x + nx * lateral, y: s.y + ny * lateral, angle: s.angle };
}
