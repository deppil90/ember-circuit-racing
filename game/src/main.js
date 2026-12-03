// Ember Circuit entry point: build the game, run the frame loop, wire the
// menus and the keyboard, and honour ?shot=<name> for screenshots.

import { VIEW } from './config.js';
import { Game, STATE } from './game.js';
import { Renderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { seedShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const audio = createAudio();
const game = new Game(audio);
const renderer = new Renderer(canvas);
const input = createInput(canvas);

renderer.build(game.samples, game.startIndex);

function fitCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

let paused = false;
let lastStatus = '';

function announce() {
  let text;
  if (game.state === STATE.MENU) text = 'Ember Circuit menu. Press Enter to start the race.';
  else if (game.state === STATE.COUNTDOWN) text = 'Race starting.';
  else if (game.state === STATE.FINISHED) text = `Race over. You finished P${game.positionOf(game.player)} of 4.`;
  else {
    const player = game.player;
    text = `Lap ${player.lap} of 3, position ${game.positionOf(player)} of 4, ${Math.round(Math.abs(player.speed) * 0.45)} kilometres per hour.`;
  }
  if (text !== lastStatus) {
    lastStatus = text;
    statusEl.textContent = text;
  }
}

function handleButtons() {
  const click = input.takeClick();
  if (!click) return;
  audio.unlock();
  if (paused) {
    paused = false;
    return;
  }
  // Buttons are laid out in the fixed 1280x800 view space.
  const vx = (click.x * VIEW.width) / canvas.width;
  const vy = (click.y * VIEW.height) / canvas.height;
  for (const b of renderer.uiButtons) {
    if (vx >= b.x && vx <= b.x + b.w && vy >= b.y && vy <= b.y + b.h) {
      if (b.label === 'START RACE' || b.label === 'RACE AGAIN') game.startRace();
      if (b.label === 'BACK TO MENU') game.toMenu();
      return;
    }
  }
}

function handleKeys() {
  if (input.wasPressed('enter')) {
    audio.unlock();
    if (game.state === STATE.MENU || game.state === STATE.FINISHED) game.startRace();
  }
  if (input.wasPressed('r')) {
    if (game.state === STATE.RACING || game.state === STATE.FINISHED || game.state === STATE.COUNTDOWN) {
      game.startRace();
    }
  }
  if (input.wasPressed('m')) audio.toggleMute();
  if (input.wasPressed('p') || input.wasPressed('escape')) {
    if (game.state === STATE.RACING || game.state === STATE.COUNTDOWN) paused = !paused;
    else if (game.state === STATE.FINISHED) game.toMenu();
  }
  input.consumePressed();
}

// A screenshot preset (?shot=race etc.) jumps straight to that moment.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) seedShot(game, shot);

// Debug handle for play-testing (read-only state, no network, no storage).
window.__emberCircuit = { game, renderer };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleKeys();
  handleButtons();
  if (!paused) game.update(dt, input);
  else audio.stopEngine();
  renderer.render(game, paused);
  announce();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
