// Rival drivers: each follows the racing line a little ahead of itself,
// brakes for corners, and runs its own pace. A small rubber band keeps the
// field close: a rival far behind the player finds a little extra speed, a
// rival far ahead eases off, so a race stays a race to the line.

import { pointAhead } from './track.js';

function angleDifference(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

export function createRivalBrain(car, laneOffset, aggression) {
  return { car, laneOffset, aggression, lookAhead: 26 };
}

// Decide throttle, brake and steering for one rival this frame.
export function driveRival(brain, samples, playerProgress, dt) {
  const car = brain.car;
  const m = samples.length;

  // Aim at a point up the road, on this rival's own lane.
  const target = pointAhead(samples, car.trackIndex, brain.lookAhead, brain.laneOffset);
  const wantAngle = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = angleDifference(wantAngle, car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Corner speed: look at how much the road turns ahead and brake for it.
  const ahead = samples[(car.trackIndex + 40) % m];
  const corner = Math.abs(ahead.curve);
  let targetSpeed = car.def.topSpeed * (1 - Math.min(0.55, corner * 1.15));

  // Rubber band against the player so the field never strings out.
  const gap = playerProgress - car.progress;
  if (gap > 500) targetSpeed *= 1 + Math.min(0.08, gap / 12000);
  if (gap < -500) targetSpeed *= 1 - Math.min(0.06, -gap / 12000);
  targetSpeed *= brain.aggression;

  const throttle = car.speed < targetSpeed;
  const brake = car.speed > targetSpeed * 1.12;
  return { steer, throttle, brake };
}
