// Lantern League: Rooftop Derby — pitch geometry, kits and formations.
// One floodlit rooftop pitch at dusk, seven a side, ninety scaled minutes.

export const VIEW = { width: 1280, height: 720 };

export const PITCH = {
  left: 92,
  right: 1188,
  top: 128,
  bottom: 648,
  goalTop: 318,
  goalBottom: 458,
  goalDepth: 34,
};

export const TEAMS = [
  {
    id: 'lantern',
    name: 'LANTERN',
    short: 'LAN',
    shirt: '#0fb5a8',
    shirtDark: '#07776f',
    trim: '#ffd166',
    shorts: '#123c4a',
    skin: ['#f2c49b', '#c68642', '#8d5524', '#ffdbac'],
  },
  {
    id: 'harbour',
    name: 'HARBOUR',
    short: 'HAR',
    shirt: '#ff6b5e',
    shirtDark: '#c73e33',
    trim: '#fff3e2',
    shorts: '#232946',
    skin: ['#ffdbac', '#e0ac69', '#a0662c', '#f2c49b'],
  },
];

// Home spots as fractions of the pitch, attacking left to right for team 0.
// Roles drive the AI: keeper, defenders, midfielders and two forwards.
export const FORMATION = [
  { role: 'keeper', x: 0.035, y: 0.50, number: 1 },
  { role: 'defender', x: 0.20, y: 0.24, number: 4 },
  { role: 'defender', x: 0.17, y: 0.55, number: 5 },
  { role: 'defender', x: 0.20, y: 0.80, number: 3 },
  { role: 'midfielder', x: 0.38, y: 0.36, number: 8 },
  { role: 'midfielder', x: 0.38, y: 0.66, number: 10 },
  { role: 'forward', x: 0.47, y: 0.50, number: 9 },
];

export const PLAYER_NAMES = [
  ['Moss', 'Pell', 'Rook', 'Sable', 'Ivo', 'Juno', 'Fen'],
  ['Brine', 'Cobalt', 'Maren', 'Tide', 'Oskar', 'Lio', 'Gull'],
];

export const DIFFICULTY = {
  amateur: { label: 'Amateur', aiSpeed: 0.86, aiThink: 0.42, keeperReach: 0.82 },
  pro: { label: 'Pro', aiSpeed: 1.0, aiThink: 0.24, keeperReach: 1.0 },
};

export function pitchX(fraction) {
  return PITCH.left + fraction * (PITCH.right - PITCH.left);
}

export function pitchY(fraction) {
  return PITCH.top + fraction * (PITCH.bottom - PITCH.top);
}

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
