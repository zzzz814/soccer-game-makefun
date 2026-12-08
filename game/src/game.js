// The match: its state machine (title, kickoff, play, goal, full time), the clock, the score and the rules.

import { BALL, GOAL, MATCH, PLAYER, TEAMS } from './config.js';
import { mulberry32, range } from './random.js';
import {
  BOTTOM,
  LEFT,
  MID_X,
  MID_Y,
  MOUTH_BOTTOM,
  MOUTH_TOP,
  RIGHT,
  TOP,
  attackDir,
  attackingGoalX,
  clamp,
  goalKickSpot,
} from './pitch.js';
import {
  attachBall,
  createBall,
  kickPass,
  kickShot,
  placeBall,
  resolvePossession,
  resolveSteal,
  stepLooseBall,
  takePossession,
} from './ball.js';
import {
  chooseActivePlayer,
  createTeam,
  movePlayer,
  moveToward,
  resetKickoffPositions,
  separatePlayers,
  tickPlayer,
  updateStamina,
} from './players.js';
import { bestPassOption, updateKeeper, updateOutfield } from './ai.js';

const CONFETTI_COLOURS = ['#ffd23f', '#ffffff', '#8fd8ff', '#ffe9a8'];

/** A fresh match on the title screen: both teams in their own halves, the ball on the centre spot. */
export function createMatch(seed = 1) {
  const match = {
    seed,
    rng: mulberry32(seed),
    state: 'title',
    stateTimer: 0,
    time: 0,
    clock: MATCH.seconds,
    score: [0, 0],
    shots: [0, 0],
    players: [...createTeam(0), ...createTeam(1)],
    ball: createBall(),
    active: null,
    switchTimer: 0,
    kickoffTeam: 0,
    banner: null,
    confetti: [],
    charge: 0,
    charging: false,
    paused: false,
    muted: false,
    frozen: false,
    scorer: null,
    scorerTeam: -1,
    emit: () => {},
  };
  resetKickoffPositions(match, 0);
  placeBall(match.ball, MID_X, MID_Y);
  match.ball.lastTeam = 0;
  return match;
}

function setBanner(match, text, sub, kind, seconds) {
  match.banner = { text, sub, kind, timer: seconds };
}

function tickBanner(match, dt) {
  if (!match.banner) return;
  match.banner.timer -= dt;
  if (match.banner.timer <= 0) match.banner = null;
}

/** Confetti drifts down across the pitch after a goal. */
export function tickConfetti(match, dt) {
  for (const c of match.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 18 * dt;
    c.turn += c.spin * dt;
    c.life -= dt;
  }
  if (match.confetti.some((c) => c.life <= 0 || c.y > BOTTOM + 20)) {
    match.confetti = match.confetti.filter((c) => c.life > 0 && c.y <= BOTTOM + 20);
  }
}

/** Throw a burst of confetti over the pitch for the team that scored. */
export function spawnConfetti(match, team) {  const kit = TEAMS[team].kit;
  for (let i = 0; i < 170; i++) {
    match.confetti.push({
      x: range(match.rng, LEFT + 10, RIGHT - 10),
      y: range(match.rng, TOP - 40, TOP + 110),
      vx: range(match.rng, -34, 34),
      vy: range(match.rng, 40, 125),
      size: range(match.rng, 7, 13),
      spin: range(match.rng, -6, 6),
      turn: range(match.rng, 0, 6.28),
      colour: i % 3 === 0 ? kit : CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
      life: range(match.rng, 2.2, 3.4),
    });
  }
}

/** Line the teams up and hand the ball to `team` for a kickoff. */
export function enterKickoff(match, team) {
  match.kickoffTeam = team;
  resetKickoffPositions(match, team);
  placeBall(match.ball, MID_X, MID_Y);
  match.ball.lastTeam = team;
  match.state = 'kickoff';
  match.stateTimer = MATCH.kickoffPause;
  match.charge = 0;
  match.charging = false;
  setBanner(match, 'KICK OFF', `${TEAMS[team].name} TO START`, 'small', MATCH.kickoffPause);
  match.emit('whistle', 'kickoff');
}

function beginMatch(match) {
  match.score = [0, 0];
  match.shots = [0, 0];
  match.clock = MATCH.seconds;
  match.confetti = [];
  match.scorer = null;
  match.scorerTeam = -1;
  enterKickoff(match, 0);
}

function endMatch(match) {
  match.state = 'fulltime';
  match.clock = 0;
  match.charge = 0;
  match.charging = false;
  match.banner = null;
  match.emit('whistle', 'fulltime');
}

/** The result line of the full-time screen. */
export function resultWord(match) {
  if (match.score[0] > match.score[1]) return `${TEAMS[0].name} WIN THE CUP`;
  if (match.score[1] > match.score[0]) return `${TEAMS[1].name} WIN THE CUP`;
  return 'THE CUP IS SHARED';
}

/** The whole match advances by one step of `dt` seconds. */
export function stepMatch(match, dt, input) {
  if (match.frozen) return;
  if (input.hit('mute')) {
    match.muted = !match.muted;
    match.emit('mute', match.muted);
  }
  const canPause = match.state === 'play' || match.state === 'kickoff' || match.state === 'goal';
  if (input.hit('pause') && canPause) {
    match.paused = !match.paused;
    match.emit('click');
  }
  if (match.paused) return;

  match.time += dt;
  tickBanner(match, dt);
  tickConfetti(match, dt);

  if (match.state === 'title') {
    idlePlayers(match, dt);
    if (input.hit('start')) {
      match.emit('click');
      beginMatch(match);
    }
    return;
  }
  if (match.state === 'fulltime') {
    idlePlayers(match, dt);
    if (input.hit('start')) {
      match.emit('click');
      beginMatch(match);
    }
    return;
  }
  if (match.state === 'kickoff') {
    idlePlayers(match, dt);
    match.stateTimer -= dt;
    if (match.stateTimer <= 0) match.state = 'play';
    return;
  }
  if (match.state === 'goal') {
    match.stateTimer -= dt;
    celebrate(match, dt);
    if (match.stateTimer <= 0) {
      if (match.clock <= 0) endMatch(match);
      else enterKickoff(match, 1 - match.scorerTeam);
    }
    return;
  }

  match.clock -= dt;
  if (match.clock <= 0) {
    endMatch(match);
    return;
  }
  updatePlay(match, dt, input);
}

function idlePlayers(match, dt) {
  for (const p of match.players) {
    tickPlayer(p, dt);
    movePlayer(p, 0, 0, 0, dt);
    p.sprinting = false;
    updateStamina(p, dt);
  }
  if (match.ball.owner) attachBall(match.ball, match.ball.owner);
}

function celebrate(match, dt) {
  const scorer = match.scorer;
  const dir = attackDir(match.scorerTeam);
  const corner = { x: attackingGoalX(match.scorerTeam) - dir * 70, y: TOP + 46 };
  for (const p of match.players) {
    tickPlayer(p, dt);
    if (p === scorer) {
      moveToward(p, corner.x, corner.y, 150, dt); // the scorer runs to the corner
      p.stride += dt * 10;
    } else if (p.team === match.scorerTeam && !p.isKeeper && scorer) {
      moveToward(p, scorer.x, scorer.y, 130, dt); // team-mates mob him
    } else {
      movePlayer(p, 0, 0, 0, dt);
    }
    p.sprinting = false;
    updateStamina(p, dt);
  }
  stepLooseBall(match.ball, dt);
}

function updatePlay(match, dt, input) {
  const ball = match.ball;
  for (const p of match.players) tickPlayer(p, dt);
  if (ball.grace > 0) ball.grace -= dt;

  const next = chooseActivePlayer(match);
  if (next !== match.active) {
    match.active = next;
    match.switchTimer = 0.35;
  } else if (match.switchTimer > 0) {
    match.switchTimer -= dt;
  }

  driveActivePlayer(match, dt, input);
  for (const p of match.players) {
    if (p === match.active) continue;
    if (p.isKeeper) updateKeeper(match, p, dt);
    else updateOutfield(match, p, dt);
  }
  separatePlayers(match.players);

  if (ball.owner) {
    attachBall(ball, ball.owner);
  } else {
    const event = stepLooseBall(ball, dt);
    if (ball.hitPost) {
      ball.hitPost = false;
      match.emit('post');
    }
    if (event) {
      handleBallEvent(match, event);
      return;
    }
    const touch = resolvePossession(match);
    if (touch) match.emit(touch.type, touch.player);
  }

  const steal = resolveSteal(match);
  if (steal) {
    match.emit('steal', steal.player);
    if (steal.player.team === 0) match.active = steal.player;
  }
}

/** The keyboard's player: move, sprint, pass and charge a shot. */
function driveActivePlayer(match, dt, input) {
  const p = match.active;
  const ball = match.ball;
  if (!p || p.isKeeper) return;
  if (p.stumble > 0) {
    movePlayer(p, 0, 0, 0, dt);
    p.sprinting = false;
    updateStamina(p, dt);
    return;
  }
  const ax = input.axisX();
  const ay = input.axisY();
  const sprint = (ax !== 0 || ay !== 0) && input.held('sprint') && !p.winded;
  movePlayer(p, ax, ay, sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed, dt);
  p.sprinting = sprint;
  updateStamina(p, dt);

  if (ball.owner !== p) {
    match.charging = false;
    match.charge = 0;
    return;
  }
  attachBall(ball, p);

  if (input.held('shoot')) {
    match.charging = true;
    match.charge = Math.min(1, match.charge + dt / BALL.chargeTime);
  } else if (match.charging) {
    shootAtGoal(match, p, Math.max(0.15, match.charge));
    match.charging = false;
    match.charge = 0;
  }

  if (input.hit('pass')) {
    const mate = bestPassOption(match, p);
    if (mate) {
      kickPass(ball, p, mate);
      match.emit('kick', 0.35);
    }
    match.charging = false;
    match.charge = 0;
  }
}

/** Shoot at the goal, aiming with the direction the player faces; a harder shot is wilder. */
export function shootAtGoal(match, p, power) {
  const side = Math.sin(p.facing);
  const aim = clamp(MID_Y + side * GOAL.mouth * 0.42, MOUTH_TOP + 9, MOUTH_BOTTOM - 9);
  const error = (match.rng() - 0.5) * 2 * (6 + 30 * power * power);
  kickShot(match.ball, p, aim + error, power);
  match.shots[p.team]++;
  match.emit('kick', 0.5 + power * 0.5);
}

function handleBallEvent(match, event) {
  if (event.type === 'goal') scoreGoal(match, event.team);
  else if (event.type === 'throwin') giveThrowIn(match, event.spot);
  else if (event.type === 'goalkick') giveGoalKick(match, event.team);
}

function scoreGoal(match, team) {
  match.score[team]++;
  match.state = 'goal';
  match.stateTimer = MATCH.goalPause;
  match.scorerTeam = team;
  match.scorer = match.ball.lastPlayer;
  match.charge = 0;
  match.charging = false;
  setBanner(match, 'GOAL!', `${TEAMS[team].name} SCORE`, 'big', MATCH.goalPause);
  spawnConfetti(match, team);
  match.emit('goal', team);
}

function nearestOutfield(match, team, point) {
  let best = null;
  let bestDistance = Infinity;
  for (const p of match.players) {
    if (p.team !== team || p.isKeeper) continue;
    const d = Math.hypot(p.x - point.x, p.y - point.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = p;
    }
  }
  return best;
}

/** The ball left the side: it comes back at the nearest point on the touchline, to the other team. */
function giveThrowIn(match, spot) {
  const team = 1 - match.ball.lastTeam;
  const taker = nearestOutfield(match, team, spot);
  placeBall(match.ball, spot.x, spot.y);
  taker.x = spot.x;
  taker.y = spot.y;
  taker.vx = 0;
  taker.vy = 0;
  taker.facing = spot.y < MID_Y ? Math.PI / 2 : -Math.PI / 2;
  takePossession(match.ball, taker);
  match.ball.grace = 1;
  if (team === 0) match.active = taker;
  setBanner(match, 'THROW-IN', `${TEAMS[team].name} BALL`, 'small', 1.2);
  match.emit('throwin', team);
}

/** The ball went behind off a shot or a deflection: the keeper of that end restarts with it. */
function giveGoalKick(match, team) {
  const spot = goalKickSpot(team);
  const keeper = match.players.find((p) => p.team === team && p.isKeeper);
  placeBall(match.ball, spot.x, spot.y);
  keeper.x = spot.x;
  keeper.y = spot.y;
  keeper.vx = 0;
  keeper.vy = 0;
  keeper.kickTimer = 0;
  keeper.facing = attackDir(team) > 0 ? 0 : Math.PI;
  takePossession(match.ball, keeper);
  match.ball.grace = 1;
  setBanner(match, 'GOAL KICK', `${TEAMS[team].name} BALL`, 'small', 1.2);
  match.emit('throwin', team);
}
