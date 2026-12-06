// The interface over the star map: the top resource bar, the discovery log on the right, the
// control hints along the bottom, and the title, pause, stranded and mission-complete screens.
// All of it is drawn in canvas code, in the same 1280x720 playfield as the world.
import { FIELD, FONT, FUEL, PALETTE, WIN_SALVAGE, WORLD_COUNT } from './config.js';
import { formatClock } from './scan.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_TITLE } from './render.js';

const LOG_PANEL = { x: 972, y: 56, width: 296, height: 364 };
const TOP_BAR = { height: 46 };

function wrapText(context, value, maxWidth) {
  const words = String(value).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : line + ' ' + word;
    if (context.measureText(trial).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createHud(canvas) {
  const context = canvas.getContext('2d');
  const fonts = new Map();
  function font(size) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    return fonts.get(size);
  }
  function text(value, x, y, size, color, align) {
    context.font = font(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }
  function panel(x, y, w, h) {
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = PALETTE.panelBorder;
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(x, y, w, h, 8);
    context.fill();
    context.stroke();
  }

  function drawTopBar(state, time) {
    panel(8, 6, FIELD.width - 16, TOP_BAR.height);
    text('ASTRAL PROSPECTOR', 22, 27, 15, PALETTE.text, 'left');
    text('Kestrel · Veridian Reach', 22, 43, 11, PALETTE.muted, 'left');
    // Fuel gauge.
    const fuelX = 250;
    text('FUEL', fuelX, 27, 13, PALETTE.muted, 'left');
    const barW = 170;
    context.fillStyle = '#1a2233';
    context.beginPath();
    context.roundRect(fuelX + 44, 14, barW, 16, 4);
    context.fill();
    const fuelFrac = Math.max(0, state.fuel / FUEL.max);
    const low = state.fuel <= FUEL.lowWarning;
    context.fillStyle = low ? (Math.sin(time * 8) > 0 ? PALETTE.fuelLow : '#a33') : PALETTE.fuel;
    context.beginPath();
    context.roundRect(fuelX + 44, 14, Math.max(0, barW * fuelFrac), 16, 4);
    context.fill();
    text(`${Math.ceil(state.fuel)}`, fuelX + 44 + barW + 10, 27, 14, low ? PALETTE.fuelLow : PALETTE.text, 'left');
    // Salvage, samples, clock.
    const sx = 540;
    text('SALVAGE', sx, 20, 11, PALETTE.muted, 'left');
    text(`${state.salvage}`, sx, 38, 17, PALETTE.salvage, 'left');
    text('SAMPLES', sx + 130, 20, 11, PALETTE.muted, 'left');
    text(`${state.samples}/${WORLD_COUNT}`, sx + 130, 38, 17, PALETTE.text, 'left');
    text('TIME', sx + 250, 20, 11, PALETTE.muted, 'left');
    text(formatClock(state.time), sx + 250, 38, 17, PALETTE.text, 'left');
    text('Goal: 8 worlds or 1,000 salvage', 1022, 27, 12, PALETTE.muted, 'left');
  }

  function drawLogPanel(state) {
    panel(LOG_PANEL.x, LOG_PANEL.y, LOG_PANEL.width, LOG_PANEL.height);
    text('DISCOVERY LOG', LOG_PANEL.x + 14, LOG_PANEL.y + 24, 13, PALETTE.accent, 'left');
    context.strokeStyle = PALETTE.panelBorder;
    context.beginPath();
    context.moveTo(LOG_PANEL.x + 14, LOG_PANEL.y + 34);
    context.lineTo(LOG_PANEL.x + LOG_PANEL.width - 14, LOG_PANEL.y + 34);
    context.stroke();
    const entries = state.log.slice(-7);
    let y = LOG_PANEL.y + 56;
    context.font = font(12.5);
    for (const entry of entries) {
      const lines = wrapText(context, entry.text, LOG_PANEL.width - 28);
      // The timestamp line plus one line per wrapped line, plus a gap: stop before
      // drawing an entry that would run past the panel's bottom edge.
      const height = 15 + lines.length * 15 + 6;
      if (y + height > LOG_PANEL.y + LOG_PANEL.height - 8) break;
      text(entry.t, LOG_PANEL.x + 14, y, 11, PALETTE.muted, 'left');
      y += 15;
      for (const line of lines) {
        text(line, LOG_PANEL.x + 14, y, 12.5, PALETTE.text, 'left');
        y += 15;
      }
      y += 6;
    }
    if (entries.length === 0) {
      text('Nothing found yet. Scan, then survey.', LOG_PANEL.x + 14, y, 12.5, PALETTE.muted, 'left');
    }
  }

  function drawHints(state, surveyName) {
    context.font = font(13);
    const hint = surveyName
      ? `Press E to survey ${surveyName}  ·  Space — scan  ·  Click — set course  ·  P — pause`
      : 'WASD / Arrows — thrust  ·  Click — set course  ·  Space — scan  ·  E — survey  ·  P — pause';
    const w = context.measureText(hint).width;
    context.fillStyle = 'rgba(5,7,15,0.65)';
    context.beginPath();
    context.roundRect((FIELD.width - w) / 2 - 14, FIELD.height - 34, w + 28, 26, 6);
    context.fill();
    text(hint, FIELD.width / 2, FIELD.height - 16, 13, surveyName ? '#9fe8b4' : PALETTE.muted, 'center');
  }

  function drawOverlayTitle(best) {
    context.fillStyle = 'rgba(3,5,12,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(290, 120, 700, 470);
    text('ASTRAL PROSPECTOR', 640, 190, 44, PALETTE.text, 'center');
    text('A survey run through the Veridian Reach', 640, 224, 17, PALETTE.accent, 'center');
    context.font = font(15);
    const blurb = [
      'You fly the survey ship Kestrel. Eight worlds wait out there —',
      'three of them uncharted, hidden until a scan pulse finds them.',
      'Thrust costs fuel. Survey a world to fill the hold. Reach a',
      'station before the tank runs dry, and mind the rocks and flares.',
    ];
    let y = 268;
    for (const line of blurb) {
      text(line, 640, y, 15, PALETTE.muted, 'center');
      y += 24;
    }
    text('Survey all 8 worlds — or bring home 1,000 salvage.', 640, y + 14, 15, PALETTE.text, 'center');
    text('WASD / Arrows — thrust      Click — set course', 640, y + 62, 14, PALETTE.text, 'center');
    text('Space — scan pulse      E — survey      P — pause', 640, y + 88, 14, PALETTE.text, 'center');
    text('Press Space or click to launch', 640, y + 138, 17, PALETTE.accent, 'center');
    if (best > 0) text(`Best salvage so far: ${best}`, 640, y + 166, 13, PALETTE.muted, 'center');
  }

  function drawOverlayPaused() {
    context.fillStyle = 'rgba(3,5,12,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(440, 280, 400, 160);
    text('PAUSED', 640, 340, 32, PALETTE.text, 'center');
    text('Press P or Space to keep flying', 640, 380, 15, PALETTE.muted, 'center');
  }

  function drawOverlayOver(state, best) {
    context.fillStyle = 'rgba(20,4,4,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(340, 170, 600, 380);
    text('STRANDED', 640, 240, 40, PALETTE.danger, 'center');
    text(state.overReason || 'Out of fuel, adrift in the dark.', 640, 280, 15, PALETTE.text, 'center');
    text(`Salvage recovered: ${state.salvage}`, 640, 330, 16, PALETTE.salvage, 'center');
    text(`Worlds surveyed: ${state.samples} of ${WORLD_COUNT}`, 640, 358, 16, PALETTE.text, 'center');
    text(`Mission time: ${formatClock(state.time)}`, 640, 386, 16, PALETTE.text, 'center');
    text(`Best salvage: ${Math.max(best, state.salvage)}`, 640, 414, 14, PALETTE.muted, 'center');
    text('Press Space or click to fly again', 640, 470, 16, PALETTE.accent, 'center');
  }

  function drawOverlayComplete(state, best) {
    context.fillStyle = 'rgba(3,12,6,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(340, 150, 600, 420);
    text('MISSION COMPLETE', 640, 220, 38, '#9fe8b4', 'center');
    text('The Veridian Reach is charted. Kestrel comes home.', 640, 256, 15, PALETTE.text, 'center');
    text(`Salvage recovered: ${state.salvage}`, 640, 310, 17, PALETTE.salvage, 'center');
    text(`Worlds surveyed: ${state.samples} of ${WORLD_COUNT}`, 640, 340, 17, PALETTE.text, 'center');
    text(`Mission time: ${formatClock(state.time)}`, 640, 370, 17, PALETTE.text, 'center');
    text(`Fuel remaining: ${Math.ceil(state.fuel)}`, 640, 400, 17, PALETTE.text, 'center');
    const surveyed = state.worlds.filter((w) => w.surveyed).map((w) => w.name);
    text(surveyed.length > 0 ? `Charted: ${surveyed.join(', ')}` : '', 640, 440, 13, PALETTE.muted, 'center');
    text(`Best salvage: ${Math.max(best, state.salvage)}`, 640, 472, 14, PALETTE.muted, 'center');
    text('Press Space or click to fly again', 640, 516, 16, PALETTE.accent, 'center');
  }

  return {
    /** The HUD and hints over a playing game; overlays for the other screens. */
    drawHud(state, screen, best, time, surveyName) {
      drawTopBar(state, time);
      if (screen === SCREEN_TITLE) {
        drawOverlayTitle(best);
        return;
      }
      drawLogPanel(state);
      if (screen === SCREEN_PAUSED) {
        drawOverlayPaused();
        return;
      }
      if (screen === SCREEN_OVER) {
        drawOverlayOver(state, best);
        return;
      }
      if (screen === SCREEN_COMPLETE) {
        drawOverlayComplete(state, best);
        return;
      }
      drawHints(state, surveyName);
    },
  };
}
