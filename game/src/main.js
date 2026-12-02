// Nusantara Rush — game loop and race state machine.
// Phases: title -> countdown -> race -> finished. Laps count only after the
// car has passed the far checkpoint, so cutting the start line cannot cheat.

import { WORLD, RACE, CARS, SCENERY_SEED } from './config.js';
import { Track } from './track.js';
import { Car } from './car.js';
import { RivalDriver } from './opponents.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { Renderer } from './render.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const track = new Track();
const input = new Input(canvas);
const sound = new SoundEngine();
const renderer = new Renderer(canvas, track, SCENERY_SEED);
// Demo mode (?demo=1): the player car drives itself, an attract mode that
// also lets the maker take screenshots of a real race in progress.
const DEMO = new URLSearchParams(location.search).has('demo');

function gridSlot(i) {
  // Grid slots behind the start line, staggered two by two.
  const start = track.samples[0];
  const next = track.samples[1];
  const heading = Math.atan2(next[1] - start[1], next[0] - start[0]);
  const back = 46 + Math.floor(i / 2) * 56;
  const side = i % 2 === 0 ? -30 : 30;
  const bx = start[0] - Math.cos(heading) * back - Math.sin(heading) * side;
  const by = start[1] - Math.sin(heading) * back + Math.cos(heading) * side;
  return { x: bx, y: by, heading };
}

function newRace() {
  const cars = CARS.map((def, i) => {
    const slot = gridSlot(i);
    return new Car(def, slot.x, slot.y, slot.heading);
  });
  const drivers = cars.slice(1).map((car, i) => new RivalDriver(car, track, CARS[i + 1]));
  const playerDriver = new RivalDriver(cars[0], track, CARS[0]);
  return {
    phase: 'countdown',
    demo: DEMO,
    playerDriver,
    countdown: RACE.countdownSeconds + 0.9,
    countdownText: '3',
    lastCount: 4,
    cars,
    drivers,
    // Per-car race progress: lapsDone * trackLength + progress along the lap.
    totalProgress: cars.map(() => 0),
    lapsDone: cars.map(() => 0),
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    raceTime: 0,
    bestLap: state.bestLap ?? null,
    // Per-car checkpoint: armed only when the car crosses the 70% mark going
    // forward. Cars start behind the line at ~97% progress, so a plain
    // "progress > 70%" test would arm it before the race even starts.
    checkpoint: cars.map(() => false),
    prevProgress: cars.map((c) => track.progress(c.x, c.y)),
    finishTimes: cars.map(() => null),
    standings: null,
    position: 4,
    playerSpeed: 0,
    boosting: false,
    offTrack: false,
  };
}

let state = {
  phase: 'title',
  cars: CARS.map((def, i) => {
    const slot = gridSlot(i);
    return new Car(def, slot.x, slot.y, slot.heading);
  }),
  lap: 1,
  lapTimes: [],
  raceTime: 0,
  bestLap: null,
  position: 4,
  playerSpeed: 0,
  boosting: false,
  offTrack: false,
  standings: [],
  countdownText: '3',
};

function announce(text) {
  statusEl.textContent = text;
}

function rankPosition() {
  const order = state.totalProgress
    .map((p, i) => ({ i, p: state.finishTimes[i] != null ? Infinity : p }))
    .sort((a, b) => b.p - a.p);
  return order.findIndex((o) => o.i === 0) + 1;
}

function updateRace(dt) {
  const player = state.cars[0];
  state.raceTime += dt * 1000;

  // Player controls (locked during the countdown). In demo mode the player
  // car drives itself on the racing line.
  const locked = state.phase === 'countdown';
  let throttle;
  let steer;
  let handbrake = false;
  if (state.demo) {
    const cmd = state.playerDriver.drive(dt, state.totalProgress[0], state.totalProgress[0]);
    throttle = locked ? 0 : cmd.throttle;
    steer = locked ? 0 : cmd.steer;
    handbrake = cmd.handbrake;
  } else {
    throttle = locked ? 0 : input.up ? 1 : input.down ? -1 : 0;
    steer = locked ? 0 : (input.left ? -1 : 0) + (input.right ? 1 : 0);
    handbrake = input.handbrake;
  }
  const smoke = player.update(throttle, steer, handbrake, dt, track);
  if (smoke) renderer.addSmoke(smoke.x, smoke.y, smoke.dust);

  // Rivals.
  state.drivers.forEach((driver, k) => {
    const car = state.cars[k + 1];
    const cmd = driver.drive(dt, state.totalProgress[0], state.totalProgress[k + 1]);
    const puff = car.update(cmd.throttle, cmd.steer, cmd.handbrake, dt, track);
    if (puff) renderer.addSmoke(puff.x, puff.y, puff.dust);
  });

  // Lap + checkpoint logic, per car. A lap counts only when the car crosses
  // the start line after passing the far checkpoint (70% of the lap), so
  // cutting across the line cannot cheat a lap.
  state.cars.forEach((car, i) => {
    const prog = track.progress(car.x, car.y);
    const prev = state.prevProgress[i];
    const wrapped = prev > track.totalLength * 0.8 && prog < track.totalLength * 0.2;
    // Arm the checkpoint only on a forward crossing of the 70% mark.
    if (prev < track.totalLength * 0.7 && prog >= track.totalLength * 0.7) {
      state.checkpoint[i] = true;
    }
    if (wrapped && state.checkpoint[i]) {
      state.checkpoint[i] = false;
      state.lapsDone[i]++;
      if (i === 0) {
        const lapMs = state.raceTime - state.lapStart;
        state.lapTimes.push(lapMs);
        if (state.bestLap == null || lapMs < state.bestLap) state.bestLap = lapMs;
        state.lapStart = state.raceTime;
        state.lap = Math.min(state.lapsDone[0] + 1, RACE.laps);
        announce(`Putaran ${state.lap} dari ${RACE.laps}`);
      }
    }
    state.totalProgress[i] = state.lapsDone[i] * track.totalLength + prog;
    state.prevProgress[i] = prog;
  });

  if (state.lapsDone[0] >= RACE.laps) {
    finishRace();
    return;
  }

  state.position = rankPosition();
  state.playerSpeed = player.speed;
  state.boosting = player.boosting;
  state.offTrack = player.offTrack;
  sound.setEngine(player.speed / RACE.maxSpeed, player.drifting, player.offTrack);
  if (player.boosting && !state.wasBoosting) sound.boost();
  state.wasBoosting = player.boosting;

  // Rivals that finish before the player keep a time for the standings.
  state.cars.forEach((car, i) => {
    if (i === 0 || state.finishTimes[i] != null) return;
    if (Math.floor(state.totalProgress[i] / track.totalLength) >= RACE.laps) {
      state.finishTimes[i] = state.raceTime + 1500 + i * 900;
    }
  });
}

function finishRace() {
  state.finishTimes[0] = state.raceTime;
  // Any rival still running is placed behind by an estimated gap.
  state.cars.forEach((car, i) => {
    if (state.finishTimes[i] == null) {
      state.finishTimes[i] = state.raceTime + 4000 + i * 2200;
    }
  });
  state.position = rankPosition();
  state.standings = CARS.map((def, i) => ({
    name: def.name,
    time: state.finishTimes[i],
    isPlayer: i === 0,
  })).sort((a, b) => a.time - b.time);
  // Final position comes from the standings table itself, not from the
  // live progress ranking (everyone has finished by now).
  state.position = state.standings.findIndex((row) => row.isPlayer) + 1;
  state.phase = 'finished';
  sound.fanfare();
  announce(`Finis! Posisi ${state.position} dari ${CARS.length}.`);
}

function update(dt) {
  if (state.phase === 'title') {
    if (DEMO) {
      // Attract mode: start by itself after a beat on the title screen.
      state.demoTimer = (state.demoTimer ?? 0) + dt;
      if (state.demoTimer > 0.8) {
        state = newRace();
        announce('Balapan dimulai! Tiga, dua, satu…');
      }
      return;
    }
    const click = input.consumeClick();
    if (input.confirm || (click && renderer.titleButton &&
        click.x >= renderer.titleButton.x && click.x <= renderer.titleButton.x + renderer.titleButton.w &&
        click.y >= renderer.titleButton.y && click.y <= renderer.titleButton.y + renderer.titleButton.h)) {
      sound.ensure();
      state = newRace();
      announce('Balapan dimulai! Tiga, dua, satu…');
    }
    return;
  }
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const shown = Math.ceil(state.countdown - 0.9);
    const text = state.countdown <= 0.9 ? 'GO!' : String(Math.max(1, shown));
    if (text !== state.countdownText) {
      state.countdownText = text;
      sound.countdownTick(text === 'GO!');
    }
    if (state.countdown <= 0) {
      state.phase = 'race';
      state.lapStart = 0;
      state.raceTime = 0;
      announce('GO! Gas!');
    }
    updateRace(dt);
    return;
  }
  if (state.phase === 'race') {
    if (input.restart) {
      state = newRace();
      return;
    }
    updateRace(dt);
    return;
  }
  if (state.phase === 'finished') {
    if (input.restart || input.confirm) {
      state = newRace();
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  renderer.render(state, state.cars, dt);
  requestAnimationFrame(frame);
}

function resize() {
  renderer.resize();
}
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
