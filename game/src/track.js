// Track geometry for Nusantara Rush: the closed centreline is sampled from the
// control points with Catmull-Rom splines, then every query the game needs
// (nearest point, lap progress, off-track test, boost pads) is answered from
// that dense sample list.

import { TRACK_POINTS, BOOST_PADS, RACE } from './config.js';

// ---- centreline sampling -------------------------------------------------

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function sampleCentreline(points, perSegment = 24) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let s = 0; s < perSegment; s++) out.push(catmullRom(p0, p1, p2, p3, s / perSegment));
  }
  return out;
}

// Cumulative distance along the samples, so a sample index maps to metres.
export function cumulativeLengths(samples) {
  const lengths = [0];
  for (let i = 1; i <= samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i % samples.length];
    lengths.push(lengths[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return lengths;
}

export class Track {
  constructor() {
    this.samples = sampleCentreline(TRACK_POINTS);
    this.lengths = cumulativeLengths(this.samples);
    this.totalLength = this.lengths[this.samples.length];
    this.halfWidth = RACE.trackHalfWidth;
  }

  // Nearest sample to a world point, with lateral distance and heading.
  nearest(x, y) {
    let best = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < this.samples.length; i++) {
      const dx = this.samples[i][0] - x;
      const dy = this.samples[i][1] - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = i; }
    }
    const a = this.samples[best];
    const b = this.samples[(best + 1) % this.samples.length];
    const heading = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return { index: best, distance: Math.sqrt(bestD2), heading, point: a };
  }

  // Race progress of a world point: distance along the centreline, 0..total.
  progress(x, y) {
    const near = this.nearest(x, y);
    const i = near.index;
    const a = this.samples[i];
    const b = this.samples[(i + 1) % this.samples.length];
    const abx = b[0] - a[0];
    const aby = b[1] - a[1];
    const len2 = abx * abx + aby * aby || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * abx + (y - a[1]) * aby) / len2));
    return this.lengths[i] + t * (this.lengths[i + 1] - this.lengths[i]);
  }

  isOffTrack(x, y) {
    return this.nearest(x, y).distance > this.halfWidth;
  }

  // Centreline point a given distance ahead, used by the AI racing line.
  pointAt(distance) {
    const d = ((distance % this.totalLength) + this.totalLength) % this.totalLength;
    let lo = 0;
    let hi = this.lengths.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (this.lengths[mid] <= d) lo = mid; else hi = mid;
    }
    const span = this.lengths[lo + 1] - this.lengths[lo] || 1;
    const t = (d - this.lengths[lo]) / span;
    const a = this.samples[lo];
    const b = this.samples[(lo + 1) % this.samples.length];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }

  headingAt(distance) {
    const p = this.pointAt(distance);
    const q = this.pointAt(distance + 12);
    return Math.atan2(q[1] - p[1], q[0] - p[0]);
  }

  // Curvature ahead: how sharply the road bends in the next stretch, 0..1.
  // The AI brakes early when this is high — corners reward braking early.
  bendAhead(distance, lookAhead = 260) {
    const h0 = this.headingAt(distance);
    const h1 = this.headingAt(distance + lookAhead);
    let diff = h1 - h0;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    return Math.min(1, Math.abs(diff) / 1.6);
  }

  onBoostPad(x, y) {
    const prog = this.progress(x, y);
    const frac = prog / this.totalLength;
    for (const pad of BOOST_PADS) {
      const span = RACE.boostPadLength / this.totalLength;
      if (Math.abs(frac - pad.at) < span / 2) return true;
    }
    return false;
  }

  // ---- drawing -----------------------------------------------------------

  draw(ctx) {
    const s = this.samples;
    const n = s.length;
    const path = (inset) => {
      ctx.beginPath();
      ctx.moveTo(s[0][0], s[0][1]);
      for (let i = 1; i <= n; i++) ctx.lineTo(s[i % n][0], s[i % n][1]);
      ctx.closePath();
      return inset;
    };

    // Kerb: a wide red-white band under the asphalt edge.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#d8d3c3';
    ctx.lineWidth = (this.halfWidth + RACE.kerbWidth) * 2;
    path(); ctx.stroke();
    // Asphalt.
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = this.halfWidth * 2;
    path(); ctx.stroke();
    // Centre dashes.
    ctx.strokeStyle = '#e8e4d2';
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 34]);
    path(); ctx.stroke();
    ctx.setLineDash([]);

    // Red-white kerb ticks along both edges.
    ctx.lineWidth = RACE.kerbWidth;
    for (let i = 0; i < n; i += 2) {
      const a = s[i];
      const b = s[(i + 1) % n];
      const nx = -(b[1] - a[1]);
      const ny = b[0] - a[0];
      const nl = Math.hypot(nx, ny) || 1;
      const ux = nx / nl;
      const uy = ny / nl;
      const red = Math.floor(i / 2) % 2 === 0;
      ctx.strokeStyle = red ? '#d23b2e' : '#f2efe6';
      ctx.beginPath();
      ctx.moveTo(a[0] + ux * this.halfWidth, a[1] + uy * this.halfWidth);
      ctx.lineTo(a[0] + ux * (this.halfWidth + RACE.kerbWidth), a[1] + uy * (this.halfWidth + RACE.kerbWidth));
      ctx.stroke();
    }

    this.drawBoostPads(ctx);
    this.drawStartLine(ctx);
  }

  drawBoostPads(ctx) {
    for (const pad of BOOST_PADS) {
      const centre = this.pointAt(pad.at * this.totalLength);
      const heading = this.headingAt(pad.at * this.totalLength);
      ctx.save();
      ctx.translate(centre[0], centre[1]);
      // Keep the label upright: flip it when the road runs right-to-left.
      ctx.rotate(Math.cos(heading) < 0 ? heading + Math.PI : heading);
      ctx.fillStyle = 'rgba(46, 204, 113, 0.85)';
      ctx.fillRect(-RACE.boostPadLength / 2, -this.halfWidth + 6, RACE.boostPadLength, this.halfWidth * 2 - 12);
      ctx.fillStyle = '#0b3d2e';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BOOST', 0, 0);
      ctx.restore();
    }
  }

  drawStartLine(ctx) {
    const p = this.samples[0];
    const q = this.samples[1];
    const heading = Math.atan2(q[1] - p[1], q[0] - p[0]);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(heading);
    // Chequered finish line across the asphalt.
    const rows = 2;
    const cols = 8;
    const cell = (this.halfWidth * 2) / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f2e8';
        ctx.fillRect(-14 + r * 14, -this.halfWidth + c * cell, 14, cell);
      }
    }
    ctx.restore();
  }
}
