// Every pixel of the playing surface: the striped pitch and its markings, the goals, the players, the ball and the confetti.

import { BALL, GOAL, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import {
  BOTTOM,
  LEFT,
  MID_X,
  MID_Y,
  POSTS,
  RIGHT,
  TOP,
  boxRect,
  netRect,
  sixRect,
  spotOf,
} from './pitch.js';

const COLOURS = {
  surround: '#0e1a2b',
  apron: '#17304a',
  turfA: '#2f9552',
  turfB: '#28864a',
  line: 'rgba(255,255,255,0.92)',
  net: 'rgba(255,255,255,0.42)',
  ink: '#17222f',
};

const TAU = Math.PI * 2;

function dot(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** The stadium surround, the apron and the grass with its mowing bands. */
export function drawPitch(ctx) {
  ctx.fillStyle = COLOURS.surround;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = COLOURS.apron;
  ctx.fillRect(LEFT - 44, TOP - 26, PITCH.width + 88, PITCH.height + 52);

  const bands = 16;
  const bandWidth = PITCH.width / bands;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLOURS.turfA : COLOURS.turfB;
    ctx.fillRect(LEFT + i * bandWidth, TOP, bandWidth + 0.6, PITCH.height);
  }
  drawMarkings(ctx);
  drawGoals(ctx);
}

function drawMarkings(ctx) {
  ctx.strokeStyle = COLOURS.line;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  ctx.strokeRect(LEFT, TOP, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(MID_X, TOP);
  ctx.lineTo(MID_X, BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(MID_X, MID_Y, PITCH.circle, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = COLOURS.line;
  dot(ctx, MID_X, MID_Y, 5);

  const arcReach = PITCH.boxDepth - PITCH.spot;
  const half = Math.acos(arcReach / PITCH.circle);
  for (const side of [0, 1]) {
    const box = boxRect(side);
    const six = sixRect(side);
    const spot = spotOf(side);
    ctx.strokeRect(box.x, box.y, box.w, box.h);
    ctx.strokeRect(six.x, six.y, six.w, six.h);
    dot(ctx, spot.x, spot.y, 4);
    ctx.beginPath();
    if (side === 0) ctx.arc(spot.x, spot.y, PITCH.circle, -half, half);
    else ctx.arc(spot.x, spot.y, PITCH.circle, Math.PI - half, Math.PI + half);
    ctx.stroke();
  }

  const corners = [
    [LEFT, TOP, 0],
    [RIGHT, TOP, Math.PI / 2],
    [RIGHT, BOTTOM, Math.PI],
    [LEFT, BOTTOM, Math.PI * 1.5],
  ];
  for (const [x, y, start] of corners) {
    ctx.beginPath();
    ctx.arc(x, y, PITCH.corner, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const net = netRect(side);
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(net.x0, net.y0, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = COLOURS.net;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = net.y0 + 9; y < net.y1; y += 9) {
      ctx.moveTo(net.x0, y);
      ctx.lineTo(net.x1, y);
    }
    for (let x = net.x0 + 9; x < net.x1; x += 9) {
      ctx.moveTo(x, net.y0);
      ctx.lineTo(x, net.y1);
    }
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const front = side === 0 ? LEFT : RIGHT;
    const back = side === 0 ? net.x0 : net.x1;
    ctx.moveTo(front, net.y0);
    ctx.lineTo(back, net.y0);
    ctx.lineTo(back, net.y1);
    ctx.lineTo(front, net.y1);
    ctx.stroke();
  }
  for (const post of POSTS) {
    ctx.fillStyle = '#ffffff';
    dot(ctx, post.x, post.y, GOAL.postRadius);
    ctx.strokeStyle = COLOURS.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(post.x, post.y, GOAL.postRadius, 0, TAU);
    ctx.stroke();
  }
}

/** One player: shadow, boots, the ring under the driven player, the shirt with its number and a facing mark. */
function drawPlayer(ctx, p, match) {
  const team = TEAMS[p.team];
  const fill = p.isKeeper ? team.keeper : team.kit;
  const rim = p.isKeeper ? team.keeperInk : team.kitDark;
  const ink = p.isKeeper ? team.keeperInk : team.ink;
  const driven = p === match.active && (match.state === 'play' || match.state === 'kickoff');
  const fx = Math.cos(p.facing);
  const fy = Math.sin(p.facing);

  ctx.save();
  if (p.stumble > 0) ctx.globalAlpha = 0.72;

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 6, PLAYER.radius + 1, PLAYER.radius * 0.72, 0, 0, TAU);
  ctx.fill();

  if (driven) {
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 5, PLAYER.radius + 8, PLAYER.radius * 0.72 + 5, 0, 0, TAU);
    ctx.stroke();
    if (match.charging && match.charge > 0) {
      // the power of the shot being charged, as an arc round the player
      ctx.strokeStyle = '#ff8a3d';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 13, -Math.PI / 2, -Math.PI / 2 + TAU * match.charge);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }

  if (p.diveTimer > 0) {
    // a keeper at full stretch: a long body along the dive and two gloves
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, PLAYER.radius - 1, PLAYER.radius + 11, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    dot(ctx, p.x, p.y + p.diveDir * (PLAYER.radius + 12), 4.5);
    dot(ctx, p.x, p.y - p.diveDir * (PLAYER.radius + 12), 4.5);
    ctx.restore();
    return;
  }

  const swing = Math.sin(p.stride) * 4.5;
  ctx.fillStyle = COLOURS.ink;
  dot(ctx, p.x - fy * 6 + fx * swing, p.y + fx * 6 + fy * swing, 3.4);
  dot(ctx, p.x + fy * 6 - fx * swing, p.y - fx * 6 - fy * swing, 3.4);

  ctx.fillStyle = fill;
  dot(ctx, p.x, p.y, PLAYER.radius);
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, TAU);
  ctx.stroke();

  ctx.fillStyle = team.trim;
  ctx.beginPath();
  ctx.moveTo(p.x + fx * (PLAYER.radius + 7), p.y + fy * (PLAYER.radius + 7));
  ctx.lineTo(p.x + fx * (PLAYER.radius + 1) - fy * 5, p.y + fy * (PLAYER.radius + 1) + fx * 5);
  ctx.lineTo(p.x + fx * (PLAYER.radius + 1) + fy * 5, p.y + fy * (PLAYER.radius + 1) - fx * 5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = ink;
  ctx.font = 'bold 12px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  ctx.restore();
}

/** All ten players, the lower ones drawn over the higher ones. */
export function drawPlayers(ctx, match) {
  const ordered = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(ctx, p, match);
}

/** The ball: a shadow that stays on the grass and separates as the ball lifts, a streak when it is fast. */
export function drawBall(ctx, ball) {
  const lift = ball.z;
  const shrink = Math.max(0.45, 1 - lift / 260);
  ctx.fillStyle = `rgba(0,0,0,${(0.34 * shrink).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x + 2 + lift * 0.3, ball.y + 3 + lift * 0.1, BALL.radius * shrink + 1, BALL.radius * 0.62 * shrink + 1, 0, 0, TAU);
  ctx.fill();

  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 240) {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = BALL.radius * 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y - lift);
    ctx.lineTo(ball.x - ball.vx * 0.04, ball.y - lift - ball.vy * 0.04);
    ctx.stroke();
  }

  const r = BALL.radius * (1 + lift / 170);
  const x = ball.x;
  const y = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  dot(ctx, x, y, r);
  ctx.strokeStyle = COLOURS.ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = COLOURS.ink;
  for (let i = 0; i < 3; i++) {
    const a = ball.roll + i * 2.094;
    dot(ctx, x + Math.cos(a) * r * 0.46, y + Math.sin(a) * r * 0.46, r * 0.27);
  }
}

export function drawConfetti(ctx, confetti) {
  for (const c of confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.turn);
    ctx.fillStyle = c.colour;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}

/** The whole playing surface for one frame. */
export function drawScene(ctx, match) {
  drawPitch(ctx);
  drawPlayers(ctx, match);
  drawBall(ctx, match.ball);
  drawConfetti(ctx, match.confetti);
}
