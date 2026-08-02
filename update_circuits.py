import json
import re

existing_file = "y:\\F1 overtake prediction\\frontend\\src\\data\\circuits.js"
with open(existing_file, "r", encoding="utf-8") as f:
    content = f.read()

# I will just write out the complete circuits.js as a string and replace it.
new_circuits_js = """
/**
 * Circuit data for PitLogic
 * Waypoints define the track shape for race replay animation.
 * Coordinate space: 400 × 300 SVG viewport.
 * calendarOrder: approximate F1 calendar position (1 = first race of season)
 * lat/lon: for live weather fetching via Open-Meteo
 */

/** Build a SMOOTH SVG path using quadratic bezier curves (no jagged lines) */
export function waypointsToPath(pts) {
  if (!pts || pts.length < 2) return '';
  const n = pts.length - 1; // last point == first (closed loop), skip it

  const parts = [`M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`];

  for (let i = 0; i < n; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const afterNext = pts[(i + 2) % n];
    const mx = ((next.x + afterNext.x) / 2).toFixed(1);
    const my = ((next.y + afterNext.y) / 2).toFixed(1);
    parts.push(`Q ${next.x.toFixed(1)} ${next.y.toFixed(1)} ${mx} ${my}`);
  }

  parts.push('Z');
  return parts.join(' ');
}

/**
 * Get an {x, y} point at a given fraction (0–1) along the waypoint path.
 */
export function getPositionOnPath(waypoints, fraction) {
  if (!waypoints || waypoints.length < 2) return { x: 200, y: 150 };

  let totalLength = 0;
  const segs = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const dx = waypoints[i + 1].x - waypoints[i].x;
    const dy = waypoints[i + 1].y - waypoints[i].y;
    const len = Math.sqrt(dx * dx + dy * dy);
    segs.push({ start: waypoints[i], end: waypoints[i + 1], len });
    totalLength += len;
  }

  const target = ((fraction % 1) + 1) % 1 * totalLength;
  let acc = 0;
  for (const seg of segs) {
    if (acc + seg.len >= target) {
      const t = (target - acc) / seg.len;
      return {
        x: seg.start.x + t * (seg.end.x - seg.start.x),
        y: seg.start.y + t * (seg.end.y - seg.start.y),
      };
    }
    acc += seg.len;
  }
  return waypoints[waypoints.length - 1];
}

// ─── Circuit Definitions ──────────────────────────────────────────────────────

const genericWaypoints = [
  {x: 100, y: 150}, {x: 120, y: 80}, {x: 200, y: 50}, {x: 280, y: 80}, 
  {x: 300, y: 150}, {x: 280, y: 220}, {x: 200, y: 250}, {x: 120, y: 220}, {x: 100, y: 150}
];

export const CIRCUITS = {
  'australian-grand-prix': {
    id: 'australian-grand-prix', name: 'Australian Grand Prix', shortName: 'Australia', track: 'Albert Park Circuit', location: 'Melbourne', country: 'Australia', flag: '🇦🇺',
    length: '5.278 km', totalLaps: 58, drsZones: 4, overtakeRating: 6, avgSpeed: '222 km/h', lapRecord: '1:20.235', recordHolder: 'Charles Leclerc', recordYear: 2022, turns: 16, color: '#00D47A', calendarOrder: 1, lat: -37.8497, lon: 144.9680, image: 'australia.avif',
    waypoints: [{x:200,y:25},{x:310,y:28},{x:345,y:52},{x:358,y:88},{x:348,y:122},{x:318,y:148},{x:295,y:152},{x:280,y:138},{x:260,y:132},{x:242,y:148},{x:238,y:170},{x:252,y:195},{x:275,y:215},{x:298,y:238},{x:285,y:262},{x:250,y:272},{x:200,y:276},{x:155,y:272},{x:122,y:258},{x:112,y:232},{x:128,y:208},{x:152,y:192},{x:168,y:168},{x:162,y:142},{x:142,y:130},{x:115,y:132},{x:88,y:148},{x:60,y:140},{x:45,y:112},{x:52,y:80},{x:78,y:52},{x:128,y:28},{x:200,y:25}]
  },
  'chinese-grand-prix': {
    id: 'chinese-grand-prix', name: 'Chinese Grand Prix', shortName: 'China', track: 'Shanghai International Circuit', location: 'Shanghai', country: 'China', flag: '🇨🇳',
    length: '5.451 km', totalLaps: 56, drsZones: 2, overtakeRating: 7, avgSpeed: '205 km/h', lapRecord: '1:32.238', recordHolder: 'Michael Schumacher', recordYear: 2004, turns: 16, color: '#FF3333', calendarOrder: 2, lat: 31.3389, lon: 121.221, image: 'chinese.avif', waypoints: genericWaypoints
  },
  'japanese-grand-prix': {
    id: 'japanese-grand-prix', name: 'Japanese Grand Prix', shortName: 'Suzuka', track: 'Suzuka International Racing Course', location: 'Suzuka', country: 'Japan', flag: '🇯🇵',
    length: '5.807 km', totalLaps: 53, drsZones: 2, overtakeRating: 6, avgSpeed: '225 km/h', lapRecord: '1:30.983', recordHolder: 'Valtteri Bottas', recordYear: 2019, turns: 18, color: '#FF3B3B', calendarOrder: 3, lat: 34.8431, lon: 136.5414, image: 'japanese.avif',
    waypoints: [{x:200,y:28},{x:285,y:30},{x:330,y:56},{x:345,y:88},{x:330,y:120},{x:295,y:140},{x:255,y:142},{x:228,y:158},{x:218,y:182},{x:235,y:210},{x:265,y:235},{x:292,y:258},{x:292,y:272},{x:200,y:278},{x:108,y:272},{x:108,y:258},{x:135,y:235},{x:162,y:210},{x:178,y:182},{x:170,y:158},{x:145,y:142},{x:110,y:140},{x:72,y:120},{x:55,y:88},{x:72,y:56},{x:118,y:30},{x:200,y:28}]
  },
  'bahrain-grand-prix': {
    id: 'bahrain-grand-prix', name: 'Bahrain Grand Prix', shortName: 'Bahrain', track: 'Bahrain International Circuit', location: 'Sakhir', country: 'Bahrain', flag: '🇧🇭',
    length: '5.412 km', totalLaps: 57, drsZones: 3, overtakeRating: 8, avgSpeed: '206 km/h', lapRecord: '1:31.447', recordHolder: 'Pedro de la Rosa', recordYear: 2005, turns: 15, color: '#E8002D', calendarOrder: 4, lat: 26.0325, lon: 50.5106, image: 'bahrain.avif',
    waypoints: [{x:200,y:22},{x:295,y:22},{x:338,y:42},{x:360,y:72},{x:362,y:105},{x:345,y:132},{x:318,y:144},{x:300,y:142},{x:285,y:158},{x:282,y:180},{x:298,y:202},{x:322,y:228},{x:326,y:252},{x:305,y:268},{x:200,y:274},{x:96,y:268},{x:75,y:252},{x:78,y:226},{x:100,y:202},{x:108,y:178},{x:98,y:152},{x:72,y:130},{x:48,y:100},{x:52,y:68},{x:82,y:42},{x:142,y:22},{x:200,y:22}]
  },
  'miami-grand-prix': {
    id: 'miami-grand-prix', name: 'Miami Grand Prix', shortName: 'Miami', track: 'Miami International Autodrome', location: 'Miami', country: 'USA', flag: '🇺🇸',
    length: '5.412 km', totalLaps: 57, drsZones: 3, overtakeRating: 7, avgSpeed: '215 km/h', lapRecord: '1:29.708', recordHolder: 'Max Verstappen', recordYear: 2023, turns: 19, color: '#00D2FF', calendarOrder: 5, lat: 25.9581, lon: -80.2389, image: 'miami.avif', waypoints: genericWaypoints
  },
  'canadian-grand-prix': {
    id: 'canadian-grand-prix', name: 'Canadian Grand Prix', shortName: 'Canada', track: 'Circuit Gilles-Villeneuve', location: 'Montreal', country: 'Canada', flag: '🇨🇦',
    length: '4.361 km', totalLaps: 70, drsZones: 3, overtakeRating: 7, avgSpeed: '210 km/h', lapRecord: '1:13.078', recordHolder: 'Valtteri Bottas', recordYear: 2019, turns: 14, color: '#FF0000', calendarOrder: 6, lat: 45.5000, lon: -73.5228, image: 'canada.avif', waypoints: genericWaypoints
  },
  'monaco-grand-prix': {
    id: 'monaco-grand-prix', name: 'Monaco Grand Prix', shortName: 'Monaco', track: 'Circuit de Monaco', location: 'Monte Carlo', country: 'Monaco', flag: '🇲🇨',
    length: '3.337 km', totalLaps: 78, drsZones: 1, overtakeRating: 2, avgSpeed: '161 km/h', lapRecord: '1:12.909', recordHolder: 'Lando Norris', recordYear: 2024, turns: 19, color: '#FF8000', calendarOrder: 7, lat: 43.7347, lon: 7.4206, image: 'monaco.avif',
    waypoints: [{x:200,y:32},{x:268,y:34},{x:298,y:54},{x:308,y:80},{x:290,y:102},{x:260,y:108},{x:235,y:122},{x:228,y:145},{x:245,y:162},{x:282,y:168},{x:324,y:162},{x:358,y:172},{x:368,y:196},{x:342,y:220},{x:298,y:240},{x:255,y:255},{x:222,y:268},{x:200,y:272},{x:148,y:272},{x:108,y:258},{x:78,y:238},{x:60,y:210},{x:68,y:182},{x:88,y:162},{x:118,y:155},{x:138,y:140},{x:132,y:118},{x:110,y:98},{x:102,y:72},{x:122,y:50},{x:162,y:32},{x:200,y:32}]
  },
  'spanish-grand-prix-barcelona': {
    id: 'spanish-grand-prix-barcelona', name: 'Spanish Grand Prix', shortName: 'Barcelona', track: 'Circuit de Barcelona-Catalunya', location: 'Barcelona', country: 'Spain', flag: '🇪🇸',
    length: '4.657 km', totalLaps: 66, drsZones: 2, overtakeRating: 5, avgSpeed: '207 km/h', lapRecord: '1:16.330', recordHolder: 'Max Verstappen', recordYear: 2023, turns: 14, color: '#FFBD33', calendarOrder: 8, lat: 41.5700, lon: 2.2611, image: 'barcelona.avif',
    waypoints: [{x:200,y:26},{x:290,y:28},{x:332,y:52},{x:348,y:84},{x:338,y:118},{x:308,y:140},{x:285,y:148},{x:270,y:165},{x:278,y:188},{x:298,y:212},{x:305,y:240},{x:282,y:262},{x:200,y:272},{x:118,y:262},{x:95,y:240},{x:102,y:212},{x:122,y:188},{x:130,y:165},{x:115,y:148},{x:92,y:140},{x:62,y:118},{x:52,y:84},{x:68,y:52},{x:110,y:28},{x:200,y:26}]
  },
  'austrian-grand-prix': {
    id: 'austrian-grand-prix', name: 'Austrian Grand Prix', shortName: 'Austria', track: 'Red Bull Ring', location: 'Spielberg', country: 'Austria', flag: '🇦🇹',
    length: '4.318 km', totalLaps: 71, drsZones: 3, overtakeRating: 8, avgSpeed: '240 km/h', lapRecord: '1:05.619', recordHolder: 'Carlos Sainz', recordYear: 2020, turns: 10, color: '#00267F', calendarOrder: 9, lat: 47.2197, lon: 14.7647, image: 'austrian.avif', waypoints: genericWaypoints
  },
  'british-grand-prix': {
    id: 'british-grand-prix', name: 'British Grand Prix', shortName: 'Silverstone', track: 'Silverstone Circuit', location: 'Silverstone', country: 'United Kingdom', flag: '🇬🇧',
    length: '5.891 km', totalLaps: 52, drsZones: 2, overtakeRating: 7, avgSpeed: '243 km/h', lapRecord: '1:27.097', recordHolder: 'Max Verstappen', recordYear: 2020, turns: 18, color: '#27F4D2', calendarOrder: 10, lat: 52.0786, lon: -1.0169, image: 'british.avif',
    waypoints: [{x:200,y:25},{x:285,y:28},{x:325,y:52},{x:350,y:85},{x:355,y:118},{x:340,y:148},{x:310,y:168},{x:282,y:178},{x:268,y:198},{x:272,y:225},{x:260,y:252},{x:230,y:268},{x:200,y:272},{x:170,y:272},{x:140,y:262},{x:128,y:238},{x:135,y:210},{x:118,y:188},{x:88,y:172},{x:55,y:152},{x:42,y:120},{x:48,y:85},{x:72,y:55},{x:118,y:32},{x:200,y:25}]
  },
  'belgian-grand-prix': {
    id: 'belgian-grand-prix', name: 'Belgian Grand Prix', shortName: 'Spa', track: 'Circuit de Spa-Francorchamps', location: 'Spa', country: 'Belgium', flag: '🇧🇪',
    length: '7.004 km', totalLaps: 44, drsZones: 2, overtakeRating: 8, avgSpeed: '235 km/h', lapRecord: '1:46.286', recordHolder: 'Valtteri Bottas', recordYear: 2018, turns: 19, color: '#FFD966', calendarOrder: 11, lat: 50.4372, lon: 5.9714, image: 'belgium.avif',
    waypoints: [{x:200,y:26},{x:295,y:28},{x:340,y:55},{x:358,y:90},{x:350,y:128},{x:320,y:160},{x:295,y:178},{x:272,y:185},{x:260,y:200},{x:255,y:225},{x:262,y:252},{x:240,y:268},{x:200,y:275},{x:160,y:268},{x:138,y:252},{x:145,y:225},{x:140,y:200},{x:128,y:182},{x:105,y:168},{x:68,y:155},{x:45,y:122},{x:52,y:88},{x:82,y:55},{x:138,y:30},{x:200,y:26}]
  },
  'hungarian-grand-prix': {
    id: 'hungarian-grand-prix', name: 'Hungarian Grand Prix', shortName: 'Hungary', track: 'Hungaroring', location: 'Budapest', country: 'Hungary', flag: '🇭🇺',
    length: '4.381 km', totalLaps: 70, drsZones: 1, overtakeRating: 4, avgSpeed: '192 km/h', lapRecord: '1:16.627', recordHolder: 'Lewis Hamilton', recordYear: 2020, turns: 14, color: '#6692FF', calendarOrder: 12, lat: 47.5789, lon: 19.2486, image: 'hungarian.avif',
    waypoints: [{x:200,y:28},{x:280,y:30},{x:318,y:55},{x:325,y:86},{x:308,y:112},{x:278,y:130},{x:252,y:138},{x:230,y:155},{x:222,y:178},{x:232,y:202},{x:255,y:222},{x:270,y:248},{x:248,y:268},{x:200,y:274},{x:152,y:268},{x:130,y:248},{x:145,y:222},{x:168,y:202},{x:178,y:178},{x:170,y:155},{x:148,y:138},{x:122,y:130},{x:92,y:112},{x:75,y:86},{x:82,y:55},{x:120,y:30},{x:200,y:28}]
  },
  'dutch-grand-prix': {
    id: 'dutch-grand-prix', name: 'Dutch Grand Prix', shortName: 'Zandvoort', track: 'Circuit Zandvoort', location: 'Zandvoort', country: 'Netherlands', flag: '🇳🇱',
    length: '4.259 km', totalLaps: 72, drsZones: 2, overtakeRating: 3, avgSpeed: '215 km/h', lapRecord: '1:11.097', recordHolder: 'Lewis Hamilton', recordYear: 2021, turns: 14, color: '#FF9900', calendarOrder: 13, lat: 52.3888, lon: 4.5446, image: 'dutch.avif', waypoints: genericWaypoints
  },
  'italian-grand-prix': {
    id: 'italian-grand-prix', name: 'Italian Grand Prix', shortName: 'Monza', track: 'Autodromo Nazionale di Monza', location: 'Monza', country: 'Italy', flag: '🇮🇹',
    length: '5.793 km', totalLaps: 51, drsZones: 2, overtakeRating: 9, avgSpeed: '262 km/h', lapRecord: '1:21.046', recordHolder: 'Rubens Barrichello', recordYear: 2004, turns: 11, color: '#E8002D', calendarOrder: 14, lat: 45.6156, lon: 9.2811, image: 'italian.avif',
    waypoints: [{x:200,y:22},{x:330,y:24},{x:362,y:52},{x:365,y:90},{x:348,y:112},{x:320,y:120},{x:308,y:135},{x:328,y:152},{x:358,y:170},{x:342,y:192},{x:312,y:200},{x:295,y:218},{x:308,y:242},{x:285,y:265},{x:200,y:272},{x:115,y:265},{x:92,y:242},{x:105,y:218},{x:88,y:200},{x:58,y:192},{x:42,y:168},{x:72,y:148},{x:92,y:132},{x:78,y:118},{x:52,y:110},{x:35,y:88},{x:38,y:52},{x:68,y:26},{x:138,y:22},{x:200,y:22}]
  },
  'spanish-grand-prix-madrid': {
    id: 'spanish-grand-prix-madrid', name: 'Spanish Grand Prix (Madrid)', shortName: 'Madrid', track: 'IFEMA Madrid', location: 'Madrid', country: 'Spain', flag: '🇪🇸',
    length: '5.474 km', totalLaps: 55, drsZones: 2, overtakeRating: 6, avgSpeed: '218 km/h', lapRecord: 'TBD', recordHolder: 'TBD', recordYear: 2026, turns: 20, color: '#A30000', calendarOrder: 15, lat: 40.4669, lon: -3.6166, image: 'spanish.avif', waypoints: genericWaypoints
  },
  'azerbaijan-grand-prix': {
    id: 'azerbaijan-grand-prix', name: 'Azerbaijan Grand Prix', shortName: 'Baku', track: 'Baku City Circuit', location: 'Baku', country: 'Azerbaijan', flag: '🇦🇿',
    length: '6.003 km', totalLaps: 51, drsZones: 2, overtakeRating: 8, avgSpeed: '210 km/h', lapRecord: '1:43.009', recordHolder: 'Charles Leclerc', recordYear: 2019, turns: 20, color: '#0052CC', calendarOrder: 16, lat: 40.3725, lon: 49.8533, image: 'azerbaijan.avif', waypoints: genericWaypoints
  },
  'singapore-grand-prix': {
    id: 'singapore-grand-prix', name: 'Singapore Grand Prix', shortName: 'Singapore', track: 'Marina Bay Street Circuit', location: 'Singapore', country: 'Singapore', flag: '🇸🇬',
    length: '4.940 km', totalLaps: 62, drsZones: 4, overtakeRating: 4, avgSpeed: '185 km/h', lapRecord: '1:35.867', recordHolder: 'Lewis Hamilton', recordYear: 2023, turns: 19, color: '#FF0055', calendarOrder: 17, lat: 1.2914, lon: 103.864, image: 'singapore.avif', waypoints: genericWaypoints
  },
  'united-states-grand-prix': {
    id: 'united-states-grand-prix', name: 'United States Grand Prix', shortName: 'Austin', track: 'Circuit of The Americas', location: 'Austin', country: 'USA', flag: '🇺🇸',
    length: '5.513 km', totalLaps: 56, drsZones: 2, overtakeRating: 8, avgSpeed: '205 km/h', lapRecord: '1:36.169', recordHolder: 'Charles Leclerc', recordYear: 2019, turns: 20, color: '#002868', calendarOrder: 18, lat: 30.1328, lon: -97.6411, image: 'unitedstates.avif', waypoints: genericWaypoints
  },
  'mexico-city-grand-prix': {
    id: 'mexico-city-grand-prix', name: 'Mexico City Grand Prix', shortName: 'Mexico', track: 'Autódromo Hermanos Rodríguez', location: 'Mexico City', country: 'Mexico', flag: '🇲🇽',
    length: '4.304 km', totalLaps: 71, drsZones: 3, overtakeRating: 6, avgSpeed: '198 km/h', lapRecord: '1:17.774', recordHolder: 'Valtteri Bottas', recordYear: 2021, turns: 17, color: '#006341', calendarOrder: 19, lat: 19.4042, lon: -99.0907, image: 'mexico.avif', waypoints: genericWaypoints
  },
  'sao-paulo-grand-prix': {
    id: 'sao-paulo-grand-prix', name: 'São Paulo Grand Prix', shortName: 'Brazil', track: 'Autódromo José Carlos Pace', location: 'São Paulo', country: 'Brazil', flag: '🇧🇷',
    length: '4.309 km', totalLaps: 71, drsZones: 2, overtakeRating: 9, avgSpeed: '212 km/h', lapRecord: '1:10.540', recordHolder: 'Valtteri Bottas', recordYear: 2018, turns: 15, color: '#009B3A', calendarOrder: 20, lat: -23.7036, lon: -46.6997, image: 'saopaulo.avif', waypoints: genericWaypoints
  },
  'las-vegas-grand-prix': {
    id: 'las-vegas-grand-prix', name: 'Las Vegas Grand Prix', shortName: 'Las Vegas', track: 'Las Vegas Strip Circuit', location: 'Las Vegas', country: 'USA', flag: '🇺🇸',
    length: '6.201 km', totalLaps: 50, drsZones: 2, overtakeRating: 8, avgSpeed: '235 km/h', lapRecord: '1:35.490', recordHolder: 'Oscar Piastri', recordYear: 2023, turns: 17, color: '#B0B0B0', calendarOrder: 21, lat: 36.1147, lon: -115.1728, image: 'lasvegas.avif', waypoints: genericWaypoints
  },
  'qatar-grand-prix': {
    id: 'qatar-grand-prix', name: 'Qatar Grand Prix', shortName: 'Qatar', track: 'Lusail International Circuit', location: 'Lusail', country: 'Qatar', flag: '🇶🇦',
    length: '5.419 km', totalLaps: 57, drsZones: 1, overtakeRating: 5, avgSpeed: '230 km/h', lapRecord: '1:24.319', recordHolder: 'Max Verstappen', recordYear: 2023, turns: 16, color: '#8A1538', calendarOrder: 22, lat: 25.4851, lon: 51.4542, image: 'qatar.avif', waypoints: genericWaypoints
  },
  'abu-dhabi-grand-prix': {
    id: 'abu-dhabi-grand-prix', name: 'Abu Dhabi Grand Prix', shortName: 'Abu Dhabi', track: 'Yas Marina Circuit', location: 'Abu Dhabi', country: 'UAE', flag: '🇦🇪',
    length: '5.281 km', totalLaps: 58, drsZones: 2, overtakeRating: 7, avgSpeed: '212 km/h', lapRecord: '1:26.103', recordHolder: 'Max Verstappen', recordYear: 2021, turns: 16, color: '#A29BFE', calendarOrder: 23, lat: 24.4672, lon: 54.6031, image: 'abudabi.avif',
    waypoints: [{x:200,y:26},{x:292,y:28},{x:338,y:52},{x:356,y:86},{x:348,y:120},{x:322,y:145},{x:285,y:160},{x:252,y:172},{x:238,y:198},{x:248,y:228},{x:268,y:252},{x:258,y:268},{x:200,y:275},{x:142,y:268},{x:132,y:252},{x:150,y:228},{x:165,y:202},{x:152,y:175},{x:120,y:160},{x:82,y:145},{x:55,y:120},{x:48,y:86},{x:68,y:52},{x:115,y:28},{x:200,y:26}]
  }
};

/**
 * Sort races by calendar order using circuit data.
 * Falls back to alphabetical if circuit not found.
 */
export function sortRacesByCalendar(races) {
  return [...races].sort((a, b) => {
    const circA = findCircuitByTrackName(a.track);
    const circB = findCircuitByTrackName(b.track);
    const orderA = circA?.calendarOrder ?? 99;
    const orderB = circB?.calendarOrder ?? 99;
    if (orderA !== orderB) return orderA - orderB; // ASKING FOR ASCENDING 1 to 23
    // same calendar position — sort alphabetically
    return a.track.localeCompare(b.track);
  });
}

/** Find circuit by matching track name from CSV data */
export function findCircuitByTrackName(trackName) {
  if (!trackName) return null;
  const lower = trackName.toLowerCase();
  for (const [id, circuit] of Object.entries(CIRCUITS)) {
    if (
      lower.includes(circuit.shortName.toLowerCase()) ||
      lower.includes(circuit.location.toLowerCase()) ||
      circuit.name.toLowerCase().includes(lower) ||
      lower.includes(id.replace(/-/g, ' '))
    ) {
      return circuit;
    }
  }
  return null;
}

/** Find circuit by race slug */
export function findCircuitBySlug(slug) {
  if (CIRCUITS[slug]) return CIRCUITS[slug];
  for (const [id, circuit] of Object.entries(CIRCUITS)) {
    if (id.includes(slug) || slug.includes(id.split('-')[0])) return circuit;
  }
  return null;
}

export const CIRCUIT_LIST = Object.values(CIRCUITS).sort((a, b) => a.calendarOrder - b.calendarOrder);
"""

with open(existing_file, "w", encoding="utf-8") as f:
    f.write(new_circuits_js)
print("Updated circuits.js")
