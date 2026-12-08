// Lantern Cup: every tuning number, colour and label in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };
export const PITCH = { left: 64, top: 64, right: 1216, bottom: 656 };
export const GOAL = { mouthTop: 300, mouthBottom: 420, depth: 26 };
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;
export const TEAM_SIZE = 5;

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 335,
  tiredSpeed: 175,
  accel: 2100,
  staminaMax: 100,
  staminaDrain: 32,
  staminaRegen: 13,
  staminaTiredBelow: 22,
  tackleCooldown: 0.7,
};

export const BALL = {
  radius: 9,
  friction: 0.55,
  dribbleOffset: 20,
  passSpeed: 520,
  passLead: 0.45,
  shootSpeed: 780,
  shootRange: 430,
  liftOnShot: 26,
  liftGravity: 46,
  minControlSpeed: 320,
};

export const AI = {
  pressDistance: 150,
  shootDistance: 260,
  passWhenPressedWithin: 70,
  keeperRushDistance: 170,
  supportShift: 0.32,
};

// Formation slots as fractions of the pitch, from each team's own goal.
// [goalkeeper, defender, midfielder, forward, forward]
export const FORMATION = [
  { x: 0.05, y: 0.5 },
  { x: 0.26, y: 0.28 },
  { x: 0.26, y: 0.72 },
  { x: 0.52, y: 0.38 },
  { x: 0.5, y: 0.62 },
];

export const TEAMS = {
  home: { key: 'home', name: 'Lanterns', short: 'LAN', kit: '#f5a623', trim: '#7a4d00', attack: 1 },
  away: { key: 'away', name: 'Tide', short: 'TID', kit: '#2ec4b6', trim: '#074f47', attack: -1 },
};

export const PALETTE = {
  pitchA: '#2f9e4f',
  pitchB: '#2a8f47',
  line: 'rgba(255,255,255,0.85)',
  night: '#0d1b2e',
  board: '#101c2e',
  boardEdge: '#24405e',
  text: '#f4f7fa',
  muted: '#9fb2c8',
  gold: '#ffd166',
  crowdA: '#e8b4b8',
  crowdB: '#a8d8ea',
  crowdC: '#ffe066',
  crowdD: '#c3aed6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'lantern-cup-best';
