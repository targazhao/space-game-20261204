// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, paused, stranded and mission complete.
//
// ?seed=N fixes the star map. ?shot=start|play|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, FUEL, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_LOW_FUEL, EVENT_OVER, EVENT_PICKUP, EVENT_REVEAL, EVENT_SCAN, EVENT_SURVEY, EVENT_WIN } from './world.js';
import { surveyTarget } from './scan.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, ACTION_SURVEY, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createHud } from './hud.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const hud = createHud(canvas);
const audio = createAudio();

// For automated checks: the live state, reachable from the page.
window.__game = { world, seed };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.drawWorld(world.state, world.state.time);
    hud.drawHud(world.state, scene.screen, scene.best, world.state.time, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toField(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.ensure();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey the Veridian Reach.');
  }

  function endGame(won) {
    screen = won ? SCREEN_COMPLETE : SCREEN_OVER;
    if (world.state.salvage > best) {
      best = world.state.salvage;
      saveBest(best);
    }
    announce(won
      ? `Mission complete. Salvage ${world.state.salvage}.`
      : `Stranded. Salvage ${world.state.salvage}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const nav = input.takeNav();
    if (nav && screen === SCREEN_PLAY) {
      world.state.nav = nav;
      audio.ensure();
    }
    if (actions & ACTION_CONFIRM && screen !== SCREEN_PLAY && screen !== SCREEN_PAUSED) {
      audio.ensure();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_SCAN) {
        audio.ensure();
        pendingScan = true;
      }
      if (actions & ACTION_SURVEY) pendingSurvey = true;
    }
  }

  let pendingScan = false;
  let pendingSurvey = false;

  function step() {
    if (screen === SCREEN_TITLE) {
      // The map lives behind the title: rocks drift, stars twinkle, nothing scores.
      world.step(STEP, { tx: 0, ty: 0, scanPressed: false, surveyPressed: false });
      // Keep the title's backdrop pristine: no fuel spent, no clock run, no log grown.
      world.state.fuel = FUEL.start;
      world.state.time = 0;
      world.state.log = [];
      return;
    }
    const thrust = input.thrust();
    const events = world.step(STEP, {
      tx: thrust.x,
      ty: thrust.y,
      scanPressed: pendingScan,
      surveyPressed: pendingSurvey,
    });
    pendingScan = false;
    pendingSurvey = false;
    audio.setThrust(world.state.ship.thrusting && screen === SCREEN_PLAY);
    if (events & EVENT_SCAN) audio.scan();
    if (events & EVENT_REVEAL) audio.reveal();
    if (events & EVENT_SURVEY) audio.survey();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_HIT) {
      audio.hit();
      announce('Hull scrape in the rocks.');
    }
    if (events & EVENT_LOW_FUEL) audio.lowFuel();
    if (events & EVENT_WIN) {
      audio.win();
      endGame(true);
    } else if (events & EVENT_OVER) {
      audio.setThrust(false);
      endGame(false);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const survey = screen === SCREEN_PLAY ? surveyTarget(world.state) : null;
    renderer.drawWorld(world.state, world.state.time);
    hud.drawHud(world.state, screen, best, world.state.time, survey ? survey.name : null);
  }

  // Leaving the tab pauses a running game rather than letting fuel burn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      announce('Paused.');
    }
  });

  announce('Astral Prospector. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
