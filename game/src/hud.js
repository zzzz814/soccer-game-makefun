// The screen furniture: the scoreboard bar with the clock, the stamina and power bars, banners, and the title, pause and full-time cards.

import { MATCH, PITCH, TEAMS, VIEW } from './config.js';
import { LEFT, MID_X } from './pitch.js';
import { resultWord } from './game.js';

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
const GOLD = '#ffd23f';

/** A rounded rectangle path, with a square fallback for a browser without roundRect. */
function rounded(ctx, x, y, w, h, radius) {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    return;
  }
  ctx.beginPath();
  ctx.rect(x, y, w, h);
}

function panel(ctx, x, y, w, h, radius, fill, edge) {
  rounded(ctx, x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function label(ctx, text, x, y, size, colour, align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

/** A team name on a strip of its kit colour. */
function teamChip(ctx, team, x, y, w, h) {
  panel(ctx, x, y, w, h, 8, team.kit, team.kitDark);
  label(ctx, team.name, x + w / 2, y + h / 2 + 1, 18, '#ffffff');
}

function meter(ctx, x, y, w, h, value, colour) {
  panel(ctx, x, y, w, h, h / 2, 'rgba(255,255,255,0.14)', null);
  if (value <= 0.001) return;
  rounded(ctx, x, y, Math.max(h, w * Math.min(1, value)), h, h / 2);
  ctx.fillStyle = colour;
  ctx.fill();
}

/** 120 seconds as 2:00, counting down. */
export function formatClock(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function drawScoreboard(ctx, match) {
  const x = LEFT - 44;
  const y = 12;
  const w = PITCH.width + 88;
  const h = 58;
  panel(ctx, x, y, w, h, 14, 'rgba(9,18,32,0.95)', 'rgba(255,255,255,0.16)');

  label(ctx, MATCH.title, x + 24, y + 23, 16, GOLD, 'left');
  label(ctx, MATCH.stage, x + 24, y + 42, 11, 'rgba(255,255,255,0.62)', 'left', 'normal');

  const mid = y + h / 2 + 1;
  teamChip(ctx, TEAMS[0], 392, mid - 18, 132, 36);
  label(ctx, String(match.score[0]), 598, mid, 36, '#ffffff');
  label(ctx, '—', MID_X, mid - 2, 26, 'rgba(255,255,255,0.7)');
  label(ctx, String(match.score[1]), 682, mid, 36, '#ffffff');
  teamChip(ctx, TEAMS[1], 756, mid - 18, 132, 36);

  if (match.muted) panel(ctx, 962, mid - 13, 66, 26, 13, 'rgba(255,255,255,0.12)', null);
  if (match.muted) label(ctx, 'MUTED', 995, mid + 1, 12, 'rgba(255,255,255,0.8)');

  panel(ctx, 1046, mid - 20, 110, 40, 10, '#0b2740', 'rgba(143,216,255,0.55)');
  label(ctx, formatClock(match.clock), 1101, mid + 1, 26, '#8fd8ff');
}

function drawBottomBar(ctx, match) {
  const y = 772;
  const stamina = match.active ? match.active.stamina : 1;
  const colour = stamina > 0.5 ? '#4fd67a' : stamina > 0.25 ? '#ffc93f' : '#ff5a4d';
  label(ctx, 'STAMINA', LEFT - 44, y, 12, 'rgba(255,255,255,0.78)', 'left');
  meter(ctx, LEFT + 26, y - 7, 190, 14, stamina, colour);

  label(ctx, `SHOTS  ${match.shots[0]} — ${match.shots[1]}`, MID_X, y, 13, 'rgba(255,255,255,0.72)');

  label(ctx, 'POWER', 1096, y, 12, 'rgba(255,255,255,0.78)', 'right');
  meter(ctx, 1106, y - 7, 98, 14, match.charge, '#ff8a3d');
}

function drawBanner(ctx, banner) {
  const big = banner.kind === 'big';
  const w = big ? 540 : 340;
  const h = big ? 112 : 64;
  const x = MID_X - w / 2;
  const y = big ? 136 : 116;
  panel(ctx, x, y, w, h, 16, 'rgba(9,18,32,0.9)', big ? GOLD : 'rgba(255,255,255,0.3)');
  label(ctx, banner.text, MID_X, y + (big ? 48 : 26), big ? 58 : 24, big ? GOLD : '#ffffff');
  label(ctx, banner.sub, MID_X, y + (big ? 92 : 48), big ? 18 : 12, '#ffffff');
}

/** The title: painted on the grass above the players' heads, with the match-up and the controls in a panel below. */
function drawTitleCard(ctx) {
  ctx.font = `bold 88px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(6,30,20,0.78)';
  ctx.strokeText(MATCH.title, MID_X, 168);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(MATCH.title, MID_X, 168);
  label(ctx, MATCH.stage, MID_X, 226, 17, '#f4fbff');

  const x = MID_X - 430;
  const y = 626;
  panel(ctx, x, y, 860, 106, 16, 'rgba(9,18,32,0.92)', 'rgba(255,255,255,0.2)');
  teamChip(ctx, TEAMS[0], MID_X - 190, y + 12, 132, 30);
  label(ctx, 'v', MID_X, y + 27, 18, 'rgba(255,255,255,0.75)');
  teamChip(ctx, TEAMS[1], MID_X + 58, y + 12, 132, 30);
  label(
    ctx,
    'WASD / ARROWS move  ·  SHIFT sprint  ·  K or Z pass  ·  J or X shoot (hold to charge)  ·  P pause  ·  M mute',
    MID_X,
    y + 61,
    13,
    'rgba(255,255,255,0.84)',
    'center',
    'normal',
  );
  label(ctx, 'PRESS ENTER TO KICK OFF', MID_X, y + 86, 18, GOLD);
}

/** Full time: the final score, the result and the shots, over a dimmed pitch. */
function drawFullTimeCard(ctx, match) {
  ctx.fillStyle = 'rgba(6,14,26,0.46)';
  ctx.fillRect(0, 76, VIEW.width, 676);
  const x = MID_X - 390;
  const y = 196;
  panel(ctx, x, y, 780, 330, 22, 'rgba(9,18,32,0.95)', GOLD);
  label(ctx, 'FINAL SCORE', MID_X, y + 48, 20, '#8fd8ff');
  teamChip(ctx, TEAMS[0], MID_X - 280, y + 84, 140, 40);
  label(ctx, String(match.score[0]), MID_X - 62, y + 106, 62, '#ffffff');
  label(ctx, '—', MID_X, y + 102, 34, 'rgba(255,255,255,0.7)');
  label(ctx, String(match.score[1]), MID_X + 62, y + 106, 62, '#ffffff');
  teamChip(ctx, TEAMS[1], MID_X + 140, y + 84, 140, 40);
  label(ctx, resultWord(match), MID_X, y + 186, 34, GOLD);
  label(ctx, `SHOTS  ${match.shots[0]} — ${match.shots[1]}`, MID_X, y + 232, 17, 'rgba(255,255,255,0.86)');
  label(ctx, 'PRESS ENTER TO PLAY AGAIN', MID_X, y + 282, 18, '#ffffff');
}

function drawPauseCard(ctx) {
  const x = MID_X - 170;
  const y = 330;
  panel(ctx, x, y, 340, 110, 18, 'rgba(9,18,32,0.92)', 'rgba(255,255,255,0.3)');
  label(ctx, 'PAUSED', MID_X, y + 42, 34, '#ffffff');
  label(ctx, 'PRESS P TO RESUME', MID_X, y + 80, 14, 'rgba(255,255,255,0.8)');
}

/** Everything drawn over the pitch for one frame. */
export function drawHud(ctx, match) {
  drawScoreboard(ctx, match);
  drawBottomBar(ctx, match);
  if (match.state === 'title') drawTitleCard(ctx);
  if (match.banner) drawBanner(ctx, match.banner);
  if (match.state === 'fulltime') drawFullTimeCard(ctx, match);
  if (match.paused) drawPauseCard(ctx);
}
