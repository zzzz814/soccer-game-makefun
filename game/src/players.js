// Players: the objects themselves, how they move, their stamina, and which one the keyboard drives.

import { FORMATION, PLAYER, TEAMS } from './config.js';
import { MID_X, MID_Y, attackDir, formationPoint, insidePitch } from './pitch.js';

/** Build the five players of a team from the formation. */
export function createTeam(teamId) {
  const team = TEAMS[teamId];
  return FORMATION.map((slot, index) => {
    const spot = formationPoint(slot.nx, slot.ny, team.attackDir);
    return {
      id: `${team.short}${slot.number}`,
      team: teamId,
      index,
      role: slot.role,
      number: slot.number,
      isKeeper: slot.role === 'keeper',
      home: slot,
      x: spot.x,
      y: spot.y,
      vx: 0,
      vy: 0,
      facing: team.attackDir > 0 ? 0 : Math.PI,
      stamina: 1,
      winded: false,
      sprinting: false,
      moving: false,
      kickTimer: 0, // cannot touch the ball again until this runs out
      stumble: 0, // just robbed: slowed and cannot tackle
      shield: 0, // just won it: cannot be robbed
      contactTimer: 0, // edge trigger for tackles
      diveTimer: 0, // keeper at full stretch
      diveDir: 0,
      react: 0, // keeper's reaction clock on a shot
      holding: false, // keeper has the ball in hand
      holdTimer: 0,
      think: 0, // CPU carrier's decision clock
      stride: 0, // leg animation phase
    };
  });
}

/** Steer a player towards a direction at a speed; an empty direction slows them to a stop. */
export function movePlayer(p, dirX, dirY, speed, dt) {
  const len = Math.hypot(dirX, dirY);
  const targetX = len > 0.001 ? (dirX / len) * speed : 0;
  const targetY = len > 0.001 ? (dirY / len) * speed : 0;
  const k = Math.min(1, PLAYER.accel * dt);
  p.vx += (targetX - p.vx) * k;
  p.vy += (targetY - p.vy) * k;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  insidePitch(p, PLAYER.radius - 2);
  if (len > 0.001) p.facing = Math.atan2(dirY, dirX);
  p.moving = len > 0.001;
  p.stride += Math.hypot(p.vx, p.vy) * dt * 0.09;
}

/** Move towards a point, easing off on arrival so nobody jitters. */
export function moveToward(p, x, y, speed, dt) {
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 1.5) {
    movePlayer(p, 0, 0, 0, dt);
    return;
  }
  movePlayer(p, dx / d, dy / d, Math.min(speed, d * 8), dt);
}

/** Sprinting drains the bar; walking and standing refill it. A winded player cannot sprint. */
export function updateStamina(p, dt) {
  if (p.sprinting) {
    p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
    if (p.stamina === 0) p.winded = true;
  } else {
    const rate = p.moving ? PLAYER.walkRecover : PLAYER.restRecover;
    p.stamina = Math.min(1, p.stamina + rate * dt);
    if (p.stamina > PLAYER.sprintFloor) p.winded = false;
  }
}

/** Run down the short timers every player carries. */
export function tickPlayer(p, dt) {
  if (p.kickTimer > 0) p.kickTimer -= dt;
  if (p.stumble > 0) p.stumble -= dt;
  if (p.shield > 0) p.shield -= dt;
  if (p.contactTimer > 0) p.contactTimer -= dt;
}

/** Push overlapping players apart so bodies never stack. */
export function separatePlayers(players) {
  const min = PLAYER.radius * 2 - 2;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= min) continue;
      const push = (min - d) / 2;
      const nx = d === 0 ? 1 : dx / d;
      const ny = d === 0 ? 0 : dy / d;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
    }
  }
  for (const p of players) insidePitch(p, PLAYER.radius - 2);
}

/** The outfield player of team 0 the keyboard drives: the ball's owner, the pass target, else the nearest. */
export function chooseActivePlayer(match) {
  const ball = match.ball;
  const outfield = match.players.filter((p) => p.team === 0 && !p.isKeeper);
  if (ball.owner && ball.owner.team === 0 && !ball.owner.isKeeper) return ball.owner;
  if (!ball.owner && ball.passTarget && ball.passTarget.team === 0 && !ball.passTarget.isKeeper) return ball.passTarget;
  let best = outfield[0];
  let bestDistance = Infinity;
  for (const p of outfield) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = p;
    }
  }
  const current = match.active;
  if (current && current !== best && current.team === 0 && !current.isKeeper && match.switchTimer > 0) {
    const held = Math.hypot(current.x - ball.x, current.y - ball.y);
    if (bestDistance > held - 46) return current; // hysteresis: only switch on a clear gain
  }
  return best;
}

/** Put both teams in their own halves for a kickoff, with the taker beside the centre spot. */
export function resetKickoffPositions(match, kickoffTeam) {
  for (const p of match.players) {
    const dir = attackDir(p.team);
    const spot = formationPoint(p.home.nx, p.home.ny, dir);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = dir > 0 ? 0 : Math.PI;
    p.kickTimer = 0;
    p.stumble = 0;
    p.shield = 0;
    p.contactTimer = 0;
    p.diveTimer = 0;
    p.react = 0;
    p.holding = false;
    p.think = 0;
    p.sprinting = false;
  }
  const taker = match.players.find((p) => p.team === kickoffTeam && p.role === 'forward');
  if (taker) {
    taker.x = MID_X - attackDir(kickoffTeam) * 26;
    taker.y = MID_Y;
  }
  const mine = match.players.find((p) => p.team === 0 && p.role === 'forward');
  match.active = mine;
  match.switchTimer = 0;
}
