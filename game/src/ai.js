// The brains: support runs, pressing, the CPU carrier's decisions and the two goalkeepers.

import { CPU, GOAL, PITCH, PLAYER } from './config.js';
import {
  BOTTOM,
  MID_X,
  MID_Y,
  MOUTH_BOTTOM,
  MOUTH_TOP,
  TOP,
  attackDir,
  attackingGoalX,
  clamp,
  formationPoint,
  insidePitch,
  ownGoalX,
} from './pitch.js';
import { attachBall, kickPass, kickShot } from './ball.js';
import { movePlayer, moveToward, updateStamina } from './players.js';

/** The closest opponent to a player, with the distance. */
export function nearestOpponent(match, p) {
  let player = null;
  let distance = Infinity;
  for (const q of match.players) {
    if (q.team === p.team) continue;
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < distance) {
      distance = d;
      player = q;
    }
  }
  return { player, distance };
}

/**
 * The best-placed team-mate to pass to: close to the direction the passer faces, not too far, and not
 * marked. The keeper is allowed but only when nothing better is on.
 */
export function bestPassOption(match, from) {
  const dir = attackDir(from.team);
  let best = null;
  let bestScore = Infinity;
  for (const mate of match.players) {
    if (mate.team !== from.team || mate === from) continue;
    const dx = mate.x - from.x;
    const dy = mate.y - from.y;
    const d = Math.hypot(dx, dy);
    if (d < 70 || d > 620) continue;
    const turn = Math.atan2(dy, dx) - from.facing;
    const off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
    let score = off * 200 + d * 0.22;
    if (mate.isKeeper) score += 170;
    if (nearestOpponent(match, mate).distance < 70) score += 110;
    if (dx * dir < -40) score += 40; // a safe back pass, but a dull one
    if (score < bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Where a team-mate should stand: the formation, pushed up or dropped back with the ball, with runs when attacking. */
export function supportTarget(match, p) {
  const ball = match.ball;
  const dir = attackDir(p.team);
  const progress = clamp(((ball.x - MID_X) / (PITCH.width / 2)) * dir, -1, 1);
  const attacking = (ball.owner ? ball.owner.team : ball.lastTeam) === p.team;
  let nx = p.home.nx + progress * 0.28 + (attacking ? 0.1 : -0.06);
  let ny = p.home.ny + ((ball.y - MID_Y) / (PITCH.height / 2)) * 0.22;
  if (attacking && (p.role === 'left wing' || p.role === 'right wing')) {
    nx += 0.09;
    ny += Math.sin(match.time * 1.4 + p.index * 2.1) * 0.05; // a run into space
  }
  return formationPoint(clamp(nx, 0.1, 0.9), clamp(ny, 0.08, 0.92), dir);
}

/** Where a chaser should run to meet a moving ball. */
export function interceptPoint(match) {
  const ball = match.ball;
  return insidePitch({ x: ball.x + ball.vx * 0.22, y: ball.y + ball.vy * 0.22 }, 8);
}

/** The CPU's nearest outfield player to the ball: 0, or 1 for the next one. */
function presserRank(match, p) {
  const ball = match.ball;
  let nearer = 0;
  const mine = Math.hypot(p.x - ball.x, p.y - ball.y);
  for (const q of match.players) {
    if (q.team !== p.team || q.isKeeper || q === p) continue;
    if (Math.hypot(q.x - ball.x, q.y - ball.y) < mine) nearer++;
  }
  return nearer;
}

/** A keeper stands on the line, tracks the ball's angle, and dives at a shot after a moment's reaction. */
export function updateKeeper(match, p, dt) {
  const ball = match.ball;
  const dir = attackDir(p.team);
  const homeX = ownGoalX(p.team) + dir * 24;

  if (ball.owner === p) {
    if (!p.holding) {
      p.holding = true;
      p.holdTimer = CPU.keeperHold;
    }
    p.holdTimer -= dt;
    movePlayer(p, 0, 0, 0, dt);
    attachBall(ball, p);
    if (p.holdTimer <= 0) {
      const mate = distributeTarget(match, p);
      if (mate) {
        kickPass(ball, p, mate);
        match.emit('kick', 0.35);
      }
    }
    p.sprinting = false;
    updateStamina(p, dt);
    return;
  }
  p.holding = false;

  if (p.diveTimer > 0) {
    p.diveTimer -= dt;
    movePlayer(p, 0, p.diveDir, CPU.keeperDiveSpeed, dt);
    p.y = clamp(p.y, MOUTH_TOP - 18, MOUTH_BOTTOM + 18);
    return;
  }

  // stand where the ball is heading, not where it is
  let targetY = clamp(ball.y + ball.vy * 0.25, MOUTH_TOP + 12, MOUTH_BOTTOM - 12);
  const incoming = dir > 0 ? ball.vx < -170 : ball.vx > 170;
  const toLine = Math.abs(ownGoalX(p.team) - ball.x);
  if (!ball.owner && incoming && toLine < 460 && ball.lastTeam !== p.team) {
    const t = toLine / Math.abs(ball.vx);
    const crossing = ball.y + ball.vy * t;
    if (t < 0.9 && crossing > MOUTH_TOP - 26 && crossing < MOUTH_BOTTOM + 26) {
      p.react += dt;
      targetY = clamp(crossing, MOUTH_TOP + 4, MOUTH_BOTTOM - 4);
      if (p.react >= CPU.keeperReaction && Math.abs(crossing - p.y) > 26) {
        p.diveTimer = CPU.keeperDiveTime;
        p.diveDir = Math.sign(crossing - p.y);
        p.react = 0;
        match.emit('dive');
      }
    } else {
      p.react = 0;
    }
  } else {
    p.react = 0;
  }
  moveToward(p, homeX, targetY, CPU.keeperSpeed, dt);
  p.sprinting = false;
  updateStamina(p, dt);
}

/** The team-mate a keeper releases the ball to: the most advanced one with room around him. */
function distributeTarget(match, keeper) {
  const dir = attackDir(keeper.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of match.players) {
    if (mate.team !== keeper.team || mate.isKeeper) continue;
    const advance = (mate.x - keeper.x) * dir;
    const score = advance * 0.35 + Math.min(nearestOpponent(match, mate).distance, 140) - Math.abs(mate.y - MID_Y) * 0.12;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** An outfield player the keyboard is not driving: hold the shape, chase, press or carry. */
export function updateOutfield(match, p, dt) {
  const ball = match.ball;
  if (ball.owner === p) {
    if (p.team === 1) cpuCarrier(match, p, dt);
    else {
      movePlayer(p, 0, 0, 0, dt);
      attachBall(ball, p);
      p.sprinting = false;
      updateStamina(p, dt);
    }
    return;
  }

  const cpu = p.team === 1;
  let speed = CPU.outfieldSpeed;
  let target = null;
  let sprint = false;
  if (!ball.owner) {
    if (cpu && presserRank(match, p) === 0) {
      target = interceptPoint(match);
      speed = CPU.chaseSpeed;
      sprint = true;
    } else {
      target = supportTarget(match, p);
    }
  } else if (ball.owner.team !== p.team) {
    const danger = Math.abs(ownGoalX(p.team) - ball.x) < 300;
    const rank = presserRank(match, p);
    if (cpu && (rank === 0 || (rank === 1 && danger))) {
      const carrier = ball.owner;
      target = { x: ball.x + carrier.vx * 0.18, y: ball.y + carrier.vy * 0.18 };
      speed = CPU.pressSpeed;
      sprint = true;
    } else {
      target = supportTarget(match, p);
    }
  } else {
    target = supportTarget(match, p);
    speed += 14;
  }
  p.sprinting = sprint && !p.winded && p.stamina > 0.15;
  moveToward(p, target.x, target.y, p.sprinting ? PLAYER.sprintSpeed : speed, dt);
  updateStamina(p, dt);
}

/** The CPU with the ball at its feet: shoot in range, pass under pressure, otherwise carry it at the goal. */
export function cpuCarrier(match, p, dt) {
  const ball = match.ball;
  const dir = attackDir(p.team);
  const goalX = attackingGoalX(p.team);
  const toGoal = Math.abs(goalX - p.x);
  p.think -= dt;
  if (p.think <= 0) {
    p.think = CPU.decisionGap * (0.6 + match.rng() * 0.8);
    const marker = nearestOpponent(match, p);
    if (toGoal < CPU.shotRange && Math.abs(p.y - MID_Y) < 300 && match.rng() < 0.45) {
      const keeper = match.players.find((q) => q.team !== p.team && q.isKeeper);
      let aimY = MID_Y + (match.rng() - 0.5) * GOAL.mouth * 0.7;
      if (keeper) {
        aimY = keeper.y > MID_Y ? MOUTH_TOP + 16 + match.rng() * 40 : MOUTH_BOTTOM - 16 - match.rng() * 40;
      }
      aimY += (match.rng() - 0.5) * 2 * CPU.shotAimError;
      const power = 0.35 + match.rng() * 0.5;
      kickShot(ball, p, aimY, power);
      match.shots[p.team]++;
      match.emit('kick', 0.5 + power * 0.5);
      return;
    }
    if (marker.distance < CPU.passPressure || (toGoal > 430 && match.rng() < 0.2)) {
      const mate = bestPassOption(match, p);
      if (mate && match.rng() < 0.75) {
        kickPass(ball, p, mate);
        match.emit('kick', 0.35);
        return;
      }
    }
    p.avoid = marker.player ? Math.sign(p.y - marker.player.y) || 1 : 0;
  }
  // carry it at the goal; a carrier caught wide cuts inside so he keeps a shooting angle
  const wide = Math.abs(p.y - MID_Y) > 150;
  const laneY = wide ? MID_Y + (p.y - MID_Y) * 0.45 : p.y + (p.avoid || 0) * 70;
  const lane = clamp(laneY, TOP + 60, BOTTOM - 60);
  moveToward(p, goalX - dir * 120, lane, CPU.outfieldSpeed, dt);
  attachBall(ball, p);
  p.sprinting = false;
  updateStamina(p, dt);
}
