/** Driver colors and team info for F1 2021–2026 */

export const DRIVER_COLORS = {
  // Red Bull
  VER: '#3671C6', PER: '#3671C6', LAW: '#3671C6',
  // Ferrari
  LEC: '#E8002D', SAI: '#E8002D', HAM: '#E8002D', BEA: '#E8002D',
  // Mercedes
  RUS: '#27F4D2', ANT: '#27F4D2', BOT: '#27F4D2',
  // McLaren
  NOR: '#FF8000', PIA: '#FF8000', RIC: '#FF8000',
  // Aston Martin
  ALO: '#229971', STR: '#229971',
  // Alpine
  GAS: '#0093CC', OCO: '#0093CC', DOO: '#0093CC',
  // Williams
  ALB: '#64C4FF', SAR: '#64C4FF', COL: '#64C4FF',
  // Haas
  HUL: '#B6BABD', MAG: '#B6BABD', BEA2: '#B6BABD',
  // VCARB / AlphaTauri
  TSU: '#6692FF', HAD: '#6692FF',
  // Alfa Romeo / Stake
  ZHO: '#C92D4B', BOT2: '#C92D4B',
  // Sauber
  HUL2: '#00C244',
};

export const TEAM_COLORS = {
  'Red Bull': '#3671C6',
  'Ferrari': '#E8002D',
  'Mercedes': '#27F4D2',
  'McLaren': '#FF8000',
  'Aston Martin': '#229971',
  'Alpine': '#0093CC',
  'Williams': '#64C4FF',
  'Haas': '#B6BABD',
  'AlphaTauri': '#6692FF',
  'VCARB': '#6692FF',
  'Alfa Romeo': '#C92D4B',
  'Sauber': '#00C244',
};

export const COMPOUND_COLORS = {
  SOFT: { bg: 'rgba(232,0,45,0.15)', text: '#FF8080', border: 'rgba(232,0,45,0.35)', label: 'S' },
  MEDIUM: { bg: 'rgba(255,189,51,0.15)', text: '#FFBD33', border: 'rgba(255,189,51,0.35)', label: 'M' },
  HARD: { bg: 'rgba(255,255,255,0.08)', text: '#CCCCCC', border: 'rgba(255,255,255,0.2)', label: 'H' },
  INTERMEDIATE: { bg: 'rgba(67,214,122,0.15)', text: '#43D67A', border: 'rgba(67,214,122,0.35)', label: 'I' },
  WET: { bg: 'rgba(0,224,255,0.15)', text: '#00E0FF', border: 'rgba(0,224,255,0.35)', label: 'W' },
  UNKNOWN: { bg: 'rgba(255,255,255,0.05)', text: '#888', border: 'rgba(255,255,255,0.1)', label: '?' },
};

export function getDriverColor(driver) {
  return DRIVER_COLORS[driver?.toUpperCase()] || '#888888';
}

export function getCompoundStyle(compound) {
  return COMPOUND_COLORS[compound?.toUpperCase()] || COMPOUND_COLORS.UNKNOWN;
}

/** Format lap time from seconds to mm:ss.sss */
export function formatLapTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = (seconds % 60).toFixed(3).padStart(6, '0');
  return `${m}:${s}`;
}

/** Short driver name map */
export const DRIVER_NAMES = {
  VER: 'Verstappen', PER: 'Pérez', LEC: 'Leclerc', SAI: 'Sainz',
  HAM: 'Hamilton', RUS: 'Russell', NOR: 'Norris', PIA: 'Piastri',
  ALO: 'Alonso', STR: 'Stroll', GAS: 'Gasly', OCO: 'Ocon',
  ALB: 'Albon', SAR: 'Sargeant', HUL: 'Hülkenberg', MAG: 'Magnussen',
  BOT: 'Bottas', ZHO: 'Zhou', TSU: 'Tsunoda', RIC: 'Ricciardo',
  LAW: 'Lawson', ANT: 'Antonelli', HAD: 'Hadjar', BEA: 'Bearman',
  COL: 'Colapinto', DOO: 'Doohan',
};
