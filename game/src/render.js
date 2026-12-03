// Everything the eye sees: the desert, the asphalt, the cars, the dust and
// the whole HUD (lap, position, timer, speedometer, minimap, messages).
// The camera follows the player's car, north-up, so the circuit's shape
// stays readable in every screenshot.

import { WORLD, TRACK_HALF_WIDTH, LAPS, VIEW, PX_PER_S_TO_KMH } from './config.js';
import { STATE, formatTime } from './game.js';
import { mulberry32 } from './rng.js';

const CAR_LENGTH = 46;
const CAR_WIDTH = 24;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.kerbs = [];
    this.background = null;
    this.uiButtons = [];
  }

  build(trackSamples, startIndex) {
    this.samples = trackSamples;
    this.startIndex = startIndex;
    this.buildBackground();
    // Kerb blocks where the road turns hard: alternating red and white
    // blocks along both edges so corners read at a glance.
    this.kerbs = [];
    for (let i = 0; i < trackSamples.length; i++) {
      const s = trackSamples[i];
      if (Math.abs(s.curve) < 0.10) continue;
      if (i % 3 !== 0) continue;
      const flip = Math.floor(i / 3) % 2 === 0;
      this.kerbs.push({ i, flip });
    }
  }

  buildBackground() {
    const bg = document.createElement('canvas');
    bg.width = WORLD.width;
    bg.height = WORLD.height;
    const ctx = bg.getContext('2d');
    const rng = mulberry32(777);

    // Sunset sand.
    const grad = ctx.createLinearGradient(0, 0, WORLD.width, WORLD.height);
    grad.addColorStop(0, '#e9b878');
    grad.addColorStop(0.5, '#dda35e');
    grad.addColorStop(1, '#cf8a4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    // Low sun glow in the north-west.
    const glow = ctx.createRadialGradient(320, 220, 40, 320, 220, 700);
    glow.addColorStop(0, 'rgba(255, 214, 130, 0.55)');
    glow.addColorStop(1, 'rgba(255, 214, 130, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    // Dune swells.
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = `rgba(190, 130, 70, ${0.10 + rng() * 0.12})`;
      ctx.beginPath();
      ctx.ellipse(rng() * WORLD.width, rng() * WORLD.height, 180 + rng() * 320, 40 + rng() * 70, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Speckles.
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = `rgba(120, 70, 25, ${0.05 + rng() * 0.10})`;
      ctx.fillRect(rng() * WORLD.width, rng() * WORLD.height, 2, 2);
    }
    // Cacti and rocks, kept clear of the asphalt.
    const nearTrack = (x, y) => {
      for (let i = 0; i < this.samples.length; i += 6) {
        const dx = this.samples[i].x - x;
        const dy = this.samples[i].y - y;
        if (dx * dx + dy * dy < (TRACK_HALF_WIDTH + 90) * (TRACK_HALF_WIDTH + 90)) return true;
      }
      return false;
    };
    for (let i = 0; i < 46; i++) {
      const x = 60 + rng() * (WORLD.width - 120);
      const y = 60 + rng() * (WORLD.height - 120);
      if (nearTrack(x, y)) continue;
      if (rng() < 0.55) this.drawCactus(ctx, x, y, 0.7 + rng() * 0.7);
      else this.drawRock(ctx, x, y, 10 + rng() * 26);
    }
    // Tyre stacks guarding the hairpin and the S-curves.
    for (const [x, y] of [[330, 820], [420, 520], [1010, 520], [1240, 300], [2060, 950]]) {
      this.drawTyreStack(ctx, x, y);
    }
    this.background = bg;
  }

  drawCactus(ctx, x, y, s) {
    ctx.fillStyle = '#3f7a3a';
    ctx.fillRect(x - 4 * s, y - 34 * s, 8 * s, 34 * s);
    ctx.fillRect(x - 16 * s, y - 24 * s, 12 * s, 6 * s);
    ctx.fillRect(x - 16 * s, y - 24 * s, 6 * s, 14 * s);
    ctx.fillRect(x + 4 * s, y - 18 * s, 12 * s, 6 * s);
    ctx.fillRect(x + 10 * s, y - 18 * s, 6 * s, 12 * s);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x - 4 * s, y - 34 * s, 3 * s, 34 * s);
  }

  drawRock(ctx, x, y, r) {
    ctx.fillStyle = '#8d7a68';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.25, y - r * 0.25, r * 0.5, r * 0.3, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawTyreStack(ctx, x, y) {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#22252b';
      ctx.beginPath();
      ctx.arc(x, y - i * 9, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a3f47';
      ctx.beginPath();
      ctx.arc(x, y - i * 9, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---- world drawing ----

  drawTrack(ctx) {
    const s = this.samples;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(s[0].x, s[0].y);
      for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
      ctx.closePath();
    };
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Runoff ring, then the asphalt, then the edge lines.
    ctx.strokeStyle = '#b98a5a';
    ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 26;
    path();
    ctx.stroke();
    ctx.strokeStyle = '#3c414d';
    ctx.lineWidth = TRACK_HALF_WIDTH * 2;
    path();
    ctx.stroke();
    ctx.strokeStyle = '#e8e4da';
    ctx.lineWidth = 4;
    ctx.setLineDash([]);
    // Edge lines: stroke the same path twice at the two offsets via a trick —
    // a slightly wider light stroke under a narrower dark one leaves two lines.
    ctx.strokeStyle = '#f2efe6';
    ctx.lineWidth = TRACK_HALF_WIDTH * 2 - 6;
    path();
    ctx.stroke();
    ctx.strokeStyle = '#43484f';
    ctx.lineWidth = TRACK_HALF_WIDTH * 2 - 16;
    path();
    ctx.stroke();

    // Centre dashes.
    ctx.strokeStyle = 'rgba(240, 236, 220, 0.55)';
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 34]);
    path();
    ctx.stroke();
    ctx.setLineDash([]);

    // Kerbs on the hard corners.
    for (const k of this.kerbs) {
      const p = s[k.i];
      const nx = -Math.sin(p.angle);
      const ny = Math.cos(p.angle);
      for (const side of [-1, 1]) {
        const cx = p.x + nx * side * (TRACK_HALF_WIDTH + 2);
        const cy = p.y + ny * side * (TRACK_HALF_WIDTH + 2);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(p.angle);
        ctx.fillStyle = k.flip ? '#d33a2c' : '#f2efe6';
        ctx.fillRect(-13, -7, 26, 14);
        ctx.restore();
      }
    }

    this.drawStartLine(ctx);
  }

  drawStartLine(ctx) {
    const p = this.samples[this.startIndex];
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    const cols = 12;
    const rows = 2;
    const cellW = (TRACK_HALF_WIDTH * 2) / cols;
    const cellH = 13;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f8f8f8';
        ctx.fillRect(-TRACK_HALF_WIDTH + c * cellW, -cellH + r * cellH, cellW + 0.5, cellH);
      }
    }
    // Gantry posts and banner over the line.
    ctx.fillStyle = '#22252b';
    ctx.fillRect(-TRACK_HALF_WIDTH - 8, -cellH - 46, 8, 46);
    ctx.fillRect(TRACK_HALF_WIDTH, -cellH - 46, 8, 46);
    ctx.fillStyle = '#ff5a1f';
    ctx.fillRect(-TRACK_HALF_WIDTH - 8, -cellH - 62, TRACK_HALF_WIDTH * 2 + 16, 18);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EMBER CIRCUIT', 0, -cellH - 53);
    ctx.restore();
  }

  drawSkids(ctx, skids) {
    ctx.fillStyle = 'rgba(20, 18, 16, 0.5)';
    for (const s of skids) {
      ctx.globalAlpha = Math.min(0.55, s.life * 0.55);
      ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  drawParticles(ctx, particles) {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.55;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - p.life / p.maxLife), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawCar(ctx, car) {
    const def = car.def;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
    roundRect(ctx, -CAR_LENGTH / 2 + 3, -CAR_WIDTH / 2 + 4, CAR_LENGTH, CAR_WIDTH, 7);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#141414';
    for (const [wx, wy] of [[-14, -13], [12, -13], [-14, 13], [12, 13]]) {
      roundRect(ctx, wx - 7 + car.steerVisual * (wx > 0 ? 2 : 0), wy - 4, 14, 8, 3);
      ctx.fill();
    }
    // Body.
    const grad = ctx.createLinearGradient(0, -CAR_WIDTH / 2, 0, CAR_WIDTH / 2);
    grad.addColorStop(0, def.color);
    grad.addColorStop(1, def.dark);
    ctx.fillStyle = grad;
    roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 7);
    ctx.fill();
    // Racing stripe and nose accent.
    ctx.fillStyle = def.accent;
    ctx.fillRect(-CAR_LENGTH / 2 + 6, -3, CAR_LENGTH - 14, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(CAR_LENGTH / 2 - 6, -CAR_WIDTH / 2 + 3, 3, CAR_WIDTH - 6);
    // Windshield and rear window.
    ctx.fillStyle = '#10151d';
    roundRect(ctx, 2, -CAR_WIDTH / 2 + 4, 12, CAR_WIDTH - 8, 3);
    ctx.fill();
    roundRect(ctx, -CAR_LENGTH / 2 + 5, -CAR_WIDTH / 2 + 4, 7, CAR_WIDTH - 8, 3);
    ctx.fill();
    // Number on the roof.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.num || 1), 0, 0);
    ctx.restore();

    // Name tag above the car.
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(def.name, car.x + 1, car.y - CAR_WIDTH / 2 - 7);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(def.name, car.x, car.y - CAR_WIDTH / 2 - 8);
  }

  // ---- HUD ----

  panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(12, 10, 8, 0.72)';
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  drawHud(ctx, game) {
    const player = game.player;
    const pos = game.positionOf(player);

    // Top-left: lap, position, times.
    this.panel(ctx, 16, 16, 250, 132);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 32, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`POS ${pos}/4`, 150, 50);
    ctx.fillStyle = '#e8e4da';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`TIME  ${formatTime(game.raceMs)}`, 32, 82);
    ctx.fillText(`LAST  ${formatTime(game.lastLapMs)}`, 32, 106);
    ctx.fillText(`BEST  ${formatTime(game.bestLapMs)}`, 32, 130);

    // Top-right: speedometer.
    const kmh = Math.round(Math.abs(player.speed) * PX_PER_S_TO_KMH);
    this.panel(ctx, VIEW.width - 236, 16, 220, 108);
    ctx.textAlign = 'right';
    ctx.fillStyle = player.offTrack ? '#ffb347' : '#ffffff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(String(kmh), VIEW.width - 66, 70);
    ctx.fillStyle = '#e8e4da';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('km/h', VIEW.width - 32, 70);
    // Speed bar.
    const barW = 188;
    const ratio = Math.min(1, Math.abs(player.speed) / player.def.topSpeed);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, VIEW.width - 220, 92, barW, 10, 5);
    ctx.fill();
    ctx.fillStyle = ratio > 0.85 ? '#ff5a1f' : '#ffd23f';
    roundRect(ctx, VIEW.width - 220, 92, barW * ratio, 10, 5);
    ctx.fill();
    if (player.offTrack) {
      ctx.fillStyle = 'rgba(12, 10, 8, 0.72)';
      roundRect(ctx, VIEW.width - 236, 130, 220, 30, 8);
      ctx.fill();
      ctx.fillStyle = '#ffb347';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK — SLOW!', VIEW.width - 126, 150);
    }

    this.drawMinimap(ctx, game);

    // Centre message banner.
    if (game.message) {
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      const w = ctx.measureText(game.message).width + 48;
      roundRect(ctx, VIEW.width / 2 - w / 2, 120, w, 64, 12);
      ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(game.message, VIEW.width / 2, 153);
    }
  }

  drawMinimap(ctx, game) {
    const mw = 210;
    const mh = 140;
    const mx = 16;
    const my = VIEW.height - mh - 16;
    this.panel(ctx, mx, my, mw, mh);
    const scale = Math.min((mw - 24) / WORLD.width, (mh - 24) / WORLD.height);
    const ox = mx + 12 + ((mw - 24) - WORLD.width * scale) / 2;
    const oy = my + 12 + ((mh - 24) - WORLD.height * scale) / 2;
    ctx.strokeStyle = '#f2efe6';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ox + this.samples[0].x * scale, oy + this.samples[0].y * scale);
    for (let i = 1; i < this.samples.length; i++) {
      ctx.lineTo(ox + this.samples[i].x * scale, oy + this.samples[i].y * scale);
    }
    ctx.closePath();
    ctx.stroke();
    // Start line tick.
    const s = this.samples[this.startIndex];
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(ox + s.x * scale - 3, oy + s.y * scale - 3, 6, 6);
    for (const car of game.cars) {
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(ox + car.x * scale, oy + car.y * scale, car.def.isPlayer ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = '#e8e4da';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('EMBER CIRCUIT', mx + 10, my + 14);
  }

  drawCountdown(ctx, game) {
    const step = game.countdownStep;
    const cx = VIEW.width / 2;
    const cy = 220;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (step < 3) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(cx - 70 + i * 70, cy, 26, 0, Math.PI * 2);
        ctx.fillStyle = i < step ? '#ff2e2e' : 'rgba(255,255,255,0.25)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText('GET READY…', cx, cy + 56);
    } else {
      ctx.fillStyle = '#37d67a';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillText('GO!', cx, cy);
    }
  }

  drawButton(ctx, label, x, y, w, h, primary) {
    ctx.fillStyle = primary ? '#ff5a1f' : 'rgba(255,255,255,0.16)';
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    if (!primary) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    this.uiButtons.push({ label, x, y, w, h });
  }

  drawMenu(ctx, game) {
    // Dusk veil over the scene, then the title.
    ctx.fillStyle = 'rgba(20, 8, 4, 0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('EMBER CIRCUIT', VIEW.width / 2, 210);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Sunset Drift Racing  •  3 laps  •  4 cars', VIEW.width / 2, 258);
    ctx.fillStyle = '#e8e4da';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Out-brake Nova, Vex and Juno through the hairpin and the northern S-curves.', VIEW.width / 2, 296);
    ctx.fillText('First across the chequered line after 3 laps takes the win.', VIEW.width / 2, 324);

    this.drawButton(ctx, 'START RACE', VIEW.width / 2 - 130, 380, 260, 62, true);
    ctx.fillStyle = '#ffffff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → / A D steer', VIEW.width / 2, 486);
    ctx.fillText('ENTER start  •  R restart  •  P pause  •  M sound on/off  •  click the buttons', VIEW.width / 2, 514);
    if (game.bestLapMs !== null) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText(`Best lap so far: ${formatTime(game.bestLapMs)}`, VIEW.width / 2, 552);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('An original game — no licensed cars, tracks or music.', VIEW.width / 2, 740);
  }

  drawResults(ctx, game) {
    ctx.fillStyle = 'rgba(12, 8, 4, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const player = game.player;
    const pos = game.positionOf(player);
    ctx.textAlign = 'center';
    ctx.fillStyle = pos === 1 ? '#ffd23f' : '#ffffff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText(pos === 1 ? 'YOU WIN!' : `P${pos} — RACE OVER`, VIEW.width / 2, 150);
    ctx.fillStyle = '#e8e4da';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Your time ${formatTime(player.finishMs)}   •   Best lap ${formatTime(game.bestLapMs)}`, VIEW.width / 2, 196);

    // Results table.
    const order = [...game.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishMs - b.finishMs;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    const tx = VIEW.width / 2 - 260;
    const ty = 250;
    this.panel(ctx, tx, ty, 520, 56 + order.length * 44);
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'left';
    order.forEach((car, i) => {
      const y = ty + 44 + i * 44;
      ctx.fillStyle = car.def.isPlayer ? '#ffd23f' : '#ffffff';
      ctx.fillText(`${i + 1}`, tx + 24, y);
      ctx.fillStyle = car.def.color;
      ctx.fillRect(tx + 56, y - 12, 18, 18);
      ctx.fillStyle = car.def.isPlayer ? '#ffd23f' : '#e8e4da';
      ctx.fillText(car.def.name, tx + 88, y);
      ctx.textAlign = 'right';
      ctx.fillText(car.finished ? formatTime(car.finishMs) : 'DNF', tx + 496, y);
      ctx.textAlign = 'left';
    });
    this.drawButton(ctx, 'RACE AGAIN', VIEW.width / 2 - 270, 600, 250, 56, true);
    this.drawButton(ctx, 'BACK TO MENU', VIEW.width / 2 + 20, 600, 250, 56, false);
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(10, 8, 6, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 20);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press P or click anywhere to resume', VIEW.width / 2, VIEW.height / 2 + 30);
  }

  // ---- frame ----

  render(game, paused) {
    const ctx = this.ctx;
    const canvas = this.canvas;
    this.uiButtons = [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Camera: follow the player, clamped inside the world.
    const scale = canvas.width / 1150;
    const player = game.player;
    const focus = game.state === STATE.MENU ? game.gridCamera : { x: player.x, y: player.y };
    const viewW = canvas.width / scale;
    const viewH = canvas.height / scale;
    let camX = focus.x - viewW / 2;
    let camY = focus.y - viewH / 2;
    camX = Math.max(-60, Math.min(WORLD.width - viewW + 60, camX));
    camY = Math.max(-60, Math.min(WORLD.height - viewH + 60, camY));

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-camX, -camY);
    ctx.drawImage(this.background, 0, 0);
    this.drawTrack(ctx);
    this.drawSkids(ctx, game.skids);
    for (const car of game.cars) this.drawCar(ctx, car);
    this.drawParticles(ctx, game.particles);
    ctx.restore();

    // Screen-space HUD, drawn at the fixed 1280x800 view size.
    ctx.save();
    const sx = canvas.width / VIEW.width;
    const sy = canvas.height / VIEW.height;
    ctx.scale(sx, sy);
    if (game.state === STATE.MENU) {
      this.drawMenu(ctx, game);
    } else {
      this.drawHud(ctx, game);
      if (game.state === STATE.COUNTDOWN) this.drawCountdown(ctx, game);
      if (game.state === STATE.FINISHED) this.drawResults(ctx, game);
    }
    if (paused) this.drawPaused(ctx);
    ctx.restore();
  }
}
