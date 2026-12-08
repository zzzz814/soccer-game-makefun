// The screenshot scenarios. With ?shot=<name> in the URL the game draws one fixed, seeded state under the normal HUD and does not animate.

import { createMatch, spawnConfetti, tickConfetti } from './game.js';
import { placeBall, takePossession } from './ball.js';
import { MID_X, MID_Y } from './pitch.js';

/** The scenarios, in the order shots.json lists them. */
export const SHOT_SCENARIOS = [
  {
    name: 'cover',
    caption: 'The title screen over the kickoff scene: both teams lined up, the ball on the centre spot, 0-0 at 2:00.',
  },
  {
    name: 'play',
    caption: 'Open play: a Harbour winger dribbling up the wing, a team-mate running, two Summit players closing in, 1-0 at 1:12.',
  },
  {
    name: 'goal',
    caption: 'The moment of a goal: the ball in the net, the GOAL banner, confetti falling, 2-1 at 0:34.',
  },
  {
    name: 'final',
    caption: 'Full time: the final score, the result line, the shots count and the play-again prompt.',
  },
];

function place(match, team, role, x, y) {
  const p = match.players.find((q) => q.team === team && q.role === role);
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  return p;
}

function look(p, x, y, pace = 0) {
  p.facing = Math.atan2(y - p.y, x - p.x);
  if (pace > 0) {
    p.vx = Math.cos(p.facing) * pace;
    p.vy = Math.sin(p.facing) * pace;
  }
  p.stride = (p.x + p.y) * 0.013;
  return p;
}

/** The title screen over a live kickoff: everyone in their own half, the ball on the centre spot. */
function coverShot(match) {
  match.time = 0;
  return match;
}

/** Open play: the winger on the ball, a forward running beyond him, two defenders closing. */
function playShot(match) {
  match.state = 'play';
  match.score = [1, 0];
  match.clock = 72;
  match.time = 41;

  const winger = look(place(match, 0, 'right wing', 772, 598), 1000, 560, 160);
  winger.stamina = 0.55;
  look(place(match, 0, 'forward', 906, 366), 1100, 400, 165);
  look(place(match, 0, 'left wing', 612, 232), 900, 300, 140);
  look(place(match, 0, 'defender', 404, 430), 800, 430, 60);
  look(place(match, 0, 'keeper', 134, 424), 640, 424);

  look(place(match, 1, 'left wing', 878, 556), winger.x, winger.y, 170);
  look(place(match, 1, 'forward', 790, 480), winger.x, winger.y, 150);
  look(place(match, 1, 'defender', 1012, 446), 900, 420, 90);
  look(place(match, 1, 'right wing', 702, 300), 800, 380, 120);
  look(place(match, 1, 'keeper', 1146, 428), 900, 428);

  takePossession(match.ball, winger);
  match.ball.roll = 1.2;
  match.active = winger;
  match.charging = true;
  match.charge = 0.42;
  return match;
}

/** The moment of a goal: the ball in the net, the keeper beaten at full stretch, confetti in the air. */
function goalShot(match) {
  match.state = 'goal';
  match.stateTimer = 1.7;
  match.score = [2, 1];
  match.clock = 34;
  match.time = 86;
  match.scorerTeam = 0;

  const scorer = look(place(match, 0, 'forward', 1068, 452), 1120, 300, 150);
  match.scorer = scorer;
  look(place(match, 0, 'right wing', 944, 566), scorer.x, scorer.y, 140);
  look(place(match, 0, 'left wing', 772, 296), scorer.x, scorer.y, 150);
  look(place(match, 0, 'defender', 474, 440), scorer.x, scorer.y, 90);
  look(place(match, 0, 'keeper', 136, 424), 640, 424);

  const keeper = place(match, 1, 'keeper', 1150, 468);
  keeper.diveTimer = 0.3;
  keeper.diveDir = 1;
  look(place(match, 1, 'defender', 1046, 376), 1100, 420, 60);
  look(place(match, 1, 'left wing', 884, 506), scorer.x, scorer.y, 70);
  look(place(match, 1, 'right wing', 702, 322), scorer.x, scorer.y, 80);
  look(place(match, 1, 'forward', 566, 430), 1000, 430, 60);

  placeBall(match.ball, 1190, 442);
  match.ball.inNet = true;
  match.ball.netSide = 1;
  match.ball.vx = 70;
  match.ball.vy = -24;
  match.ball.roll = 2.4;
  match.ball.lastTeam = 0;
  match.ball.lastPlayer = scorer;
  match.banner = { text: 'GOAL!', sub: 'HARBOUR SCORE', kind: 'big', timer: 1.7 };

  spawnConfetti(match, 0);
  for (let i = 0; i < 48; i++) tickConfetti(match, 1 / 60);
  return match;
}

/** Full time: the players where the last move left them, under the result card. */
function finalShot(match) {
  match.state = 'fulltime';
  match.score = [2, 1];
  match.shots = [7, 5];
  match.clock = 0;
  match.time = 120;

  look(place(match, 0, 'forward', 1100, 300), 1180, 200, 0);
  look(place(match, 0, 'left wing', 420, 168), 640, 300, 0);
  look(place(match, 0, 'right wing', 520, 688), 640, 500, 0);
  look(place(match, 0, 'defender', 330, 640), 640, 500, 0);
  look(place(match, 0, 'keeper', 140, 424), 640, 424);
  look(place(match, 1, 'keeper', 1146, 430), 640, 430);
  look(place(match, 1, 'defender', 960, 662), 640, 500, 0);
  look(place(match, 1, 'left wing', 880, 160), 640, 300, 0);
  look(place(match, 1, 'right wing', 760, 700), 640, 500, 0);
  look(place(match, 1, 'forward', 620, 150), 640, 300, 0);

  placeBall(match.ball, MID_X, MID_Y);
  return match;
}

/** Build the frozen match a screenshot scenario shows. */
export function buildShot(name, seed = 7) {
  const match = createMatch(seed);
  match.frozen = true;
  if (name === 'play') return playShot(match);
  if (name === 'goal') return goalShot(match);
  if (name === 'final') return finalShot(match);
  return coverShot(match);
}
