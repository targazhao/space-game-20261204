// The Veridian Reach itself: the seeded star map (worlds, stations, hazards, salvage pods),
// and the one fixed step that runs all of it — thrust and drift, nav autopilot, scan and survey,
// refuel, hazards, pickups, and the win and lose checks. step() returns what happened as bit
// flags, so the caller can react (sounds, log lines) without the world knowing about screens.
import { ASTEROID_FIELDS, FIELD, FLARE_ZONES, FUEL, POD, SCAN, STATIONS, WIN_SALVAGE, WORLD_COUNT, WORLDS } from './config.js';
import { range, rangeInt } from './random.js';
import { applyThrust, createShip } from './ship.js';
import { addLog, startScan, surveyTarget, surveyWorld, updateScan } from './scan.js';

export const EVENT_SCAN = 1;
export const EVENT_REVEAL = 2;
export const EVENT_SURVEY = 4;
export const EVENT_PICKUP = 8;
export const EVENT_REFUEL = 16;
export const EVENT_HIT = 32;
export const EVENT_FLARE = 64;
export const EVENT_WIN = 128;
export const EVENT_OVER = 256;
export const EVENT_LOW_FUEL = 512;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Build one seeded Reach: background stars, nebulae, worlds, stations, hazards and pods. */
export function createWorld(random) {
  const stars = [];
  for (let i = 0; i < 170; i += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      r: 0.5 + random() * 1.6,
      twinkle: random() * Math.PI * 2,
      speed: 0.6 + random() * 2.2,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 5; i += 1) {
    nebulae.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      r: 150 + random() * 190,
      color: ['#1b2a52', '#3a1f4d', '#0f3a3a'][i % 3],
    });
  }
  const worlds = WORLDS.map((def) => ({
    ...def,
    x: def.x + range(random, -22, 22),
    y: def.y + range(random, -18, 18),
    revealed: !def.hidden,
    surveyed: false,
    salvage: rangeInt(random, def.salvageMin, def.salvageMax),
    spin: random() * Math.PI * 2,
    spinSpeed: range(random, 0.05, 0.25) * (random() < 0.5 ? -1 : 1),
  }));
  const stations = STATIONS.map((def) => ({ ...def, spin: random() * Math.PI * 2 }));
  const fields = ASTEROID_FIELDS.map((def) => {
    const rocks = [];
    for (let i = 0; i < def.rocks; i += 1) {
      const angle = random() * Math.PI * 2;
      const dist = random() * def.radius * 0.9;
      rocks.push({
        x: def.x + Math.cos(angle) * dist,
        y: def.y + Math.sin(angle) * dist,
        r: 5 + random() * 9,
        angle: random() * Math.PI * 2,
        spin: range(random, -0.6, 0.6),
        cx: def.x,
        cy: def.y,
        orbit: dist,
        orbitAngle: angle,
        orbitSpeed: range(random, 0.02, 0.09) * (random() < 0.5 ? -1 : 1),
      });
    }
    return { ...def, rocks };
  });
  const flares = FLARE_ZONES.map((def) => ({ ...def, phase: random() * Math.PI * 2 }));
  const pods = [];
  for (let i = 0; i < POD.count; i += 1) {
    // Keep pods out from behind the log panel (right side, upper half).
    let x = range(random, 50, FIELD.width - 60);
    let y = range(random, 90, FIELD.height - 50);
    if (x > 950 && y < 450) y = range(random, 470, FIELD.height - 50);
    pods.push({
      x,
      y,
      salvage: rangeInt(random, POD.minSalvage, POD.maxSalvage),
      taken: false,
      bob: random() * Math.PI * 2,
    });
  }

  const state = {
    stars,
    nebulae,
    worlds,
    stations,
    fields,
    flares,
    pods,
    ship: createShip(),
    fuel: FUEL.start,
    salvage: 0,
    samples: 0,
    time: 0,
    log: [],
    scan: { active: false, x: 0, y: 0, r: 0 },
    scanCooldown: 0,
    nav: null,
    hitCooldown: 0,
    flareInside: false,
    lowFuelWarned: false,
    won: false,
    over: false,
    overReason: '',
  };

  function reset() {
    state.ship = createShip();
    for (const world of state.worlds) {
      world.revealed = !world.hidden;
      world.surveyed = false;
    }
    for (const pod of state.pods) pod.taken = false;
    state.fuel = FUEL.start;
    state.salvage = 0;
    state.samples = 0;
    state.time = 0;
    state.log = [];
    state.scan = { active: false, x: 0, y: 0, r: 0 };
    state.scanCooldown = 0;
    state.nav = null;
    state.hitCooldown = 0;
    state.flareInside = false;
    state.lowFuelWarned = false;
    state.won = false;
    state.over = false;
    state.overReason = '';
    addLog(state, 'Kestrel launched from Waystation Halcyon. Survey the Reach.');
  }

  /** The nearest station and its distance, for refuel and stranding checks. */
  function nearestStation() {
    let best = null;
    let bestD = Infinity;
    for (const station of state.stations) {
      const d = distance(state.ship.x, state.ship.y, station.x, station.y);
      if (d < bestD) {
        best = station;
        bestD = d;
      }
    }
    return { station: best, distance: bestD };
  }

  /**
   * One fixed step. `input` is { tx, ty, scanPressed, surveyPressed, nav, clearNav }.
   * Manual thrust clears a nav target; a nav target steers the ship when no keys are held.
   */
  function step(dt, input) {
    let events = 0;
    if (state.won || state.over) return events;
    state.time += dt;
    if (state.scanCooldown > 0) state.scanCooldown -= dt;
    if (state.hitCooldown > 0) state.hitCooldown -= dt;

    // Steering: keys first, then the nav target's autopilot.
    let tx = input.tx || 0;
    let ty = input.ty || 0;
    if ((tx !== 0 || ty !== 0) && state.nav) state.nav = null;
    if (tx === 0 && ty === 0 && state.nav) {
      const dx = state.nav.x - state.ship.x;
      const dy = state.nav.y - state.ship.y;
      const d = Math.hypot(dx, dy);
      if (d < 26) {
        state.nav = null;
      } else {
        // Brake as the target nears, so the ship arrives instead of orbiting it.
        const speed = Math.hypot(state.ship.vx, state.ship.vy);
        const want = Math.min(300, 60 + d * 0.9);
        const vx = (dx / d) * want;
        const vy = (dy / d) * want;
        tx = Math.max(-1, Math.min(1, (vx - state.ship.vx) / 130));
        ty = Math.max(-1, Math.min(1, (vy - state.ship.vy) / 130));
        if (speed > want + 40 && (state.ship.vx * dx + state.ship.vy * dy) > 0) {
          tx = -state.ship.vx / 200;
          ty = -state.ship.vy / 200;
        }
      }
    }

    const hasFuel = state.fuel > 0;
    if (!hasFuel) {
      tx = 0;
      ty = 0;
    }
    const thrusting = applyThrust(state.ship, tx, ty, dt);
    if (thrusting && hasFuel) {
      state.fuel = Math.max(0, state.fuel - FUEL.thrustPerSecond * dt);
    }

    if (input.scanPressed && startScan(state)) {
      events |= EVENT_SCAN;
      addLog(state, 'Scan pulse fired.');
    }
    const revealed = updateScan(state, dt);
    if (revealed.length > 0) {
      events |= EVENT_REVEAL;
      for (const world of revealed) addLog(state, `Scan revealed ${world.name} — ${world.kind} world, uncharted.`);
    }
    if (input.surveyPressed) {
      const target = surveyTarget(state);
      if (target) {
        const gained = surveyWorld(state, target);
        if (gained > 0) events |= EVENT_SURVEY;
      }
    }

    // Refuel at a station, or trickle back from empty when one is in emergency range.
    const { station, distance: stationD } = nearestStation();
    if (stationD <= FUEL.refuelRadius && state.fuel < FUEL.max) {
      state.fuel = Math.min(FUEL.max, state.fuel + FUEL.refuelPerSecond * dt);
      events |= EVENT_REFUEL;
      if (state.fuel >= FUEL.max && !state.refuelLogged) {
        state.refuelLogged = true;
        addLog(state, `Refuelled at ${station.name}. Tanks full.`);
      }
    } else if (stationD > FUEL.refuelRadius) {
      state.refuelLogged = false;
    }
    if (state.fuel <= 0 && stationD <= FUEL.emergencyRange) {
      state.fuel = Math.min(15, state.fuel + FUEL.emergencyPerSecond * dt);
      if (!state.emergencyLogged) {
        state.emergencyLogged = true;
        addLog(state, `Emergency reserve from ${station.name} — limp in and refuel.`);
      }
    } else if (state.fuel > 15) {
      state.emergencyLogged = false;
    }

    // Salvage pods: fly through one to pick it up.
    for (const pod of state.pods) {
      if (pod.taken) continue;
      if (distance(state.ship.x, state.ship.y, pod.x, pod.y) <= POD.radius) {
        pod.taken = true;
        state.salvage += pod.salvage;
        events |= EVENT_PICKUP;
        addLog(state, `Recovered a salvage pod. Salvage +${pod.salvage}.`);
      }
    }

    // Asteroid fields: a rock costs fuel and throws the ship off course.
    if (state.hitCooldown <= 0) {
      for (const field of state.fields) {
        for (const rock of field.rocks) {
          const d = distance(state.ship.x, state.ship.y, rock.x, rock.y);
          if (d < rock.r + 13) {
            state.fuel = Math.max(0, state.fuel - FUEL.asteroidHitCost);
            state.hitCooldown = 1;
            state.ship.vx = ((state.ship.x - rock.x) / (d || 1)) * 180;
            state.ship.vy = ((state.ship.y - rock.y) / (d || 1)) * 180;
            events |= EVENT_HIT;
            addLog(state, 'Hull scrape in the rocks — fuel leaking.');
            break;
          }
        }
        if (events & EVENT_HIT) break;
      }
    }

    // Solar flares drain fuel while the ship sits inside one.
    let inFlare = false;
    for (const flare of state.flares) {
      if (distance(state.ship.x, state.ship.y, flare.x, flare.y) <= flare.radius) inFlare = true;
    }
    if (inFlare) {
      state.fuel = Math.max(0, state.fuel - FUEL.flareDrainPerSecond * dt);
      if (!state.flareInside) {
        state.flareInside = true;
        events |= EVENT_FLARE;
        addLog(state, 'Solar flare — shields holding, fuel draining. Get clear.');
      }
    } else {
      state.flareInside = false;
    }

    // Rocks drift on their slow orbits; worlds turn; the clock's starfield twinkles.
    for (const field of state.fields) {
      for (const rock of field.rocks) {
        rock.orbitAngle += rock.orbitSpeed * dt;
        rock.angle += rock.spin * dt;
        rock.x = rock.cx + Math.cos(rock.orbitAngle) * rock.orbit;
        rock.y = rock.cy + Math.sin(rock.orbitAngle) * rock.orbit;
      }
    }
    for (const world of state.worlds) world.spin += world.spinSpeed * dt;
    for (const station of state.stations) station.spin += 0.4 * dt;

    if (state.fuel <= FUEL.lowWarning && !state.lowFuelWarned) {
      state.lowFuelWarned = true;
      events |= EVENT_LOW_FUEL;
      addLog(state, 'Fuel low — make for a station.');
    } else if (state.fuel > FUEL.lowWarning + 10) {
      state.lowFuelWarned = false;
    }

    // Win: every world surveyed, or a thousand salvage in the hold.
    if (state.samples >= WORLD_COUNT || state.salvage >= WIN_SALVAGE) {
      state.won = true;
      events |= EVENT_WIN;
      addLog(state, state.samples >= WORLD_COUNT
        ? 'All eight worlds surveyed. The Reach is charted.'
        : 'Salvage hold past 1,000. The mission pays for itself.');
      return events;
    }

    // Lose: an empty tank with no station close enough to limp to.
    if (state.fuel <= 0 && stationD > FUEL.emergencyRange) {
      state.over = true;
      state.overReason = 'Out of fuel, adrift in the dark — no station in range.';
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, nearestStation };
}
