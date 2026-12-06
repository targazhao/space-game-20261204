// The survey ship's thrust and drift: velocity, drag and a speed cap, nothing else. The world
// decides where the thrust comes from (keys, or the autopilot's nav target); this file only
// moves the ship the way space does.
import { FIELD, SHIP } from './config.js';

/** A fresh ship at its berth, nose up, engines cold. */
export function createShip() {
  return {
    x: SHIP.startX,
    y: SHIP.startY,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    thrustX: 0,
    thrustY: 0,
  };
}

/**
 * One fixed step of thrust and drift. `tx` and `ty` are the thrust direction, each in [-1, 1];
 * thrust costs fuel, which the caller tracks. Returns true while the engines are burning.
 */
export function applyThrust(ship, tx, ty, dt) {
  const mag = Math.hypot(tx, ty);
  ship.thrusting = mag > 0.05;
  if (ship.thrusting) {
    const nx = tx / (mag || 1);
    const ny = ty / (mag || 1);
    ship.thrustX = nx;
    ship.thrustY = ny;
    ship.vx += nx * SHIP.accel * dt;
    ship.vy += ny * SHIP.accel * dt;
    // Face the burn: the nose follows the thrust, eased so it never snaps.
    const wanted = Math.atan2(ny, nx);
    let diff = wanted - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += diff * Math.min(1, SHIP.turnRate * dt);
  }
  // Drag is gentle in vacuum: the ship keeps most of its drift, so a burn is a commitment.
  const damp = Math.exp(-SHIP.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The Reach has an edge: bounce softly off it instead of vanishing.
  if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }
  return ship.thrusting;
}

/** How fast the ship is moving, in pixels a second. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
