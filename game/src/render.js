// Rendering for Nusantara Rush: the island backdrop (sea, sand, grass, palm
// grove), the track, the cars and particles, and every screen — the HUD with
// lap counter, speed readout, position and times; the title screen with the
// whole track on show; the countdown; and the results table.

import { WORLD, RACE, CARS } from './config.js';

// Deterministic scenery from a seed, so the island never rearranges itself.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Renderer {
  constructor(canvas, track, seed) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.track = track;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.shake = 0;
    this.particles = [];
    const rnd = mulberry32(seed);
    this.palms = [];
    this.huts = [];
    this.buoys = [];
    for (let i = 0; i < 90; i++) {
      const x = rnd() * WORLD.width;
      const y = rnd() * WORLD.height;
      if (track.isOffTrack(x, y) && track.nearest(x, y).distance > 110) this.palms.push([x, y, rnd() * 6.28]);
    }
    for (let i = 0; i < 6; i++) {
      const x = 120 + rnd() * (WORLD.width - 240);
      const y = 60 + rnd() * 140;
      this.huts.push([x, y]);
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.buoys.push([WORLD.width / 2 + Math.cos(a) * 880, WORLD.height / 2 + Math.sin(a) * 500]);
    }
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.scale = Math.min(this.canvas.width / WORLD.width, this.canvas.height / WORLD.height) * 0.96;
    this.offsetX = (this.canvas.width - WORLD.width * this.scale) / 2;
    this.offsetY = (this.canvas.height - WORLD.height * this.scale) / 2;
  }

  toScreen(x, y) {
    return [this.offsetX + x * this.scale, this.offsetY + y * this.scale];
  }

  addSmoke(x, y, dust) {
    if (this.particles.length > 220) return;
    this.particles.push({ x, y, life: 0.7, max: 0.7, dust, r: 9 + Math.random() * 8 });
  }

  // ---- world -------------------------------------------------------------

  drawIsland() {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    // Sea.
    const sea = ctx.createLinearGradient(0, 0, W, H);
    sea.addColorStop(0, '#0e6b8f');
    sea.addColorStop(1, '#0a4f74');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, W, H);
    // Island: sand rim, then grass.
    const [cx, cy] = this.toScreen(WORLD.width / 2, WORLD.height / 2);
    const rx = WORLD.width * this.scale * 0.52;
    const ry = WORLD.height * this.scale * 0.52;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#e8d29a';
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5da244';
    ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.94, ry * 0.92, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Wave rings on the sand.
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 3;
    for (const [bx, by] of this.buoys) {
      const [sx, sy] = this.toScreen(bx, by);
      ctx.beginPath(); ctx.arc(sx, sy, 10 * this.scale, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#f2a007';
      ctx.beginPath(); ctx.arc(sx, sy, 5 * this.scale, 0, Math.PI * 2); ctx.fill();
    }
    // Beach huts on the north shore.
    for (const [hx, hy] of this.huts) {
      const [sx, sy] = this.toScreen(hx, hy);
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(sx - 14 * this.scale, sy - 8 * this.scale, 28 * this.scale, 16 * this.scale);
      ctx.fillStyle = '#d23b2e';
      ctx.beginPath();
      ctx.moveTo(sx - 18 * this.scale, sy - 8 * this.scale);
      ctx.lineTo(sx, sy - 22 * this.scale);
      ctx.lineTo(sx + 18 * this.scale, sy - 8 * this.scale);
      ctx.closePath(); ctx.fill();
    }
  }

  drawPalms() {
    const ctx = this.ctx;
    for (const [px, py, rot] of this.palms) {
      const [sx, sy] = this.toScreen(px, py);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rot);
      ctx.strokeStyle = '#7a4a21';
      ctx.lineWidth = 3 * this.scale;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -12 * this.scale); ctx.stroke();
      ctx.fillStyle = '#2f7d32';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 9 * this.scale, -12 * this.scale + Math.sin(a) * 5 * this.scale, 10 * this.scale, 4 * this.scale, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawParticles(dt) {
    const ctx = this.ctx;
    for (const p of this.particles) {
      p.life -= dt;
      const a = Math.max(0, p.life / p.max) * 0.55;
      const [sx, sy] = this.toScreen(p.x, p.y);
      ctx.fillStyle = p.dust ? `rgba(214, 196, 150, ${a})` : `rgba(230, 230, 230, ${a})`;
      ctx.beginPath();
      ctx.arc(sx, sy, p.r * this.scale * (1.6 - p.life / p.max), 0, Math.PI * 2);
      ctx.fill();
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  drawCars(cars) {
    for (const car of cars) car.draw(this.ctx);
  }

  // ---- HUD ----------------------------------------------------------------

  fmtTime(ms) {
    if (ms == null) return '--:--.---';
    const total = Math.floor(ms);
    const m = Math.floor(total / 60000);
    const s = Math.floor((total % 60000) / 1000);
    const mmm = total % 1000;
    return `${m}:${String(s).padStart(2, '0')}.${String(mmm).padStart(3, '0')}`;
  }

  drawHud(state) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const s = this.scale;
    ctx.save();
    // Top bar.
    ctx.fillStyle = 'rgba(8, 24, 18, 0.82)';
    ctx.fillRect(0, 0, W, 64);
    ctx.fillStyle = '#f2a007';
    ctx.fillRect(0, 64, W, 4);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(26 * s + 8)}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(`LAP ${Math.min(state.lap, RACE.laps)}/${RACE.laps}`, 18, 34);
    const speedKmh = Math.round(state.playerSpeed * 0.42);
    ctx.textAlign = 'center';
    ctx.fillStyle = state.boosting ? '#2ecc71' : '#ffffff';
    ctx.font = `bold ${Math.round(34 * s + 10)}px sans-serif`;
    ctx.fillText(`${speedKmh}`, W / 2 - 30, 34);
    ctx.font = `bold ${Math.round(14 * s + 6)}px sans-serif`;
    ctx.fillStyle = '#cfe8d8';
    ctx.fillText('km/h', W / 2 + 42, 36);
    if (state.boosting) {
      ctx.fillStyle = '#2ecc71';
      ctx.fillText('BOOST!', W / 2, 58);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(26 * s + 8)}px sans-serif`;
    ctx.fillText(`${state.position} / ${CARS.length}`, W - 18, 26);
    ctx.font = `${Math.round(13 * s + 6)}px sans-serif`;
    ctx.fillStyle = '#cfe8d8';
    ctx.fillText(`WAKTU ${this.fmtTime(state.raceTime)}`, W - 18, 52);
    // Lap times, bottom left.
    ctx.textAlign = 'left';
    ctx.font = `${Math.round(13 * s + 6)}px sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    let y = H - 66;
    state.lapTimes.forEach((t, i) => {
      ctx.fillText(`Putaran ${i + 1}   ${this.fmtTime(t)}`, 16, y);
      y += 20;
    });
    if (state.bestLap != null) {
      ctx.fillStyle = '#f2a007';
      ctx.fillText(`Terbaik   ${this.fmtTime(state.bestLap)}`, 16, y);
    }
    // Off-track warning.
    if (state.offTrack) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd23e';
      ctx.font = `bold ${Math.round(18 * s + 8)}px sans-serif`;
      ctx.fillText('KELUAR JALUR — KEMBALI KE ASPAL!', W / 2, H - 30);
    }
    ctx.restore();
  }

  // ---- screens ------------------------------------------------------------

  drawTitle(bestLap) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.fillStyle = 'rgba(5, 18, 13, 0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(H * 0.11)}px sans-serif`;
    ctx.fillText('NUSANTARA RUSH', W / 2, H * 0.20);
    ctx.fillStyle = '#f2a007';
    ctx.font = `bold ${Math.round(H * 0.035)}px sans-serif`;
    ctx.fillText('BALAP KEPULAUAN  •  3 PUTARAN  •  4 MOBIL', W / 2, H * 0.28);
    ctx.fillStyle = '#eaf6ee';
    ctx.font = `${Math.round(H * 0.028)}px sans-serif`;
    ctx.fillText('Panah / WASD untuk gas dan belok  •  Spasi untuk drift  •  R untuk ulang', W / 2, H * 0.34);
    ctx.fillText('Lewati garis finis setelah 3 putaran. Zona hijau memberi BOOST.', W / 2, H * 0.39);
    if (bestLap != null) {
      ctx.fillStyle = '#f2a007';
      ctx.fillText(`Putaran terbaikmu: ${this.fmtTime(bestLap)}`, W / 2, H * 0.45);
    }
    // Start button.
    const bw = 260;
    const bh = 64;
    const bx = W / 2 - bw / 2;
    const by = H * 0.56;
    ctx.fillStyle = '#e33e2b';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 12); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(H * 0.04)}px sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText('MULAI BALAPAN', W / 2, by + bh / 2);
    ctx.textBaseline = 'alphabetic';
    return { x: bx, y: by, w: bw, h: bh };
  }

  drawCountdown(n) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = n === 'GO!' ? '#2ecc71' : '#ffffff';
    ctx.font = `bold ${Math.round(H * 0.28)}px sans-serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 24;
    ctx.fillText(n, W / 2, H * 0.42);
    ctx.shadowBlur = 0;
    ctx.font = `bold ${Math.round(H * 0.035)}px sans-serif`;
    ctx.fillStyle = '#eaf6ee';
    ctx.fillText('SIAP-SIAP…', W / 2, H * 0.60);
    ctx.textBaseline = 'alphabetic';
  }

  drawResults(state) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.fillStyle = 'rgba(5, 18, 13, 0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    const title = state.position === 1 ? 'JUARA! 🏆' : state.position === 2 ? 'PODIUM 2!' : state.position === 3 ? 'PODIUM 3!' : 'FINIS!';
    ctx.fillStyle = '#f2a007';
    ctx.font = `bold ${Math.round(H * 0.09)}px sans-serif`;
    ctx.fillText(title, W / 2, H * 0.18);
    ctx.fillStyle = '#ffffff';
    ctx.font = `${Math.round(H * 0.032)}px sans-serif`;
    ctx.fillText(`Kamu finis di posisi ${state.position} dari ${CARS.length} — total ${this.fmtTime(state.raceTime)}`, W / 2, H * 0.27);
    // Standings table.
    const rows = state.standings;
    const tableW = 520;
    const rowH = 40;
    const tx = W / 2 - tableW / 2;
    let ty = H * 0.34;
    ctx.font = `bold ${Math.round(H * 0.028)}px sans-serif`;
    rows.forEach((row, i) => {
      const y = ty + i * rowH;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(tx, y, tableW, rowH - 4);
      ctx.fillStyle = row.isPlayer ? '#f2a007' : '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}.  ${row.name}${row.isPlayer ? '  (KAMU)' : ''}`, tx + 16, y + rowH / 2);
      ctx.textAlign = 'right';
      ctx.fillText(row.time == null ? 'DNF' : this.fmtTime(row.time), tx + tableW - 16, y + rowH / 2);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf6ee';
    ctx.font = `${Math.round(H * 0.028)}px sans-serif`;
    ctx.fillText('Tekan R atau klik untuk balapan lagi', W / 2, ty + rows.length * rowH + 46);
  }

  // ---- frame --------------------------------------------------------------

  render(state, cars, dt) {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Speed shake: the frame trembles a little at full speed.
    const shakeAmp = state.playerSpeed > 480 ? (state.playerSpeed - 480) / 140 : 0;
    const shx = (Math.random() - 0.5) * shakeAmp * 3;
    const shy = (Math.random() - 0.5) * shakeAmp * 3;
    ctx.save();
    ctx.translate(shx, shy);
    this.drawIsland();
    // World transform: world units -> screen pixels.
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);
    this.track.draw(ctx);
    this.drawPalms();
    this.drawParticles(dt);
    this.drawCars(cars);
    ctx.restore();
    ctx.restore();
    if (state.phase === 'race' || state.phase === 'countdown' || state.phase === 'finished') {
      this.drawHud(state);
    }
    if (state.phase === 'title') this.titleButton = this.drawTitle(state.bestLap);
    if (state.phase === 'countdown') this.drawCountdown(state.countdownText);
    if (state.phase === 'finished') this.drawResults(state);
  }
}
