// POCKET CUP — every tunable number in one place: the view, the pitch, the teams, the physics.

/** The canvas the whole game is drawn on (16:10, scaled to the window by style.css). */
export const VIEW = { width: 1280, height: 800 };

/** The marked pitch, in canvas pixels. Goals stand on the left and right touchlines. */
export const PITCH = {
  x: 110,
  y: 104,
  width: 1060,
  height: 640,
  circle: 62, // centre circle radius
  corner: 16, // corner arc radius
  boxDepth: 150, // penalty box: how far it runs into the pitch
  boxHeight: 300,
  sixDepth: 60, // goal area
  sixHeight: 200,
  spot: 105, // penalty spot distance from the goal line
};

/** The goals: the mouth is measured along the pitch's width, the net hangs behind the goal line. */
export const GOAL = { mouth: 150, depth: 34, postRadius: 5, crossbar: 46 };

/** Match flow timings, in seconds. */
export const MATCH = {
  title: 'POCKET CUP',
  stage: 'FIVE-A-SIDE FINALS',
  seconds: 120,
  kickoffPause: 1.1,
  goalPause: 2.8,
};

/**
 * The two sides. `attackDir` is +1 when the team attacks towards the right goal, -1 towards the left.
 * `kit` is the outfield strip, `keeper` the goalkeeper's, `ink` the number colour.
 */
export const TEAMS = [
  {
    id: 0,
    name: 'HARBOUR',
    short: 'HAR',
    attackDir: 1,
    kit: '#17b7a6',
    kitDark: '#0b8172',
    trim: '#e9fffb',
    ink: '#053b35',
    keeper: '#f2bb3c',
    keeperInk: '#3d2a00',
  },
  {
    id: 1,
    name: 'SUMMIT',
    short: 'SUM',
    attackDir: -1,
    kit: '#ff6a55',
    kitDark: '#c93d29',
    trim: '#fff3ee',
    ink: '#5a150b',
    keeper: '#8d70f2',
    keeperInk: '#1d124d',
  },
];

/** 4-4-1 in miniature: a keeper, a defender, two wings and a forward. `nx`/`ny` are home spots in the team's own half. */
export const FORMATION = [
  { role: 'keeper', number: 1, nx: 0.045, ny: 0.5 },
  { role: 'defender', number: 4, nx: 0.2, ny: 0.5 },
  { role: 'left wing', number: 7, nx: 0.36, ny: 0.2 },
  { role: 'right wing', number: 11, nx: 0.36, ny: 0.8 },
  { role: 'forward', number: 9, nx: 0.33, ny: 0.5 },
];

/** Player movement, stamina and tackling. */
export const PLAYER = {
  radius: 14,
  walkSpeed: 172,
  sprintSpeed: 285,
  accel: 9,
  sprintDrain: 0.3, // stamina per second while sprinting
  walkRecover: 0.14, // stamina per second while walking
  restRecover: 0.3, // stamina per second while standing
  sprintFloor: 0.25, // a winded player sprints again above this
  reach: 5, // how far beyond body + ball a player can take a loose ball
  stealChance: 0.45, // a standing tackle on a walking carrier
  sprintStealChance: 0.75, // sprinting with the ball makes it easy to lose
  shieldTime: 0.4, // a fresh touch cannot be robbed at once
  stumbleTime: 0.45, // a robbed player cannot win it straight back
};

/** Ball physics and kicking. */
export const BALL = {
  radius: 8,
  groundFriction: 1.35, // per second, exponential
  airFriction: 0.45,
  gravity: 900,
  bounce: 0.55,
  restSpeed: 22,
  passSpeedMin: 430,
  passSpeedMax: 780,
  shotSpeedMin: 520,
  shotSpeedMax: 1040,
  shotLiftMin: 70,
  shotLiftMax: 250, // a full-power shot climbs about 35px: it stays under the crossbar but is hard to stop
  chargeTime: 0.75, // seconds of holding the shoot key for a full-power shot
  reach: 5, // how far beyond body + ball an outfield player can take a loose ball
  keeperReach: 4,
  diveReach: 4, // extra reach while the keeper is at full stretch
  blockSpeed: 520, // a ball faster than this is deflected by a body, not taken
};

/** The CPU side's temperament. Lower numbers make it easier to play against. */
export const CPU = {
  outfieldSpeed: 158,
  pressSpeed: 176,
  chaseSpeed: 190,
  keeperSpeed: 190,
  keeperReaction: 0.22, // seconds before the keeper reacts to a shot
  keeperDiveSpeed: 260,
  keeperDiveTime: 0.5,
  keeperHold: 0.7, // how long a keeper holds a save before releasing it
  shotRange: 250,
  shotAimError: 38, // how far a CPU shot can stray from where it was aimed
  passPressure: 78, // an opponent this close makes the carrier look for a pass
  decisionGap: 0.55,
};
