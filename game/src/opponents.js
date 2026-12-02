// Rival AI for Nusantara Rush: each rival chases a point ahead on the racing
// line (its own lateral offset), brakes early when the road bends ahead, and
// eases off when it pulls too far clear so the field stays close all race.

import { RACE } from './config.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

export class RivalDriver {
  constructor(car, track, skill) {
    this.car = car;
    this.track = track;
    this.skill = skill; // { top, nerve, offset }
    this.lookAhead = 170;
  }

  // Returns { throttle, steer, handbrake } for this frame.
  drive(dt, playerProgress, myProgress) {
    const car = this.car;
    const track = this.track;
    const prog = track.progress(car.x, car.y);
    const ahead = track.pointAt(prog + this.lookAhead);
    const headingTo = track.headingAt(prog + this.lookAhead);

    // Aim at a point ahead on the racing line, shifted by this rival's offset.
    const nx = -Math.sin(headingTo);
    const ny = Math.cos(headingTo);
    const tx = ahead[0] + nx * this.skill.offset;
    const ty = ahead[1] + ny * this.skill.offset;
    const desired = Math.atan2(ty - car.y, tx - car.x);
    const steer = Math.max(-1, Math.min(1, angleDiff(desired, car.heading) * 2.2));

    // Brake early for corners: the sharper the bend ahead, the lower the
    // target speed. Nerve decides how late each rival dares to brake.
    const bend = track.bendAhead(prog, 300);
    const cornerSpeed = RACE.maxSpeed * this.skill.top * (1 - bend * 0.62 * this.skill.nerve);
    let target = cornerSpeed;

    // Rubber-band: a rival far ahead of the player lifts, one far behind
    // pushes, so the field stays close for the whole race.
    const gap = myProgress - playerProgress;
    if (gap > 500) target *= 0.94;
    else if (gap < -500) target *= 1.05;

    const forward = car.speedAlong();
    let throttle = 1;
    if (forward > target) throttle = forward > target + 60 ? -0.7 : 0;
    // Handbrake through hairpins when badly misaligned: a visible drift.
    const handbrake = bend > 0.75 && Math.abs(angleDiff(desired, car.heading)) > 0.9 && forward > 260;
    return { throttle, steer, handbrake };
  }
}
