// Pitch geometry: the lines, the boxes, the goals and the helpers the physics and the drawing share.

import { GOAL, PITCH } from './config.js';

export const LEFT = PITCH.x;
export const RIGHT = PITCH.x + PITCH.width;
export const TOP = PITCH.y;
export const BOTTOM = PITCH.y + PITCH.height;
export const MID_X = LEFT + PITCH.width / 2;
export const MID_Y = TOP + PITCH.height / 2;
export const MOUTH_TOP = MID_Y - GOAL.mouth / 2;
export const MOUTH_BOTTOM = MID_Y + GOAL.mouth / 2;

/** The four posts, as points. */
export const POSTS = [
  { x: LEFT, y: MOUTH_TOP },
  { x: LEFT, y: MOUTH_BOTTOM },
  { x: RIGHT, y: MOUTH_TOP },
  { x: RIGHT, y: MOUTH_BOTTOM },
];

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** The goal line a team shoots at (team 0 attacks right). */
export const attackingGoalX = (teamId) => (teamId === 0 ? RIGHT : LEFT);
/** The goal line a team defends. */
export const ownGoalX = (teamId) => (teamId === 0 ? LEFT : RIGHT);
/** The direction a team attacks: +1 to the right, -1 to the left. */
export const attackDir = (teamId) => (teamId === 0 ? 1 : -1);

export const inMouth = (y) => y > MOUTH_TOP && y < MOUTH_BOTTOM;

/** The net behind a goal line: side 0 is the left net, side 1 the right one. */
export function netRect(side) {
  const x0 = side === 0 ? LEFT - GOAL.depth : RIGHT;
  return { x0, x1: x0 + GOAL.depth, y0: MOUTH_TOP, y1: MOUTH_BOTTOM };
}

/** The penalty box of a side (0 left, 1 right) as a rectangle to stroke. */
export function boxRect(side) {
  const w = PITCH.boxDepth;
  const x = side === 0 ? LEFT : RIGHT - w;
  return { x, y: MID_Y - PITCH.boxHeight / 2, w, h: PITCH.boxHeight };
}

/** The goal area of a side. */
export function sixRect(side) {
  const w = PITCH.sixDepth;
  const x = side === 0 ? LEFT : RIGHT - w;
  return { x, y: MID_Y - PITCH.sixHeight / 2, w, h: PITCH.sixHeight };
}

/** The penalty spot of a side. */
export function spotOf(side) {
  return { x: side === 0 ? LEFT + PITCH.spot : RIGHT - PITCH.spot, y: MID_Y };
}

/** Where a formation spot lands on the pitch for a team attacking in `dir`. */
export function formationPoint(nx, ny, dir) {
  return {
    x: dir > 0 ? LEFT + nx * PITCH.width : RIGHT - nx * PITCH.width,
    y: TOP + ny * PITCH.height,
  };
}

/** The nearest point on the touchline, pulled a little way into the pitch, for a throw-in. */
export function touchlineSpot(x, y) {
  return { x: clamp(x, LEFT + 46, RIGHT - 46), y: y < MID_Y ? TOP + 14 : BOTTOM - 14 };
}

/** Where a goal kick is taken from: just outside the goal area of the defending side. */
export function goalKickSpot(teamId) {
  return { x: ownGoalX(teamId) + attackDir(teamId) * (PITCH.sixDepth + 28), y: MID_Y };
}

/** Keep a point inside the pitch, `inset` pixels in from the lines. */
export function insidePitch(p, inset) {
  p.x = clamp(p.x, LEFT + inset, RIGHT - inset);
  p.y = clamp(p.y, TOP + inset, BOTTOM - inset);
  return p;
}
