// The race itself: states, countdown, laps, timing, positions and results.
// One Game owns the cars, the clock and the messages the renderer shows.

import { CAR_DEFS, LAPS, COUNTDOWN_MS } from './config.js';
import { buildCentreline, findStartIndex, nearestSample, pointAhead } from './track.js';
import { createCar, updateCar } from './physics.js';
import { createRivalBrain, driveRival } from './ai.js';
import { mulberry32 } from './rng.js';

export const STATE = { MENU: 'menu', COUNTDOWN: 'countdown', RACING: 'racing', FINISHED: 'finished' };

export function formatTime(ms) {
  if (ms === null || ms === undefined) return '--:--.---';
  const total = Math.max(0, Math.floor(ms));
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

export class Game {
  constructor(audio) {
    this.audio = audio;
    this.samples = buildCentreline();
    this.startIndex = findStartIndex(this.samples);
    this.state = STATE.MENU;
    this.cars = [];
    this.brains = [];
    this.raceMs = 0;
    this.countdownMs = 0;
    this.countdownStep = -1;
    this.message = null;
    this.messageUntil = 0;
    this.skids = [];
    this.particles = [];
    this.bestLapMs = null;
    this.lastLapMs = null;
    this.frozen = false;
    this.finishOrder = [];
    this.resultsAtMs = 0;
    this.gridCamera = { x: 0, y: 0 };
    this.frozen = false;
    this.placeCarsOnGrid();
  }

  get player() {
    return this.cars[0];
  }

  // Put the four cars on the grid behind the start line, two by two.
  placeCarsOnGrid() {
    const m = this.samples.length;
    this.cars = [];
    this.brains = [];
    const rng = mulberry32(20261202);
    CAR_DEFS.forEach((def, i) => {
      const row = Math.floor(i / 2);
      const col = i % 2;
      const behind = 14 + row * 22;
      const lateral = col === 0 ? -38 : 38;
      const at = pointAhead(this.samples, this.startIndex, -behind, lateral);
      const car = createCar(def, at.x, at.y, at.angle);
      car.num = i + 1;
      const near = nearestSample(this.samples, car.x, car.y, this.startIndex);
      car.trackIndex = near.index;
      car.trackDist = near.dist;
      this.cars.push(car);
      if (!def.isPlayer) {
        const lane = (rng() - 0.5) * 70;
        this.brains.push(createRivalBrain(car, lane, 0.97 + rng() * 0.05));
      }
    });
    // The menu camera looks down the main straight at the grid.
    const s = this.samples[this.startIndex];
    this.gridCamera = { x: s.x, y: s.y };
  }

  startRace() {
    this.placeCarsOnGrid();
    this.state = STATE.COUNTDOWN;
    this.raceMs = 0;
    this.countdownMs = 0;
    this.countdownStep = -1;
    this.bestLapMs = null;
    this.lastLapMs = null;
    this.frozen = false;
    this.finishOrder = [];
    this.skids = [];
    this.particles = [];
    this.message = null;
    this.audio.unlock();
  }

  toMenu() {
    this.state = STATE.MENU;
    this.placeCarsOnGrid();
    this.audio.stopEngine();
  }

  showMessage(text, ms) {
    this.message = text;
    this.messageUntil = this.raceMs + ms;
  }

  // Total race distance covered, for positions and the rubber band.
  // Progress is measured relative to the start line, not sample zero.
  relativeIndex(car) {
    const m = this.samples.length;
    return (((car.trackIndex - this.startIndex) % m) + m) % m;
  }

  computeProgress(car) {
    const m = this.samples.length;
    const done = car.finished ? LAPS : car.lap - 1;
    return done * m + this.relativeIndex(car);
  }

  // A car crossed the start line after sweeping the quarter checkpoints.
  checkLap(car) {
    const m = this.samples.length;
    const rel = this.relativeIndex(car);
    const quarters = [Math.floor(m * 0.25), Math.floor(m * 0.5), Math.floor(m * 0.75)];
    if (car.checkpoints < 3 && Math.abs(rel - quarters[car.checkpoints]) < 14) {
      car.checkpoints++;
    }
    // Wrap: the relative index runs from near the end of the lap back to 0.
    if (car.checkpoints === 3 && rel < 30 && car.prevRel !== undefined && car.prevRel > m - 60) {
      car.checkpoints = 0;
      this.completeLap(car);
    }
    car.prevRel = rel;
  }

  completeLap(car) {
    // Each car times its own laps: a rival crossing the line must never
    // restart the player's lap clock.
    const lapMs = this.raceMs - car.lapStartMs;
    car.lapStartMs = this.raceMs;
    if (car.def.isPlayer) {
      this.lastLapMs = lapMs;
      if (this.bestLapMs === null || lapMs < this.bestLapMs) this.bestLapMs = lapMs;
      if (car.lap === LAPS) {
        this.finishCar(car);
        this.showMessage('FINISH!', 3000);
        this.audio.finishFanfare();
      } else if (car.lap === LAPS - 1) {
        this.showMessage('FINAL LAP', 2500);
        this.audio.lapChime();
      } else {
        this.showMessage(`LAP ${car.lap + 1}`, 1800);
        this.audio.lapChime();
      }
    } else if (car.lap === LAPS) {
      this.finishCar(car);
    }
    if (car.lap < LAPS) car.lap++;
    else if (!car.finished) car.lap = LAPS;
  }

  finishCar(car) {
    car.finished = true;
    car.finishMs = this.raceMs;
    car.speed = Math.min(car.speed, 220);
    this.finishOrder.push(car);
    if (this.cars.every((c) => c.finished)) {
      this.state = STATE.FINISHED;
      this.resultsAtMs = this.raceMs;
      this.audio.stopEngine();
    }
  }

  positionOf(car) {
    const order = [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishMs - b.finishMs;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    return order.indexOf(car) + 1;
  }

  update(dt, input) {
    // A frozen game (screenshot preset) renders its moment and never advances.
    if (this.frozen) return;
    const now = this.raceMs;
    if (this.state === STATE.COUNTDOWN) {
      this.countdownMs += dt * 1000;
      const step = Math.floor(this.countdownMs / 1000);
      if (step !== this.countdownStep) {
        this.countdownStep = step;
        this.audio.countdownBeep(step >= 3);
      }
      if (this.countdownMs >= COUNTDOWN_MS) {
        this.state = STATE.RACING;
        for (const car of this.cars) car.lapStartMs = 0;
        this.raceMs = 0;
      }
      return;
    }
    if (this.state !== STATE.RACING && this.state !== STATE.FINISHED) return;

    if (this.state === STATE.RACING) this.raceMs += dt * 1000;

    // Player.
    const player = this.player;
    const control = player.finished
      ? { steer: 0, throttle: false, brake: false, stop: true }
      : { steer: input.steer, throttle: input.throttle, brake: input.brake };
    updateCar(player, control, dt, this.samples, this.audio);
    if (!player.finished) this.checkLap(player);
    player.progress = this.computeProgress(player);
    this.leaveMarks(player, dt);

    // Rivals.
    for (const brain of this.brains) {
      const car = brain.car;
      const ctl = car.finished
        ? { steer: 0, throttle: false, brake: false, stop: true }
        : driveRival(brain, this.samples, player.progress, dt);
      updateCar(car, ctl, dt, this.samples, null);
      if (!car.finished) this.checkLap(car);
      car.progress = this.computeProgress(car);
      this.leaveMarks(car, dt);
    }

    // Engine sound follows the player's speed; skids rasp.
    this.audio.updateEngine(
      Math.abs(player.speed) / player.def.topSpeed,
      player.drifting || player.offTrack,
    );

    // Particles fade; skid marks fade slowly.
    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return p.life > 0;
    });
    this.skids = this.skids.filter((s) => {
      s.life -= dt * 0.12;
      return s.life > 0;
    });

    // Once the player is home, the stragglers get 25 seconds, then the
    // result is called in running order so the screen never hangs.
    if (player.finished && this.state === STATE.RACING) {
      const stragglers = this.cars.filter((c) => !c.finished);
      if (stragglers.length > 0 && this.raceMs - player.finishMs > 25000) {
        stragglers.sort((a, b) => b.progress - a.progress);
        for (const car of stragglers) this.finishCar(car);
      }
    }

    if (this.message && now > this.messageUntil) this.message = null;
  }

  leaveMarks(car, dt) {
    if (car.drifting) {
      const back = 20;
      const bx = car.x - Math.cos(car.angle) * back;
      const by = car.y - Math.sin(car.angle) * back;
      const px = -Math.sin(car.angle);
      const py = Math.cos(car.angle);
      for (const side of [-9, 9]) {
        this.skids.push({ x: bx + px * side, y: by + py * side, life: 1 });
      }
      if (this.skids.length > 900) this.skids.splice(0, this.skids.length - 900);
    }
    if (car.offTrack && Math.abs(car.speed) > 60) {
      for (let i = 0; i < 2; i++) {
        this.particles.push({
          x: car.x - Math.cos(car.angle) * 18 + (Math.random() - 0.5) * 20,
          y: car.y - Math.sin(car.angle) * 18 + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 40,
          vy: (Math.random() - 0.5) * 40,
          life: 0.7,
          maxLife: 0.7,
          size: 5 + Math.random() * 7,
          color: '#c9a06a',
        });
      }
    }
  }
}
