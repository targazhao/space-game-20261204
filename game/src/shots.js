// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward from
// a fresh world for a fixed number of steps, steered by a simple autopilot (set a nav target for
// the nearest thing worth flying to, scan when an uncharted world is near, survey in range, and
// make for a station when the tank runs low), so the frame is what a real game looks like and
// the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { surveyTarget } from './scan.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 42;
const END_LIMIT_SECONDS = 600;

/** A standoff point near a world: close enough to survey, outside its edge. */
function surveyPoint(world, ship) {
  const dx = ship.x - world.x;
  const dy = ship.y - world.y;
  const d = Math.hypot(dx, dy) || 1;
  const stand = world.radius + 46;
  return { x: world.x + (dx / d) * stand, y: world.y + (dy / d) * stand };
}

/** Where the autopilot wants to fly next, and whether to scan or survey on the way. */
function pilotPlan(state) {
  const ship = state.ship;
  // Low tank first: the nearest station.
  if (state.fuel < 30) {
    let best = null;
    let bestD = Infinity;
    for (const station of state.stations) {
      const d = Math.hypot(station.x - ship.x, station.y - ship.y);
      if (d < bestD) {
        best = station;
        bestD = d;
      }
    }
    const dx = ship.x - best.x;
    const dy = ship.y - best.y;
    const d = Math.hypot(dx, dy) || 1;
    return { nav: { x: best.x + (dx / d) * 60, y: best.y + (dy / d) * 60 }, scan: false };
  }
  // The nearest revealed world still to survey.
  let target = null;
  let bestD = Infinity;
  for (const world of state.worlds) {
    if (!world.revealed || world.surveyed) continue;
    const d = Math.hypot(world.x - ship.x, world.y - ship.y);
    if (d < bestD) {
      target = world;
      bestD = d;
    }
  }
  if (target) return { nav: surveyPoint(target, ship), scan: false };
  // A salvage pod on the way.
  for (const pod of state.pods) {
    if (pod.taken) continue;
    const d = Math.hypot(pod.x - ship.x, pod.y - ship.y);
    if (d < 500 && d < bestD) {
      target = pod;
      bestD = d;
    }
  }
  if (target) return { nav: { x: target.x, y: target.y }, scan: false };
  // Nothing charted left: fly at the nearest uncharted ghost and scan for it.
  let hidden = null;
  bestD = Infinity;
  for (const world of state.worlds) {
    if (!world.hidden || world.revealed) continue;
    const d = Math.hypot(world.x - ship.x, world.y - ship.y);
    if (d < bestD) {
      hidden = world;
      bestD = d;
    }
  }
  if (hidden) {
    const scan = bestD < 400 && state.scanCooldown <= 0;
    return { nav: surveyPoint(hidden, ship), scan };
  }
  return { nav: { x: 640, y: 360 }, scan: false };
}

function pilotStep(world, state) {
  const plan = pilotPlan(state);
  state.nav = plan.nav;
  const survey = surveyTarget(state) !== null;
  return world.step(STEP, { tx: 0, ty: 0, scanPressed: plan.scan, surveyPressed: survey });
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best salvage to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
      const events = pilotStep(world, state);
      if (events & (EVENT_WIN | EVENT_OVER)) break;
      // Stop while the mission is still visibly under way: a few worlds charted, the
      // hold part full, fuel spent — never a finished mission.
      if (state.samples >= 4 || state.salvage >= 450) break;
    }
    // End the frame mid-flight with a fresh scan pulse expanding, so the shot shows the
    // scan answering and the ship burning toward its next world.
    state.scanCooldown = 0;
    state.nav = pilotPlan(state).nav;
    world.step(STEP, { tx: 0, ty: 0, scanPressed: true, surveyPressed: false });
    for (let index = 0; index < 22; index += 1) {
      pilotStep(world, state);
    }
    return { screen: SCREEN_PLAY, best: state.salvage };
  }
  // End: fly the whole mission until it is won (or, failing that, lost).
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    const events = pilotStep(world, state);
    if (events & EVENT_WIN) return { screen: SCREEN_COMPLETE, best: state.salvage };
    if (events & EVENT_OVER) break;
  }
  return { screen: state.won ? SCREEN_COMPLETE : SCREEN_OVER, best: state.salvage };
}
