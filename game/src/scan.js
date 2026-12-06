// The scan pulse and the survey: what a scan reveals, and what a survey brings back. A scan
// is an expanding ring that wakes hidden worlds as its front passes them; a survey is pressed
// close to a revealed world and trades fuel for salvage and a log entry.
import { FUEL, SCAN, SURVEY } from './config.js';

/** "T+04:37" for a mission clock in seconds. */
export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `T+${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

/** Start a scan pulse at the ship, if the cooldown has run out and there is fuel to spend. */
export function startScan(state) {
  if (state.scan.active || state.scanCooldown > 0 || state.fuel < FUEL.scanCost) return false;
  state.scan.active = true;
  state.scan.x = state.ship.x;
  state.scan.y = state.ship.y;
  state.scan.r = 0;
  state.scanCooldown = SCAN.cooldown;
  state.fuel -= FUEL.scanCost;
  return true;
}

/**
 * Grow the pulse one step. Hidden worlds the front has reached are revealed and reported, so
 * the caller can play the reveal sound and write the log. Returns the worlds revealed this step.
 */
export function updateScan(state, dt) {
  const revealed = [];
  if (!state.scan.active) return revealed;
  state.scan.r += (SCAN.range / SCAN.duration) * dt;
  for (const world of state.worlds) {
    if (!world.hidden || world.revealed) continue;
    const d = Math.hypot(world.x - state.scan.x, world.y - state.scan.y);
    if (d <= state.scan.r + world.radius) {
      world.revealed = true;
      revealed.push(world);
    }
  }
  if (state.scan.r >= SCAN.range) state.scan.active = false;
  return revealed;
}

/** The nearest revealed, unsurveyed world within survey reach of the ship, or null. */
export function surveyTarget(state) {
  let best = null;
  let bestD = Infinity;
  for (const world of state.worlds) {
    if (!world.revealed || world.surveyed) continue;
    const d = Math.hypot(world.x - state.ship.x, world.y - state.ship.y) - world.radius;
    if (d <= SURVEY.reach && d < bestD) {
      best = world;
      bestD = d;
    }
  }
  return best;
}

/**
 * Survey `world`: fuel out, salvage and a sample in, and a log entry saying what was found.
 * Returns the salvage gained, or 0 when the survey cannot happen.
 */
export function surveyWorld(state, world) {
  if (world.surveyed || !world.revealed || state.fuel < FUEL.surveyCost) return 0;
  state.fuel -= FUEL.surveyCost;
  world.surveyed = true;
  state.samples += 1;
  const gained = world.salvage;
  state.salvage += gained;
  addLog(state, `Surveyed ${world.name}: ${world.find}. Salvage +${gained}.`);
  return gained;
}

/** Append a timestamped line to the discovery log, newest last, keeping the last forty. */
export function addLog(state, text) {
  state.log.push({ t: formatClock(state.time), text });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}
