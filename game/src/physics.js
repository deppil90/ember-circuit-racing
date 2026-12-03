// Arcade car physics: throttle, braking, steering that bites harder at
// speed, heavy drag on the sand outside the asphalt, and a scrape when the
// car hits the barrier line. No lateral slide model: the car always travels
// along its heading, which keeps the handling readable at a glance.

import { TRACK_HALF_WIDTH } from './config.js';
import { clampToTrack, nearestSample } from './track.js';

export function createCar(def, x, y, angle) {
  return {
    def,
    x,
    y,
    angle,
    speed: 0,
    trackIndex: 0,
    trackDist: 0,
    lap: 1,
    checkpoints: 0,
    progress: 0,
    finished: false,
    finishMs: null,
    offTrack: false,
    drifting: false,
    steerVisual: 0,
    lapStartMs: 0,
  };
}

// One physics step for any car. `control` is { steer: -1..1, throttle, brake }.
export function updateCar(car, control, dt, samples, audio) {
  const def = car.def;
  const wasOffTrack = car.offTrack;

  if (control.throttle) car.speed += def.accel * dt;
  if (control.brake) {
    car.speed -= (car.speed > 20 ? 620 : 260) * dt;
  }
  // A finished car rolls to a stop and stays stopped, never reversing.
  if (control.stop) {
    const decel = 500 * dt;
    car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), decel);
  }
  // Drag: light on asphalt, brutal on sand.
  const drag = car.offTrack ? 260 : 42;
  car.speed -= car.speed * (drag / 1000) * dt * 3;
  // Rolling resistance so a coasting car settles instead of creeping forever.
  if (!control.throttle && !control.brake) {
    car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), 90 * dt);
  }

  const maxForward = car.offTrack ? 190 : def.topSpeed;
  const maxReverse = 170;
  if (car.speed > maxForward) car.speed = maxForward;
  if (car.speed < -maxReverse) car.speed = -maxReverse;

  // Steering: full lock at low speed, easing off as speed rises so the car
  // stays controllable on the straight; reverse flips the steering.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 200);
  const direction = car.speed >= 0 ? 1 : -1;
  const turnRate = 2.9 * speedFactor * def.grip * direction;
  car.angle += control.steer * turnRate * dt;
  car.steerVisual += (control.steer - car.steerVisual) * Math.min(1, dt * 10);

  // Drift: hard steering at high speed leaves marks and scrubs speed.
  car.drifting =
    Math.abs(control.steer) > 0.7 && Math.abs(car.speed) > def.topSpeed * 0.62 && !car.offTrack;
  if (car.drifting) car.speed -= car.speed * 0.25 * dt;

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // Refresh where the car is on the circuit before testing the barrier.
  const near = nearestSample(samples, car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.trackDist = near.dist;

  // Barrier: hitting the track edge costs speed and makes a scrape.
  const hit = clampToTrack(samples, car);
  if (hit > 0 && Math.abs(car.speed) > 120) {
    car.speed *= 1 - 0.45 * hit;
    if (audio && car.def.isPlayer && hit > 0.5) audio.scrape();
  }
  car.offTrack = car.trackDist > TRACK_HALF_WIDTH - 6;
  if (car.offTrack && !wasOffTrack && audio && car.def.isPlayer) audio.scrape();
  return car;
}
