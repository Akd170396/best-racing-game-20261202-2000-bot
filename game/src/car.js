// Car physics for Nusantara Rush: one arcade model shared by the player and
// the AI. Velocity is kept separate from heading so a car can slide: grip
// pulls velocity back toward the heading, handbraking drops the grip and the
// car drifts, leaving smoke. Off-track (grass/sand) caps the speed hard.

import { RACE } from './config.js';

export class Car {
  constructor(def, x, y, heading) {
    this.def = def;
    this.x = x;
    this.y = y;
    this.heading = heading;
    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
    this.drifting = false;
    this.offTrack = false;
    this.boosting = false;
    this.smokeTimer = 0;
    this.width = 20;
    this.length = 36;
  }

  speedAlong() {
    return this.vx * Math.cos(this.heading) + this.vy * Math.sin(this.heading);
  }

  // throttle: -1..1 (reverse at -1), steer: -1..1, handbrake: bool, dt seconds.
  update(throttle, steer, handbrake, dt, track) {
    const forward = this.speedAlong();
    const top = RACE.maxSpeed * this.def.top;
    this.offTrack = track.isOffTrack(this.x, this.y);
    this.boosting = !this.offTrack && track.onBoostPad(this.x, this.y);

    // Steering bites only while moving, and less at very high speed.
    const steerAuthority = Math.min(1, Math.abs(forward) / 90) * (1 - Math.min(0.45, Math.abs(forward) / (top * 2.4)));
    this.heading += steer * RACE.steerRate * steerAuthority * dt * (forward < 0 ? -1 : 1);

    // Engine force along the heading.
    let accel = 0;
    if (throttle > 0) accel = RACE.accel * throttle;
    else if (throttle < 0) {
      accel = forward > 30 ? -RACE.brake : RACE.accel * 0.55 * throttle;
    }
    this.vx += Math.cos(this.heading) * accel * dt;
    this.vy += Math.sin(this.heading) * accel * dt;

    // Rolling drag, stronger off-track.
    const drag = this.offTrack ? 2.4 : 0.55;
    this.vx -= this.vx * drag * dt;
    this.vy -= this.vy * drag * dt;

    // Grip: pull velocity toward the heading. Handbrake loosens it -> drift.
    this.drifting = handbrake && Math.abs(forward) > 160;
    const grip = this.drifting ? RACE.driftGrip : RACE.grip;
    const hx = Math.cos(this.heading);
    const hy = Math.sin(this.heading);
    const along = this.vx * hx + this.vy * hy;
    const px = -hy;
    const py = hx;
    const perp = this.vx * px + this.vy * py;
    const kept = perp * Math.exp(-grip * dt);
    this.vx = hx * along + px * kept;
    this.vy = hy * along + py * kept;

    // Speed caps: asphalt, grass, reverse and the boost pad.
    let cap = this.offTrack ? RACE.offTrackSpeed : top;
    if (this.boosting) cap = RACE.boostSpeed;
    const sp = Math.hypot(this.vx, this.vy);
    if (sp > cap) {
      this.vx *= cap / sp;
      this.vy *= cap / sp;
    }
    if (forward < -RACE.reverseSpeed) {
      const k = -RACE.reverseSpeed / forward;
      this.vx *= k;
      this.vy *= k;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.speed = Math.hypot(this.vx, this.vy);

    // Drift / off-track smoke, throttled so particles stay cheap.
    this.smokeTimer -= dt;
    if ((this.drifting || this.offTrack) && this.speed > 120 && this.smokeTimer <= 0) {
      this.smokeTimer = 0.05;
      return {
        x: this.x - hx * this.length * 0.5,
        y: this.y - hy * this.length * 0.5,
        dust: this.offTrack && !this.drifting,
      };
    }
    return null;
  }

  // ---- drawing: a top-down car with a silhouette per driver ------------

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.heading);
    const L = this.length;
    const W = this.width;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.roundRect(-L / 2 + 3, -W / 2 + 3, L, W, 7);
    ctx.fill();
    // Body.
    ctx.fillStyle = this.def.color;
    ctx.beginPath();
    ctx.roundRect(-L / 2, -W / 2, L, W, 7);
    ctx.fill();
    // Nose stripe and roof.
    ctx.fillStyle = this.def.dark;
    ctx.fillRect(-L / 2 + 4, -3, L - 10, 6);
    ctx.fillStyle = '#1b2430';
    ctx.beginPath();
    ctx.roundRect(-L / 2 + 12, -W / 2 + 4, 12, W - 8, 4);
    ctx.fill();
    // Windshield + rear window.
    ctx.fillStyle = '#9fd8ff';
    ctx.fillRect(L / 2 - 12, -W / 2 + 4, 5, W - 8);
    ctx.fillStyle = '#1b2430';
    ctx.fillRect(-L / 2 + 5, -W / 2 + 4, 4, W - 8);
    // Wheels.
    ctx.fillStyle = '#141414';
    const wy = W / 2 - 1;
    ctx.fillRect(-L / 2 + 4, -wy - 3, 8, 4);
    ctx.fillRect(-L / 2 + 4, wy - 1, 8, 4);
    ctx.fillRect(L / 2 - 12, -wy - 3, 8, 4);
    ctx.fillRect(L / 2 - 12, wy - 1, 8, 4);
    ctx.restore();
  }
}
