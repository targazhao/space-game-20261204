// Drawing only: the Reach and the ship, pixels out. The 1280x720 playfield is scaled to fit
// the window and centred, the margin filled with the backdrop colour. Every planet, station,
// rock and flare is drawn in canvas code — no images, no network.
import { FIELD, FONT, PALETTE, SHIP } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  resize();
  window.addEventListener('resize', resize);

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, fill) {
    context.fillStyle = fill;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function drawBackground(state, time) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of state.nebulae) {
      const grad = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      grad.addColorStop(0, nebula.color + '55');
      grad.addColorStop(1, nebula.color + '00');
      context.fillStyle = grad;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of state.stars) {
      const alpha = 0.45 + 0.55 * Math.abs(Math.sin(time * star.speed + star.twinkle));
      context.globalAlpha = alpha;
      circle(star.x, star.y, star.r, PALETTE.star);
    }
    context.globalAlpha = 1;
  }

  function drawPlanet(world, time) {
    if (world.hidden && !world.revealed) {
      // Uncharted: only a faint sensor ghost and a question mark — a reason to scan here.
      context.save();
      context.globalAlpha = 0.35 + 0.15 * Math.sin(time * 2 + world.x);
      context.strokeStyle = '#7f8fb5';
      context.setLineDash([3, 6]);
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(world.x, world.y, world.radius, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      text('?', world.x, world.y + 6, 20, '#7f8fb5', 'center');
      context.restore();
      return;
    }
    const { x, y, radius: r } = world;
    const grad = context.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    grad.addColorStop(0, world.color);
    grad.addColorStop(1, world.deep);
    // Atmosphere glow.
    const glow = context.createRadialGradient(x, y, r * 0.8, x, y, r * 1.45);
    glow.addColorStop(0, world.color + '44');
    glow.addColorStop(1, world.color + '00');
    context.fillStyle = glow;
    context.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
    circle(x, y, r, grad);
    // Surface character, by kind.
    context.save();
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.clip();
    context.strokeStyle = 'rgba(255,255,255,0.18)';
    context.fillStyle = 'rgba(0,0,0,0.22)';
    if (world.kind === 'ocean' || world.kind === 'ringed' || world.kind === 'ice') {
      for (let i = 0; i < 3; i += 1) {
        context.lineWidth = 3 + i * 2;
        context.beginPath();
        context.arc(x, y + (i - 1) * r * 0.45, r * (0.9 - i * 0.18), Math.PI * 0.15, Math.PI * 0.85);
        context.stroke();
      }
    } else if (world.kind === 'volcanic') {
      for (let i = 0; i < 5; i += 1) {
        const a = world.spin + (i * Math.PI * 2) / 5;
        circle(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.5, 4 + (i % 2) * 3, '#ffd166');
      }
    } else if (world.kind === 'crystal') {
      context.strokeStyle = 'rgba(255,255,255,0.4)';
      context.lineWidth = 1.5;
      for (let i = 0; i < 4; i += 1) {
        const a = world.spin + (i * Math.PI) / 2;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        context.stroke();
      }
    } else if (world.kind === 'desert') {
      for (let i = 0; i < 4; i += 1) {
        context.lineWidth = 2;
        context.beginPath();
        context.arc(x - r, y + (i - 1.5) * r * 0.4, r * 0.9, -Math.PI * 0.25, Math.PI * 0.25);
        context.stroke();
      }
    } else if (world.kind === 'derelict') {
      context.fillStyle = 'rgba(0,0,0,0.35)';
      context.fillRect(x - r, y - 4, r * 2, 8);
      context.fillRect(x - 4, y - r, 8, r * 2);
      circle(x + r * 0.4, y - r * 0.35, 2.5, Math.sin(time * 4) > 0 ? '#ff5d5d' : '#7a2020');
    } else if (world.kind === 'anomaly') {
      context.strokeStyle = 'rgba(255,255,255,0.55)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, r * 0.55, world.spin, world.spin + Math.PI * 1.4);
      context.stroke();
      context.beginPath();
      context.arc(x, y, r * 0.25, -world.spin, -world.spin + Math.PI);
      context.stroke();
    }
    // Night side shading.
    const shade = context.createLinearGradient(x - r, y - r, x + r, y + r);
    shade.addColorStop(0, 'rgba(255,255,255,0.10)');
    shade.addColorStop(0.6, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.45)');
    context.fillStyle = shade;
    context.fillRect(x - r, y - r, r * 2, r * 2);
    context.restore();
    if (world.kind === 'ringed') {
      context.save();
      context.translate(x, y);
      context.rotate(-0.35);
      context.strokeStyle = 'rgba(220,200,255,0.55)';
      context.lineWidth = 5;
      context.beginPath();
      context.ellipse(0, 0, r * 1.7, r * 0.42, 0, Math.PI * 0.12, Math.PI * 0.88);
      context.stroke();
      context.beginPath();
      context.ellipse(0, 0, r * 1.7, r * 0.42, 0, Math.PI * 1.12, Math.PI * 1.88);
      context.stroke();
      context.restore();
    }
    if (world.surveyed) {
      text('✓ ' + world.name, x, y + r + 20, 13, '#9fe8b4', 'center');
    } else {
      text(world.name, x, y + r + 20, 13, PALETTE.text, 'center');
    }
  }

  function drawStation(station, near) {
    const { x, y } = station;
    if (near) {
      context.strokeStyle = 'rgba(87,217,119,0.35)';
      context.setLineDash([6, 6]);
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(x, y, 95, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }
    context.save();
    context.translate(x, y);
    context.rotate(station.spin);
    context.strokeStyle = '#c8d4ea';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, 26, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = '#7f8fb5';
    context.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      context.beginPath();
      context.moveTo(Math.cos(a) * 26, Math.sin(a) * 26);
      context.lineTo(Math.cos(a) * 38, Math.sin(a) * 38);
      context.stroke();
    }
    context.rotate(-station.spin);
    context.restore();
    circle(x, y, 9, '#ffd166');
    circle(x, y, 4, '#7a5514');
    text(station.name, x, y + 56, 12, '#9fe8b4', 'center');
    text('FUEL', x, y + 72, 11, PALETTE.muted, 'center');
  }

  function drawRock(rock) {
    context.save();
    context.translate(rock.x, rock.y);
    context.rotate(rock.angle);
    context.fillStyle = '#6b7280';
    context.beginPath();
    context.moveTo(-rock.r, -rock.r * 0.4);
    context.lineTo(-rock.r * 0.3, -rock.r);
    context.lineTo(rock.r, -rock.r * 0.5);
    context.lineTo(rock.r * 0.7, rock.r * 0.7);
    context.lineTo(-rock.r * 0.6, rock.r * 0.8);
    context.closePath();
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.15)';
    context.beginPath();
    context.moveTo(-rock.r, -rock.r * 0.4);
    context.lineTo(-rock.r * 0.3, -rock.r);
    context.lineTo(rock.r * 0.2, -rock.r * 0.6);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawShip(ship, time) {
    const { x, y } = ship;
    if (ship.thrusting) {
      const flicker = 14 + Math.sin(time * 42) * 5 + Math.random() * 4;
      const bx = x - Math.cos(ship.angle) * 12;
      const by = y - Math.sin(ship.angle) * 12;
      const grad = context.createRadialGradient(bx, by, 0, bx - Math.cos(ship.angle) * flicker, by - Math.sin(ship.angle) * flicker, flicker);
      grad.addColorStop(0, 'rgba(255,220,120,0.95)');
      grad.addColorStop(0.5, 'rgba(255,140,60,0.7)');
      grad.addColorStop(1, 'rgba(255,100,40,0)');
      context.fillStyle = grad;
      context.beginPath();
      context.arc(bx - Math.cos(ship.angle) * flicker * 0.5, by - Math.sin(ship.angle) * flicker * 0.5, flicker, 0, Math.PI * 2);
      context.fill();
    }
    context.save();
    context.translate(x, y);
    context.rotate(ship.angle + Math.PI / 2);
    context.shadowColor = 'rgba(120,170,255,0.8)';
    context.shadowBlur = 12;
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(0, -16);
    context.lineTo(11, 10);
    context.lineTo(5, 7);
    context.lineTo(0, 11);
    context.lineTo(-5, 7);
    context.lineTo(-11, 10);
    context.closePath();
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = PALETTE.shipTrim;
    context.beginPath();
    context.moveTo(0, -12);
    context.lineTo(4, -2);
    context.lineTo(-4, -2);
    context.closePath();
    context.fill();
    context.fillStyle = '#123a6e';
    circle(0, -4, 3, '#123a6e');
    context.restore();
    text('KESTREL', x, y + 30, 11, PALETTE.muted, 'center');
  }

  function drawWorld(state, time) {
    context.save();
    context.scale(view.scale, view.scale);
    context.translate(view.x / view.scale, view.y / view.scale);
    drawBackground(state, time);
    // Flare zones, pulsing.
    for (const flare of state.flares) {
      const pulse = 0.12 + 0.07 * Math.sin(time * 2.4 + flare.phase);
      const grad = context.createRadialGradient(flare.x, flare.y, 0, flare.x, flare.y, flare.radius);
      grad.addColorStop(0, `rgba(255,122,40,${pulse})`);
      grad.addColorStop(1, 'rgba(255,122,40,0)');
      context.fillStyle = grad;
      context.fillRect(flare.x - flare.radius, flare.y - flare.radius, flare.radius * 2, flare.radius * 2);
      context.strokeStyle = PALETTE.flareEdge;
      context.setLineDash([8, 8]);
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(flare.x, flare.y, flare.radius, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      text('⚠ SOLAR FLARE', flare.x, flare.y - flare.radius - 8, 11, '#ff9a5e', 'center');
    }
    // Asteroid fields.
    for (const field of state.fields) {
      context.strokeStyle = 'rgba(140,150,170,0.25)';
      context.setLineDash([2, 7]);
      context.lineWidth = 1;
      context.beginPath();
      context.arc(field.x, field.y, field.radius, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      for (const rock of field.rocks) drawRock(rock);
    }
    // Salvage pods.
    for (const pod of state.pods) {
      if (pod.taken) continue;
      const bob = Math.sin(time * 2 + pod.bob) * 3;
      context.save();
      context.translate(pod.x, pod.y + bob);
      context.rotate(Math.PI / 4);
      context.fillStyle = '#ffd166';
      context.shadowColor = 'rgba(255,209,102,0.9)';
      context.shadowBlur = 10;
      context.fillRect(-6, -6, 12, 12);
      context.shadowBlur = 0;
      context.restore();
      text('+' + pod.salvage, pod.x, pod.y + bob + 22, 10, PALETTE.salvage, 'center');
    }
    for (const world of state.worlds) drawPlanet(world, time);
    for (const station of state.stations) {
      const near = Math.hypot(state.ship.x - station.x, state.ship.y - station.y) <= 130;
      drawStation(station, near);
    }
    // Nav target: dashed course line and a pulsing marker.
    if (state.nav) {
      context.strokeStyle = PALETTE.navLine;
      context.setLineDash([7, 7]);
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(state.ship.x, state.ship.y);
      context.lineTo(state.nav.x, state.nav.y);
      context.stroke();
      context.setLineDash([]);
      const pulse = 10 + Math.sin(time * 5) * 3;
      context.strokeStyle = '#ffd166';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(state.nav.x, state.nav.y, pulse, 0, Math.PI * 2);
      context.stroke();
      text('NAV', state.nav.x, state.nav.y - pulse - 6, 11, '#ffd166', 'center');
    }
    // Scan pulse: an expanding ring that fades as it reaches its range.
    if (state.scan.active) {
      const alpha = Math.max(0, 1 - state.scan.r / 430);
      context.strokeStyle = `rgba(120,220,255,${0.85 * alpha})`;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(state.scan.x, state.scan.y, state.scan.r, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = `rgba(120,220,255,${0.35 * alpha})`;
      context.lineWidth = 10;
      context.beginPath();
      context.arc(state.scan.x, state.scan.y, Math.max(0, state.scan.r - 18), 0, Math.PI * 2);
      context.stroke();
    }
    drawShip(state.ship, time);
    context.restore();
  }

  return {
    /** Convert a window (client) point to playfield coordinates. */
    toField(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - view.x) / view.scale,
        y: (clientY - rect.top - view.y) / view.scale,
      };
    },
    drawWorld,
    text,
    fonts,
  };
}
