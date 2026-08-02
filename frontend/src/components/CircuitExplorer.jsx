import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CIRCUIT_LIST, waypointsToPath } from '../data/circuits';
import * as Flags from 'country-flag-icons/react/3x2';

const FLAG_MAP = {
  'Australia': Flags.AU,
  'China': Flags.CN,
  'Japan': Flags.JP,
  'Bahrain': Flags.BH,
  'USA': Flags.US,
  'Canada': Flags.CA,
  'Monaco': Flags.MC,
  'Spain': Flags.ES,
  'Austria': Flags.AT,
  'United Kingdom': Flags.GB,
  'Belgium': Flags.BE,
  'Hungary': Flags.HU,
  'Netherlands': Flags.NL,
  'Italy': Flags.IT,
  'Azerbaijan': Flags.AZ,
  'Singapore': Flags.SG,
  'Mexico': Flags.MX,
  'Brazil': Flags.BR,
  'Qatar': Flags.QA,
  'UAE': Flags.AE,
};

// ─── Pre-import all track map images via Vite ─────────────────────────────────
const trackMapImages = import.meta.glob('../assets/track_maps/*.avif', {
  eager: true,
  query: '?url',
  import: 'default',
});

// ─── Pre-import all real background photos via Vite ───────────────────────────
const trackPhotoImages = import.meta.glob('../assets/track_images/*.{avif,jpg,png,jpeg}', {
  eager: true,
  query: '?url',
  import: 'default',
});

function getPhotoUrl(circuit) {
  if (!circuit) return null;
  const searchStr = `${circuit.shortName} ${circuit.country} ${circuit.location} ${circuit.name} ${circuit.id}`.toLowerCase();

  for (const [path, url] of Object.entries(trackPhotoImages)) {
    const filename = path.split('/').pop().toLowerCase().split('.')[0];
    if (filename === 'images') continue;

    if (filename === 'abudabhi' && searchStr.includes('abu dhabi')) return url;
    if (filename === 'great-britain' && searchStr.includes('silverstone')) return url;

    if (searchStr.includes(filename)) return url;
  }
  return null;
}

function getImageUrl(imageName) {
  const key = `../assets/track_maps/${imageName}`;
  return trackMapImages[key] ?? null;
}

// ─── Weather helpers ──────────────────────────────────────────────────────────
function getWeatherLabel(code) {
  if (code === 0) return { label: 'Clear', icon: '☀️', color: '#FFD966' };
  if (code <= 2) return { label: 'Partly Cloudy', icon: '⛅', color: '#A0B4CC' };
  if (code <= 3) return { label: 'Overcast', icon: '☁️', color: '#8899AA' };
  if (code <= 48) return { label: 'Foggy', icon: '🌫️', color: '#99AABB' };
  if (code <= 57) return { label: 'Drizzle', icon: '🌦️', color: '#67D3FF' };
  if (code <= 67) return { label: 'Rain', icon: '🌧️', color: '#4EAAFF' };
  if (code <= 77) return { label: 'Snow', icon: '❄️', color: '#B0E0FF' };
  if (code <= 82) return { label: 'Rain Showers', icon: '🌩️', color: '#3B9FFF' };
  if (code <= 86) return { label: 'Snow Showers', icon: '🌨️', color: '#AAD4FF' };
  return { label: 'Thunderstorm', icon: '⛈️', color: '#FF6B6B' };
}

async function fetchWeather(lat, lon) {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weathercode,windspeed_10m,relative_humidity_2m,precipitation&wind_speed_unit=kmh&timezone=auto`;
    const res = await fetch(url);
    const data = await res.json();
    return data.current || null;
  } catch { return null; }
}

// ─── Weather Panel ────────────────────────────────────────────────────────────
function WeatherPanel({ circuit }) {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!circuit?.lat || !circuit?.lon) return;
    setWeather(null);
    setLoading(true);
    fetchWeather(circuit.lat, circuit.lon).then(w => { setWeather(w); setLoading(false); });
  }, [circuit?.id]);

  if (loading) return (
    <div style={{ padding: '0', marginTop: '1.5rem' }}>
      <div style={{ fontFamily: '"Titillium Web", sans-serif', fontSize: '1rem', color: '#b3b3b3', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.06em' }}>LIVE WEATHER</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#b3b3b3', fontFamily: '"Titillium Web", sans-serif', fontSize: '1rem' }}>
        <div className="spinner" style={{ width: 16, height: 16 }} /> Fetching weather...
      </div>
    </div>
  );

  if (!weather) return null;

  const wInfo = getWeatherLabel(weather.weathercode);
  const temp = weather.temperature_2m;
  const wind = weather.windspeed_10m;
  const humidity = weather.relative_humidity_2m;
  const precip = weather.precipitation;
  const isWet = weather.weathercode >= 51;

  const overtakeModifier = isWet
    ? '⚠️ Wet conditions — grip reduced, unexpected overtakes more likely'
    : temp > 35
      ? '🌡️ High track temp — tyre deg increases, undercut strategy favoured'
      : wind > 40
        ? '💨 Strong winds — braking zones affected, late braking more risky'
        : '✅ Dry conditions — standard overtake probability applies';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      style={{ padding: '0', marginTop: '1.5rem' }}
    >
      <div style={{ fontFamily: '"Titillium Web", sans-serif', fontSize: '1rem', color: '#b3b3b3', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        LIVE WEATHER · {circuit.location.toUpperCase()}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <div style={{ fontSize: '3rem', lineHeight: 1 }}>{wInfo.icon}</div>
        <div>
          <div style={{ fontSize: '2.5rem', fontWeight: 700, color: wInfo.color, lineHeight: 1 }}>{temp?.toFixed(0)}°C</div>
          <div style={{ fontFamily: '"Titillium Web", sans-serif', fontSize: '1rem', color: '#b3b3b3', marginTop: 4 }}>{wInfo.label}</div>
        </div>
      </div>

      <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
        {[
          { label: 'WIND', value: `${wind?.toFixed(0)} km/h`, icon: '💨' },
          { label: 'HUMIDITY', value: `${humidity?.toFixed(0)}%`, icon: '💧' },
          { label: 'PRECIPITATION', value: `${precip?.toFixed(1)} mm`, icon: '🌧️' },
          { label: 'CONDITION', value: wInfo.label, icon: wInfo.icon },
        ].map(({ label, value, icon }) => (
          <div key={label} style={{ padding: 0 }}>
            <div style={{ fontFamily: '"Titillium Web", sans-serif', fontSize: '0.9rem', color: '#b3b3b3', letterSpacing: '0.06em', marginBottom: 4 }}>{label}</div>
            <div style={{ fontFamily: '"Titillium Web", sans-serif', fontSize: '1.4rem', fontWeight: 600, color: '#ffffff' }}>{icon} {value}</div>
          </div>
        ))}
      </div>

      <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.2)', margin: '2rem 0' }} />

      <div style={{
        fontFamily: '"Titillium Web", sans-serif', fontSize: '1.1rem', color: '#b3b3b3', lineHeight: 1.5,
      }}>
        <div style={{ fontWeight: 700, color: isWet ? 'var(--red-300)' : 'var(--green-300)', marginBottom: 6, fontSize: '0.9rem', letterSpacing: '0.1em' }}>
          OVERTAKE PREDICTION IMPACT
        </div>
        {overtakeModifier}
      </div>
    </motion.div>
  );
}

// ─── Circuit SVG fallback ─────────────────────────────────────────────────────
function CircuitSVGMap({ circuit }) {
  const path = waypointsToPath(circuit.waypoints);
  const color = circuit.color;
  return (
    <svg viewBox="0 0 400 300" style={{ width: '100%', height: '100%', display: 'block' }}>
      <defs>
        <pattern id={`grid-${circuit.id}`} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="0.5" />
        </pattern>
        <filter id={`glow-${circuit.id}`}>
          <feGaussianBlur stdDeviation="2" result="coloredBlur" />
          <feMerge><feMergeNode in="coloredBlur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <rect width="400" height="300" fill={`url(#grid-${circuit.id})`} />
      <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" filter={`url(#glow-${circuit.id})`} opacity="0.95" />
      <path d={path} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="0.5" strokeLinejoin="round" strokeLinecap="round" strokeDasharray="4 8" />
    </svg>
  );
}

// ─── Track Image with React-state fallback ────────────────────────────────────
function TrackImage({ circuit }) {
  const [failed, setFailed] = useState(false);
  const src = getImageUrl(circuit.image);

  useEffect(() => { setFailed(false); }, [circuit.id]);

  if (!src || failed) {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <CircuitSVGMap circuit={circuit} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={circuit.track}
      style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
      onError={() => setFailed(true)}
    />
  );
}

// ─── Stat row ─────────────────────────────────────────────────────────────────
function StatBlock({ label, value, sub }) {
  return (
    <div>
      <div style={{ fontFamily: '"Titillium Web", sans-serif', fontSize: '1rem', color: '#b3b3b3', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '2.2rem', color: '#ffffff', lineHeight: 1.1 }}>{value}</div>
      {sub && <div style={{ fontFamily: '"Titillium Web", sans-serif', fontSize: '0.88rem', color: '#888', marginTop: 3 }}>{sub}</div>}
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function CircuitExplorer() {
  const [selected, setSelected] = useState(null);


  return (
    <div className="page-motion" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Header */}
      <div>
        <div className="section-eyebrow">Circuit Explorer</div>
        <h2 className="section-title">F1 Track Profiles</h2>
      </div>

      {/* ── Grid View ── */}
      {!selected && (
        <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem' }}>
          {CIRCUIT_LIST.map((circuit, i) => (
            <motion.div
              key={circuit.id}
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
              onClick={() => setSelected(circuit)}
              style={{
                position: 'relative', overflow: 'hidden',
                background: 'var(--bg-panel)', border: '1px solid var(--border-light)',
                borderRadius: '12px', padding: '1.5rem',
                cursor: 'pointer', transition: 'transform 0.2s, border-color 0.2s',
                display: 'flex', flexDirection: 'column', minHeight: 200,
              }}
              whileHover={{ borderColor: 'rgba(162,155,254,0.4)', y: -4 }}
            >
              {/* Background map/photo image */}
              <div style={{
                position: 'absolute', top: 0, right: 0, bottom: 0, width: '60%', zIndex: 0,
                WebkitMaskImage: 'linear-gradient(to right, transparent, black 50%)',
                maskImage: 'linear-gradient(to right, transparent, black 50%)',
                opacity: 0.3, pointerEvents: 'none'
              }}>
                {(() => {
                  const photoUrl = getPhotoUrl(circuit);
                  return photoUrl ? (
                    <img src={photoUrl} alt={circuit.track} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <div style={{ position: 'absolute', top: 10, right: -40, bottom: 10, width: '100%' }}>
                      <TrackImage circuit={circuit} />
                    </div>
                  );
                })()}
              </div>

              {/* Card Content */}
              <div style={{ position: 'relative', zIndex: 1, flex: 1, display: 'flex', flexDirection: 'column' }}>
                <div style={{ fontFamily: '"Titillium Web", sans-serif', fontSize: '12px', fontWeight: 600, color: '#888', letterSpacing: '0.05em', marginBottom: '1.5rem' }}>
                  ROUND {circuit.calendarOrder}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                  {(() => {
                    const FlagComp = FLAG_MAP[circuit.country];
                    return FlagComp ? <FlagComp style={{ width: 32, borderRadius: 2 }} /> : <span style={{ fontSize: '1.5rem' }}>{circuit.flag}</span>;
                  })()}
                  <span style={{ fontFamily: 'Formula1, system-ui, sans-serif', fontWeight: 900, fontSize: '1.5rem', color: '#fff' }}>
                    {circuit.shortName}
                  </span>
                </div>

                <div style={{ fontFamily: '"Titillium Web", sans-serif', fontSize: '14px', fontWeight: 600, color: '#a0a0b0', textTransform: 'uppercase', flex: 1 }}>
                  FORMULA 1 {circuit.name.toUpperCase()} 2026
                </div>

                <div style={{ marginTop: '1.5rem', display: 'flex', gap: '1rem', fontFamily: '"Titillium Web", sans-serif', fontSize: '12px', color: '#666', fontWeight: 600 }}>
                  <span>🏁 {circuit.totalLaps} LAPS</span>
                  <span>📏 {circuit.length}</span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* ── Detail panel ── */}
      <AnimatePresence mode="wait">
        {selected && (
          <motion.div
            key={selected.id}
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
          >
            <button
              onClick={() => setSelected(null)}
              style={{
                background: 'transparent', border: 'none', color: '#a29bfe',
                fontFamily: 'var(--font-mono)', fontSize: '0.8rem', cursor: 'pointer',
                marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem'
              }}
            >
              <i className="fa-solid fa-arrow-left" /> Back to Explore Circuits
            </button>
            <div style={{
              background: 'var(--bg-0)',
              borderRadius: 12,
              padding: '2rem', overflow: 'hidden',
            }}>
              {/* F1 header */}
              <h2 style={{
                fontFamily: 'Formula1, system-ui, sans-serif',
                fontWeight: 900, fontSize: 'clamp(1.4rem, 2.2vw, 2.2rem)',
                fontStyle: 'normal', letterSpacing: '0.05em',
                margin: '0 0 1.5rem 0', color: '#fff',
              }}>
                {selected.track}
              </h2>

              {/* ── 2-column grid: image | stats ── */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'auto 1fr',
                gap: '3rem',
                alignItems: 'center',
              }}>

                {/* Left – track image, fixed size box */}
                <div style={{
                  width: '767px',
                  height: '431px',
                  overflow: 'hidden',
                  borderRadius: 8,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}>
                  <TrackImage circuit={selected} />
                </div>

                {/* Right – stats */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

                  <StatBlock label="Circuit Length" value={selected.length} />

                  <div style={{ height: 1, background: 'rgba(255,255,255,0.09)' }} />

                  <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <StatBlock label="Total Turns" value={selected.turns} />
                    <StatBlock label="Number of Laps" value={selected.totalLaps} />
                  </div>

                  <div style={{ height: 1, background: 'rgba(255,255,255,0.09)' }} />

                  <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <StatBlock
                      label="Fastest Lap Time"
                      value={selected.lapRecord}
                      sub={`${selected.recordHolder} (${selected.recordYear})`}
                    />
                    <StatBlock
                      label="Race Distance"
                      value={`${(parseFloat(selected.length) * selected.totalLaps).toFixed(2)} km`}
                      bigger={true}
                    />
                  </div>

                  <div style={{ height: 1, background: 'rgba(255,255,255,0.09)' }} />

                  <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <StatBlock label="DRS Zones" value={selected.drsZones} />
                    <StatBlock label="Avg Speed" value={selected.avgSpeed} />
                  </div>

                </div>
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.2)', margin: '2.5rem 0' }} />

              {/* Weather and Predictions */}
              <WeatherPanel circuit={selected} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
