// Ember Circuit configuration: the track shape, the cars and the race rules.
// Everything here is original: the circuit is drawn from these control points,
// the cars are fictional rivals with their own colours and handling.

export const WORLD = { width: 2400, height: 1600 };

// Control points of the closed circuit, in order of travel. The lap starts on
// the long southern straight, sweeps up the eastern side, snakes through the
// northern S-curves and dives back through the western hairpin.
export const TRACK_POINTS = [
  [500, 1350],
  [1100, 1350],
  [1900, 1350],
  [2150, 1150],
  [2150, 750],
  [1950, 450],
  [1500, 300],
  [1150, 380],
  [950, 600],
  [750, 450],
  [450, 350],
  [280, 650],
  [300, 1000],
  [380, 1200],
];

export const TRACK_HALF_WIDTH = 85; // asphalt half-width in world pixels
export const LAPS = 3;
export const COUNTDOWN_MS = 3000;

// Display conversion: world px/s to the km/h shown on the speedometer.
export const PX_PER_S_TO_KMH = 0.45;

// The four cars on the grid. The player drives the ember-orange car; the
// three rivals each have their own top speed and acceleration so the field
// stays close but plays differently.
export const CAR_DEFS = [
  { name: 'YOU', color: '#ff5a1f', dark: '#c73a08', accent: '#ffd23f', topSpeed: 545, accel: 410, grip: 1.0, isPlayer: true },
  { name: 'NOVA', color: '#19c2b8', dark: '#0d7d78', accent: '#e8fffb', topSpeed: 522, accel: 395, grip: 0.97, isPlayer: false },
  { name: 'VEX', color: '#9b5cff', dark: '#5f2ea8', accent: '#f2e6ff', topSpeed: 512, accel: 405, grip: 0.99, isPlayer: false },
  { name: 'JUNO', color: '#ffc93c', dark: '#b98a12', accent: '#fff6d8', topSpeed: 500, accel: 415, grip: 1.0, isPlayer: false },
];

export const VIEW = { width: 1280, height: 800 };
