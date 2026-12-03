// Screenshot presets: jump the race to a fixed, photogenic moment so the
// screenshots are real renders of the game code, not staged pictures.
// ?shot=start shows the menu and the grid, ?shot=race a mid-race fight,
// ?shot=finish the final straight, ?shot=results the podium table.

import { STATE } from './game.js';
import { nearestSample, pointAhead } from './track.js';

// Put one car at a point `rel` (0..1) around the lap, on its own lane.
function placeCarAt(game, car, lap, rel, lateral, speed) {
  const m = game.samples.length;
  const index = Math.floor((((game.startIndex + rel * m) % m) + m) % m);
  const at = pointAhead(game.samples, index, 0, lateral);
  car.x = at.x;
  car.y = at.y;
  car.angle = at.angle;
  car.speed = speed;
  const near = nearestSample(game.samples, car.x, car.y, index);
  car.trackIndex = near.index;
  car.trackDist = near.dist;
  car.lap = lap;
  car.checkpoints = rel < 0.25 ? 0 : rel < 0.5 ? 1 : rel < 0.75 ? 2 : 3;
  car.prevRel = game.relativeIndex(car);
  car.lapStartMs = game.raceMs - 45000; // mid-lap when the shot was taken
  car.progress = game.computeProgress(car);
}

export function seedShot(game, shot) {
  if (shot === 'start') {
    game.toMenu();
    return true;
  }
  if (shot === 'race') {
    game.startRace();
    game.state = STATE.RACING;
    game.frozen = true;
    game.raceMs = 75400;
    game.bestLapMs = 61234;
    game.lastLapMs = 62310;
    // A four-car fight through the northern S-curves, lap 2, spread out
    // along the road so each car reads on its own.
    const spots = [
      { lap: 2, rel: 0.60, lateral: -24, speed: 505 },
      { lap: 2, rel: 0.585, lateral: 44, speed: 472 },
      { lap: 2, rel: 0.565, lateral: -52, speed: 461 },
      { lap: 2, rel: 0.55, lateral: 8, speed: 455 },
    ];
    game.cars.forEach((car, i) => {
      const s = spots[i];
      placeCarAt(game, car, s.lap, s.rel, s.lateral, s.speed);
    });
    return true;
  }
  if (shot === 'finish') {
    game.startRace();
    game.state = STATE.RACING;
    game.frozen = true;
    game.raceMs = 185400;
    game.bestLapMs = 60112;
    game.lastLapMs = 61200;
    game.showMessage('FINAL LAP', 100000);
    // The player leads down the main straight, the chequered line ahead.
    const spots = [
      { lap: 3, rel: 0.94, lateral: -12, speed: 530 },
      { lap: 3, rel: 0.925, lateral: 40, speed: 505 },
      { lap: 3, rel: 0.91, lateral: -44, speed: 498 },
      { lap: 2, rel: 0.99, lateral: 10, speed: 510 },
    ];
    game.cars.forEach((car, i) => {
      const s = spots[i];
      placeCarAt(game, car, s.lap, s.rel, s.lateral, s.speed);
    });
    return true;
  }
  if (shot === 'results') {
    game.startRace();
    game.state = STATE.FINISHED;
    game.frozen = true;
    game.raceMs = 194800;
    game.bestLapMs = 59880;
    game.lastLapMs = 60140;
    const times = [194800, 196300, 198900, 201200];
    game.cars.forEach((car, i) => {
      car.finished = true;
      car.finishMs = times[i];
      car.lap = 3;
      placeCarAt(game, car, 3, 0.02 + i * 0.01, -30 + i * 20, 0);
      car.progress = game.computeProgress(car);
    });
    game.finishOrder = [...game.cars];
    return true;
  }
  return false;
}
