// The ball: its flight and roll, who owns it, and what a pass or a shot does to it.

import { BALL, GOAL, PLAYER } from './config.js';
import {
  LEFT,
  RIGHT,
  TOP,
  BOTTOM,
  MID_X,
  MID_Y,
  POSTS,
  clamp,
  inMouth,
  netRect,
  touchlineSpot,
} from './pitch.js';

export function createBall() {
  return {
    x: MID_X,
    y: MID_Y,
    vx: 0,
    vy: 0,
    z: 0, // height above the grass
    vz: 0,
    owner: null,
    lastTeam: 0,
    lastPlayer: null,
    passTarget: null,
    grace: 0, // no tackles for this long (a restart)
    hitPost: false,
    inNet: false,
    netSide: 0,
    roll: 0, // spin phase for the drawing
  };
}

/** Drop the ball dead at a point. */
export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.passTarget = null;
  ball.inNet = false;
  ball.grace = 0;
}

/** Keep the ball at a player's feet, just ahead of them. */
export function attachBall(ball, player) {
  const reach = PLAYER.radius + BALL.radius - 1;
  ball.x = player.x + Math.cos(player.facing) * reach;
  ball.y = player.y + Math.sin(player.facing) * reach;
  ball.vx = player.vx;
  ball.vy = player.vy;
  ball.z = 0;
  ball.vz = 0;
}

export function takePossession(ball, player) {
  ball.owner = player;
  ball.lastTeam = player.team;
  ball.lastPlayer = player;
  ball.passTarget = null;
  ball.inNet = false;
  player.shield = PLAYER.shieldTime;
  attachBall(ball, player);
}

export function releaseBall(ball, vx, vy, vz, player) {
  ball.owner = null;
  ball.lastTeam = player.team;
  ball.lastPlayer = player;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  player.kickTimer = 0.28;
}

/** A ground pass (or a slightly lofted one over distance) led ahead of the receiver. */
export function kickPass(ball, from, to) {
  attachBall(ball, from);
  const lead = 0.28;
  const tx = to.x + to.vx * lead;
  const ty = to.y + to.vy * lead;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  // enough pace to arrive with some left: friction takes `groundFriction` of the speed per second
  const speed = clamp(160 + BALL.groundFriction * d, BALL.passSpeedMin, BALL.passSpeedMax);
  releaseBall(ball, (dx / d) * speed, (dy / d) * speed, d > 460 ? 120 : 0, from);
  ball.passTarget = to;
}

/** A shot at the goal line at `aimY`, with the lift and pace set by `power` (0 to 1). */
export function kickShot(ball, from, aimY, power) {
  attachBall(ball, from);
  const goalX = from.team === 0 ? RIGHT : LEFT;
  const dx = goalX - ball.x;
  const dy = aimY - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = BALL.shotSpeedMin + (BALL.shotSpeedMax - BALL.shotSpeedMin) * power;
  const lift = BALL.shotLiftMin + (BALL.shotLiftMax - BALL.shotLiftMin) * power;
  releaseBall(ball, (dx / d) * speed, (dy / d) * speed, lift, from);
  ball.passTarget = null;
}

/**
 * Fly and roll a loose ball for one step. Returns what the ball ran into:
 * `{ type: 'goal', team }`, `{ type: 'throwin', spot }`, `{ type: 'goalkick', team }` or null.
 */
export function stepLooseBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 70 ? -ball.vz * BALL.bounce : 0;
    }
  }

  const drag = Math.exp(-(ball.z > 0 ? BALL.airFriction : BALL.groundFriction) * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (ball.z === 0 && speed < BALL.restSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.roll += speed * dt * 0.05;

  if (ball.inNet) {
    const net = netRect(ball.netSide);
    ball.x = clamp(ball.x, net.x0 + BALL.radius, net.x1 - BALL.radius);
    ball.y = clamp(ball.y, net.y0 + BALL.radius, net.y1 - BALL.radius);
    ball.vx *= 0.82;
    ball.vy *= 0.82;
    return null;
  }

  for (const post of POSTS) {
    if (ball.z > GOAL.crossbar) continue;
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const min = BALL.radius + GOAL.postRadius;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min || d2 === 0) continue;
    const d = Math.sqrt(d2);
    const nx = dx / d;
    const ny = dy / d;
    ball.x = post.x + nx * min;
    ball.y = post.y + ny * min;
    const into = ball.vx * nx + ball.vy * ny;
    if (into < 0) {
      ball.vx -= 1.75 * into * nx;
      ball.vy -= 1.75 * into * ny;
      ball.hitPost = true;
    }
  }

  if (ball.x < LEFT - 3) {
    if (inMouth(ball.y) && ball.z < GOAL.crossbar) {
      ball.inNet = true;
      ball.netSide = 0;
      return { type: 'goal', team: 1 };
    }
    return { type: 'goalkick', team: 0 };
  }
  if (ball.x > RIGHT + 3) {
    if (inMouth(ball.y) && ball.z < GOAL.crossbar) {
      ball.inNet = true;
      ball.netSide = 1;
      return { type: 'goal', team: 0 };
    }
    return { type: 'goalkick', team: 1 };
  }
  if (ball.y < TOP - 3 || ball.y > BOTTOM + 3) return { type: 'throwin', spot: touchlineSpot(ball.x, ball.y) };
  return null;
}

/**
 * Give a loose ball to the nearest player who can reach it. A fast ball that hits an opponent's body is
 * blocked and deflected instead; a keeper who stops a fast shot has made a save.
 * Returns `{ type: 'pickup' | 'block' | 'save', player }` or null.
 */
export function resolvePossession(match) {
  const ball = match.ball;
  if (ball.owner || ball.inNet) return null;
  let best = null;
  let bestDistance = Infinity;
  for (const p of match.players) {
    if (p.kickTimer > 0 || p.stumble > 0) continue;
    // a keeper gets a hand to anything under the crossbar; an outfielder has to wait for it to come down
    if (!p.isKeeper && ball.z > 22) continue;
    const reach =
      PLAYER.radius + BALL.radius + (p.isKeeper ? BALL.keeperReach : BALL.reach) + (p.diveTimer > 0 ? BALL.diveReach : 0);
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < reach && d < bestDistance) {
      best = p;
      bestDistance = d;
    }
  }
  if (!best) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.blockSpeed && ball.lastTeam !== best.team) {
    if (best.isKeeper) {
      takePossession(ball, best);
      return { type: 'save', player: best };
    }
    const d = bestDistance || 1;
    const nx = (ball.x - best.x) / d;
    const ny = (ball.y - best.y) / d;
    const into = ball.vx * nx + ball.vy * ny;
    if (into < 0) {
      ball.vx -= 1.4 * into * nx;
      ball.vy -= 1.4 * into * ny;
    }
    ball.vx *= 0.45;
    ball.vy *= 0.45;
    ball.lastTeam = best.team;
    ball.lastPlayer = best;
    ball.passTarget = null;
    best.kickTimer = 0.25;
    return { type: 'block', player: best };
  }
  takePossession(ball, best);
  return { type: 'pickup', player: best };
}

/**
 * A tackle: an opponent who reaches the ball at a carrier's feet can win it, more easily when the carrier
 * is sprinting. Returns `{ type: 'steal', player }` or null.
 */
export function resolveSteal(match) {
  const ball = match.ball;
  const owner = ball.owner;
  if (!owner || owner.isKeeper || ball.grace > 0 || owner.shield > 0) return null;
  for (const p of match.players) {
    if (p.team === owner.team || p.kickTimer > 0 || p.stumble > 0 || p.contactTimer > 0) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d > PLAYER.radius + BALL.radius + 3) continue;
    p.contactTimer = 0.4;
    const chance = owner.sprinting ? PLAYER.sprintStealChance : PLAYER.stealChance;
    if (match.rng() >= chance) continue;
    owner.kickTimer = PLAYER.stumbleTime;
    owner.stumble = PLAYER.stumbleTime;
    takePossession(ball, p);
    return { type: 'steal', player: p };
  }
  return null;
}
