// Every tuning number, name and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Salvage that ends the mission in triumph, and the number of worlds to survey. */
export const WIN_SALVAGE = 1000;
export const WORLD_COUNT = 8;

export const SHIP = {
  startX: 640,
  startY: 650,
  radius: 13,
  accel: 130,
  maxSpeed: 150,
  drag: 0.3,
  turnRate: 9,
};

export const FUEL = {
  max: 100,
  start: 100,
  thrustPerSecond: 3.0,
  scanCost: 5,
  surveyCost: 8,
  asteroidHitCost: 5,
  flareDrainPerSecond: 3,
  refuelPerSecond: 30,
  refuelRadius: 95,
  /** Inside this range of a station, an empty tank trickles back instead of stranding the ship. */
  emergencyRange: 320,
  emergencyPerSecond: 7,
  lowWarning: 25,
};

export const SCAN = {
  range: 430,
  duration: 1.15,
  cooldown: 1.5,
};

export const SURVEY = {
  /** Extra reach beyond a world's radius inside which surveying works. */
  reach: 52,
};

export const POD = { count: 8, radius: 24, minSalvage: 45, maxSalvage: 70 };

/** The eight surveyable worlds of the Veridian Reach. Anchor positions are jittered by the seed. */
export const WORLDS = [
  { id: 'thalassa', name: 'Thalassa', kind: 'ocean', color: '#3a7bd5', deep: '#123a6e', radius: 46, x: 170, y: 170, hidden: false, salvageMin: 60, salvageMax: 95, find: 'brine seas under thin ice, old tide marks' },
  { id: 'emberwick', name: 'Emberwick', kind: 'volcanic', color: '#d95b2b', deep: '#6e2410', radius: 40, x: 430, y: 110, hidden: false, salvageMin: 60, salvageMax: 95, find: 'sulphur vents and warm, workable rock' },
  { id: 'caelum', name: 'Caelum', kind: 'ringed', color: '#8a6fd6', deep: '#3d2a72', radius: 58, x: 720, y: 140, hidden: false, salvageMin: 70, salvageMax: 100, find: 'storm bands and clean ring ice' },
  { id: 'iridia', name: 'Iridia', kind: 'crystal', color: '#4fd1c5', deep: '#14524c', radius: 38, x: 895, y: 245, hidden: false, salvageMin: 60, salvageMax: 95, find: 'singing crystal fields, worth a fortune' },
  { id: 'nereus', name: 'Nereus', kind: 'ice', color: '#bcd8e8', deep: '#4a6b7d', radius: 42, x: 800, y: 540, hidden: false, salvageMin: 60, salvageMax: 95, find: 'frozen methane lakes, still and deep' },
  { id: 'solmarr', name: 'Solmarr', kind: 'desert', color: '#d9a441', deep: '#7a5514', radius: 44, x: 500, y: 600, hidden: true, salvageMin: 65, salvageMax: 100, find: 'dune seas over a buried riverbed' },
  { id: 'vostok', name: 'Vostok Relic', kind: 'derelict', color: '#9aa58a', deep: '#3f4636', radius: 34, x: 230, y: 470, hidden: true, salvageMin: 80, salvageMax: 110, find: 'a silent hull, its logs still warm' },
  { id: 'hollow', name: 'Hollow Choir', kind: 'anomaly', color: '#d66fb0', deep: '#5e2350', radius: 30, x: 1150, y: 520, hidden: true, salvageMin: 85, salvageMax: 115, find: 'a signal that answers back' },
];

export const STATIONS = [
  { id: 'halcyon', name: 'Waystation Halcyon', x: 640, y: 360 },
  { id: 'meridian', name: 'Depot Meridian', x: 1080, y: 640 },
];

export const ASTEROID_FIELDS = [
  { x: 330, y: 330, radius: 105, rocks: 14 },
  { x: 950, y: 440, radius: 90, rocks: 11 },
];

export const FLARE_ZONES = [
  { x: 560, y: 230, radius: 85 },
  { x: 180, y: 640, radius: 75 },
];

export const PALETTE = {
  backdrop: '#05070f',
  nebulaA: '#1b2a52',
  nebulaB: '#3a1f4d',
  nebulaC: '#0f3a3a',
  star: '#ffffff',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelBorder: 'rgba(120, 170, 255, 0.35)',
  text: '#e8eefc',
  muted: '#93a3c4',
  accent: '#ffd166',
  fuel: '#57d977',
  fuelLow: '#ff5d5d',
  salvage: '#ffd166',
  danger: '#ff6b5e',
  navLine: 'rgba(255, 209, 102, 0.55)',
  ship: '#f2f5ff',
  shipTrim: '#ffb347',
  flare: 'rgba(255, 122, 40, 0.16)',
  flareEdge: 'rgba(255, 150, 60, 0.5)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best salvage is kept between visits (this browser only). */
export const BEST_KEY = 'astral-prospector.best';
