// Wires the pieces together: the canvas, the keyboard, the sound, the fixed-step match loop and the screenshot scenarios.

import { createAudio } from './audio.js';
import { VIEW } from './config.js';
import { createMatch, stepMatch } from './game.js';
import { drawHud } from './hud.js';
import { createInput } from './input.js';
import { drawScene } from './render.js';
import { buildShot } from './shots.js';

const STEP = 1 / 60;

const canvas = document.getElementById('pitch');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || 1;

const audio = createAudio();
const input = createInput(window);
window.addEventListener('keydown', () => audio.unlock());

function draw(match) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawScene(ctx, match);
  drawHud(ctx, match);
}

if (shot) {
  // A screenshot scenario: one fixed state, drawn and left alone.
  const match = buildShot(shot, seed);
  draw(match);
  window.requestAnimationFrame(() => draw(match));
} else {
  let match = createMatch(seed);
  match.emit = (type, data) => audio.handle(type, data);

  let last = performance.now();
  let debt = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    debt += elapsed;
    while (debt >= STEP) {
      stepMatch(match, STEP, input);
      input.endFrame();
      debt -= STEP;
    }
    draw(match);
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
}
