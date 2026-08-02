import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Pause, SkipForward, SkipBack, Gauge, Brain } from 'lucide-react';
import { api } from '../api';
import { CIRCUITS, findCircuitByTrackName, sortRacesByCalendar, waypointsToPath, getSectorPaths, getTrackBounds } from '../data/circuits';
import { getDriverColor, getCompoundStyle, formatLapTime } from '../data/driverData';

// ─── Circuit SVG with live car animation ─────────────────────────────────────

function CircuitMap({ cars, circuit, onCarClick, selectedCar }) {
  const svgRef = useRef(null);
  const pathRef = useRef(null);
  const sfRef = useRef(null);
  const [pathLength, setPathLength] = useState(0);
  const [sfOffsetLength, setSfOffsetLength] = useState(0);
  const [sfPos, setSfPos] = useState(null);
  const [sfLine, setSfLine] = useState(null);
  const [mapRotation, setMapRotation] = useState(0);

  // Re-run offset calculations when window resizes to handle bounding box changes
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // ── Auto-rotate map to align S/F horizontally ────────────────────────────
  useEffect(() => {
    if (circuit && circuit.svgPaths && circuit.svgPaths[1]) {
      const nums = circuit.svgPaths[1].d.match(/[-+]?\d*\.\d+|\d+/g);
      if (nums && nums.length >= 6) {
        // M x y dx1 dy1 dx2 dy2 (usually)
        const dx1 = parseFloat(nums[2]);
        const dy1 = parseFloat(nums[3]);
        const dx2 = parseFloat(nums[4]);
        const dy2 = parseFloat(nums[5]);
        
        const len1 = dx1 * dx1 + dy1 * dy1;
        const len2 = dx2 * dx2 + dy2 * dy2;
        
        const angle = len1 > len2 ? Math.atan2(dy1, dx1) : Math.atan2(dy2, dx2);
        setMapRotation(-(angle * 180) / Math.PI);
      }
    } else {
      setMapRotation(0);
    }
  }, [circuit]);

  useEffect(() => {
    if (pathRef.current) {
      const total = pathRef.current.getTotalLength();
      setPathLength(total);
      
      const isHighRes = !!circuit?.svgPaths;

      if (total > 0 && isHighRes && sfRef.current && svgRef.current) {
        // High-Res SVG Mode: Calculate offset from S/F line path
        const svg = svgRef.current;
        const pt = svg.createSVGPoint();
        const sfRect = sfRef.current.getBoundingClientRect();
        
        // Find center of the S/F box in screen coords
        pt.x = sfRect.left + sfRect.width / 2;
        pt.y = sfRect.top + sfRect.height / 2;
        
        // Map to SVG coordinates
        const svgPt = pt.matrixTransform(svg.getScreenCTM().inverse());
        setSfPos(svgPt);

        // Sample path to find closest point to S/F center
        let closestLen = 0;
        let minDist = Infinity;
        for (let l = 0; l < total; l += 5) {
          const p = pathRef.current.getPointAtLength(l);
          const dist = (p.x - svgPt.x)**2 + (p.y - svgPt.y)**2;
          if (dist < minDist) {
            minDist = dist;
            closestLen = l;
          }
        }
        
        // Refine search
        for (let l = Math.max(0, closestLen - 5); l <= Math.min(total, closestLen + 5); l += 0.5) {
          const p = pathRef.current.getPointAtLength(l);
          const dist = (p.x - svgPt.x)**2 + (p.y - svgPt.y)**2;
          if (dist < minDist) {
            minDist = dist;
            closestLen = l;
          }
        }
        
        setSfOffsetLength(closestLen);
      } else if (total > 0 && !isHighRes) {
        // Fallback low-res mode
        setSfOffsetLength(0);
        const p0 = pathRef.current.getPointAtLength(0);
        const p1 = pathRef.current.getPointAtLength(Math.min(total, 5));
        
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const len = Math.sqrt(dx*dx + dy*dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        
        const sfLen = 400 * 0.05;
        
        setSfLine({
          x1: p0.x + nx * sfLen,
          y1: p0.y + ny * sfLen,
          x2: p0.x - nx * sfLen,
          y2: p0.y - ny * sfLen,
          textX: p0.x + nx * sfLen * 1.6,
          textY: p0.y + ny * sfLen * 1.6,
        });
      }
    }
  }, [circuit, windowWidth]);

  const getCarPos = (fraction) => {
    if (!pathRef.current || pathLength === 0) return { x: 200, y: 150 };
    // Normalize fraction to [0,1]
    const f = ((fraction % 1) + 1) % 1;
    // Apply sfOffsetLength so cars start at the true S/F line
    const actualLen = (f * pathLength + sfOffsetLength) % pathLength;
    return pathRef.current.getPointAtLength(actualLen);
  };

  if (!circuit) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
        SELECT A RACE TO BEGIN
      </div>
    );
  }

  const isHighRes = !!circuit.svgPaths;
  const TRACK_PATH = isHighRes ? circuit.svgPaths[0].d : waypointsToPath(circuit.waypoints);
  
  let viewBoxStr = "0 0 500 500";
  let vbWidth = 500;
  
  if (!isHighRes) {
    const bounds = getTrackBounds(circuit.waypoints);
    const paddingX = (bounds.maxX - bounds.minX) * 0.15 || 20;
    const paddingY = (bounds.maxY - bounds.minY) * 0.15 || 20;
    const vbMinX = bounds.minX - paddingX;
    const vbMinY = bounds.minY - paddingY;
    vbWidth = (bounds.maxX - bounds.minX) + paddingX * 2;
    const vbHeight = (bounds.maxY - bounds.minY) + paddingY * 2;
    viewBoxStr = `${vbMinX.toFixed(1)} ${vbMinY.toFixed(1)} ${vbWidth.toFixed(1)} ${vbHeight.toFixed(1)}`;
  }

  return (
    <svg ref={svgRef} viewBox={viewBoxStr} style={{ width: '100%', height: '100%', display: 'block' }} preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id="trackGlow" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(108,92,231,0.18)"></stop>
          <stop offset="100%" stopColor="rgba(51,133,255,0.1)"></stop>
        </linearGradient>
        <filter id={`glow-${circuit.id}`}>
          <feGaussianBlur stdDeviation="2" result="coloredBlur" />
          <feMerge><feMergeNode in="coloredBlur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      <g style={{ transform: `rotate(${mapRotation}deg)`, transformOrigin: 'center', transition: 'transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)' }}>
        <path 
          d={TRACK_PATH} 
          fill="none" 
          stroke="rgba(255,255,255,0.12)" 
          strokeWidth={vbWidth * 0.02} 
          strokeLinecap="round" 
          strokeLinejoin="round" 
        ></path>

        <path ref={pathRef} d={TRACK_PATH} fill="none" stroke="transparent" strokeWidth="0"></path>

        {isHighRes && circuit.svgPaths[1] && (
          <path
            ref={sfRef}
            d={circuit.svgPaths[1].d}
            transform={circuit.svgPaths[1].transform || undefined}
            fill="none"
            stroke="transparent"
            strokeWidth="0"
          />
        )}

        {pathLength > 0 && [0, 1, 2].map((i) => {
          const dashLength = pathLength / 3;
          return (
            <path
              key={`sector-${i}`}
              d={TRACK_PATH}
              fill="none"
              stroke={i === 0 ? "#ffcf2d" : i === 1 ? "#2d8fff" : "#ff2d3a"}
              strokeWidth={vbWidth * 0.01}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.9"
              filter={`url(#glow-${circuit.id})`}
              strokeDasharray={`${dashLength} ${dashLength * 2}`}
              strokeDashoffset={-(sfOffsetLength + dashLength * i)}
            />
          );
        })}

        {isHighRes && sfPos && (
          <text x={sfPos.x} y={sfPos.y} textAnchor="middle" alignmentBaseline="central" fontSize={vbWidth * 0.04} opacity="0.9">
            🏁
          </text>
        )}

        {!isHighRes && sfLine && (
          <>
            <line x1={sfLine.x1} y1={sfLine.y1} x2={sfLine.x2} y2={sfLine.y2} stroke="#fff" strokeWidth={vbWidth * 0.005}></line>
            <text x={sfLine.textX} y={sfLine.textY} textAnchor="middle" alignmentBaseline="middle" fontFamily="var(--font-mono)" fontSize={vbWidth * 0.025} fill="rgba(255,255,255,0.85)" letterSpacing="0.1em">S/F</text>
          </>
        )}

        {!isHighRes && circuit.waypoints.map((p, i) => (
          <g key={`turn-${i}`}>
            <circle cx={p.x} cy={p.y} r={vbWidth * 0.012} fill="var(--bg-1)" stroke="rgba(255,255,255,0.55)" strokeWidth="1"></circle>
            <text x={p.x} y={p.y} textAnchor="middle" alignmentBaseline="central" fontFamily="var(--font-mono)" fontSize={vbWidth * 0.012} fill="#fff">
              {String(i + 1).padStart(2, '0')}
            </text>
          </g>
        ))}

        {pathLength > 0 && cars.map((car) => {
          const pos = getCarPos(car.liveFraction);
          const color = getDriverColor(car.Driver);
          const isSelected = selectedCar === car.Driver;

          return (
            <g
              key={car.Driver}
              transform={`translate(${pos.x}, ${pos.y})`}
              onClick={() => onCarClick(car.Driver)}
              style={{ cursor: 'pointer' }}
            >
              {isSelected && (
                <circle r={vbWidth * 0.03} fill="none" stroke={color} strokeWidth={vbWidth * 0.003} opacity={0.6}>
                  <animate attributeName="r" values={`${vbWidth * 0.02};${vbWidth * 0.04};${vbWidth * 0.02}`} dur="2s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.7;0;0.7" dur="2s" repeatCount="indefinite" />
                </circle>
              )}

              <circle r={isSelected ? vbWidth * 0.02 : vbWidth * 0.012} fill={color} stroke="#fff" strokeWidth={vbWidth * 0.003} style={{ filter: `drop-shadow(${color} 0px 0px ${vbWidth * 0.015}px)` }} />

              <text y={isSelected ? vbWidth * 0.006 : vbWidth * 0.004} textAnchor="middle" fontFamily="var(--font-mono)" fontSize={isSelected ? vbWidth * 0.015 : vbWidth * 0.01} fill="#fff" fontWeight="600" pointerEvents="none">
                {car.Driver}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

// ─── Car Info Card ─────────────────────────────────────────────────────────────

function CarInfoCard({ car, onPredict }) {
  if (!car) return null;
  const color = getDriverColor(car.Driver);
  const compound = getCompoundStyle(car.Compound);

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      style={{
        background: 'var(--bg-panel)',
        border: `1px solid ${color}40`,
        borderRadius: 'var(--radius-md)',
        padding: '1rem',
        boxShadow: `0 0 20px ${color}15`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <div style={{ width: 10, height: 10, borderRadius: '50%', background: color, boxShadow: `0 0 6px ${color}` }} />
        <span style={{ fontWeight: 700, color }}>{car.Driver}</span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>P{car.Position}</span>
      </div>
      <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {[
          { label: 'LAP TIME', value: formatLapTime(car.LapTime_sec) },
          { label: 'GAP AHEAD', value: car.GapToCarAhead != null ? `${car.GapToCarAhead > 0 ? '+' : ''}${car.GapToCarAhead?.toFixed(2)}s` : '--' },
          { label: 'TYRE', value: `${car.Compound || '?'} — ${car.TyreLife || '?'}L` },
          { label: 'SPEED', value: car.SpeedST ? `${car.SpeedST?.toFixed(0)} km/h` : '--' },
        ].map(({ label, value }) => (
          <div key={label}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: 'var(--text-secondary)', letterSpacing: '0.1em' }}>{label}</div>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{value}</div>
          </div>
        ))}
      </div>
      <button
        className="btn btn-primary"
        style={{ width: '100%', marginTop: 12, justifyContent: 'center', fontSize: '0.75rem' }}
        onClick={() => onPredict(car)}
      >
        <Brain size={13} /> Predict Overtake
      </button>
    </motion.div>
  );
}

// ─── Main Race Replay Component ───────────────────────────────────────────────

export default function RaceReplay() {
  const [races, setRaces] = useState([]);
  const [selectedYear, setSelectedYear] = useState('2024');
  const [selectedRace, setSelectedRace] = useState(null);
  const [lapsData, setLapsData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingRaces, setLoadingRaces] = useState(true);
  const [currentLap, setCurrentLap] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selectedCar, setSelectedCar] = useState(null);
  const [predictResult, setPredictResult] = useState(null);
  const [circuit, setCircuit] = useState(null);
  // Live animation: timeOffset is 0–1 representing position within the current lap
  const [timeOffset, setTimeOffset] = useState(0);
  const intervalRef = useRef(null);
  const animRef = useRef(null);
  const lastTimestamp = useRef(null);

  // Fetch race list and auto-select last race
  useEffect(() => {
    setLoadingRaces(true);
    api.getRaces().then(data => {
      const all = data.races || [];
      setRaces(all);
      // Auto-select the most recent year and last race in that year
      if (all.length > 0) {
        const years = [...new Set(all.map(r => String(r.year)))].sort((a, b) => b - a);
        const latestYear = years[0];
        setSelectedYear(latestYear);
        const yearRaces = sortRacesByCalendar(all.filter(r => String(r.year) === latestYear));
        const lastRace = yearRaces[yearRaces.length - 1];
        if (lastRace) {
          setSelectedRace(lastRace);
          // Load it right away
          loadRace(lastRace);
        }
      }
    }).catch(() => setRaces([])).finally(() => setLoadingRaces(false));
  }, []); // eslint-disable-line

  const availableYears = [...new Set(races.map(r => String(r.year)))].sort((a, b) => b - a);
  // Sort races by calendar order (race date order), not alphabetically
  const racesForYear = sortRacesByCalendar(races.filter(r => String(r.year) === selectedYear));

  // Load race data
  const loadRace = useCallback(async (race) => {
    setLoading(true);
    setIsPlaying(false);
    setCurrentLap(1);
    setTimeOffset(0);
    setSelectedCar(null);
    setPredictResult(null);
    try {
      const data = await api.getRaceLaps(race.year, race.slug);
      setLapsData(data.laps || []);
      const circ = findCircuitByTrackName(race.track);
      setCircuit(circ || Object.values(CIRCUITS)[0]);
    } catch (e) {
      console.error('Failed to load race:', e);
      setLapsData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRaceSelect = (e) => {
    const race = racesForYear.find(r => r.slug === e.target.value);
    if (race) { setSelectedRace(race); loadRace(race); }
  };

  const maxLap = lapsData.length > 0 ? Math.max(...lapsData.map(l => l.LapNumber || 1)) : 1;
  const currentLapData = lapsData.filter(l => l.LapNumber === currentLap);

  // Average lap time for animation speed calibration
  const avgLapTime = (() => {
    const valid = lapsData.filter(l => l.LapTime_sec > 60 && l.LapTime_sec < 200);
    return valid.length > 0 ? valid.reduce((s, l) => s + l.LapTime_sec, 0) / valid.length : 90;
  })();



  // ── Live animation loop ──────────────────────────────────────────────────────
  // timeOffset advances from 0→1 representing one full lap traversal per avgLapTime seconds (wall clock)
  // We run it at ~60fps using requestAnimationFrame to get smooth motion
  useEffect(() => {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    lastTimestamp.current = null;

    if (!isPlaying || lapsData.length === 0) return;

    const WALL_TIME_PER_LAP = Math.max(3, avgLapTime / (speed * 5));  // seconds of wall-clock per lap

    const step = (timestamp) => {
      if (lastTimestamp.current === null) lastTimestamp.current = timestamp;
      const delta = (timestamp - lastTimestamp.current) / 1000; // seconds elapsed
      lastTimestamp.current = timestamp;

      setTimeOffset(prev => {
        const next = prev + delta / WALL_TIME_PER_LAP;
        if (next >= 1) {
          // Advance lap
          setCurrentLap(l => {
            if (l >= maxLap) {
              setIsPlaying(false);
              return l;
            }
            return l + 1;
          });
          return next % 1;
        }
        return next;
      });

      animRef.current = requestAnimationFrame(step);
    };

    animRef.current = requestAnimationFrame(step);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isPlaying, speed, lapsData.length, maxLap, avgLapTime]);

  // ── Build live car positions ───────────────────────────────────────────────
  // Each car is at position: (currentLap - 1 + timeOffset - gapFraction) / maxLap on the track
  // So leader is at timeOffset, and cars behind are offset by their gap expressed as a fraction of a lap
  const carsOnTrack = (() => {
    if (!currentLapData.length) return [];
    const sorted = [...currentLapData].sort((a, b) => (a.Position || 99) - (b.Position || 99));

    // For each car, compute how far behind the leader they are as a fraction of the track
    let leaderFraction = timeOffset;
    let cumulativeGapSec = 0;
    
    return sorted.map((car, i) => {
      if (i === 0) {
        return { ...car, liveFraction: leaderFraction };
      }
      
      let gapSec = Math.abs(car.GapToCarAhead || 0);
      if (currentLap === 1 && timeOffset < 0.1) {
          // Pre-start grid spacing ignores actual gaps to prevent pit lane starters from wrapping backwards around the track
          gapSec = 0.15;
      } else if (gapSec === 0) {
          gapSec = 0.5; // fallback
      }
      
      cumulativeGapSec += gapSec;
      
      const gapFraction = cumulativeGapSec / avgLapTime;
      const frac = ((leaderFraction - gapFraction) + 2) % 1;
      return { ...car, liveFraction: frac };
    });
  })();

  const selectedCarData = carsOnTrack.find(c => c.Driver === selectedCar);

  const handlePredict = (car) => {
    setPredictResult({
      driver: car.Driver,
      gap: car.GapToCarAhead,
      compound: car.Compound,
      tyre_life: car.TyreLife,
      lap: currentLap,
      position: car.Position,
    });
  };

  return (
    <div className="page-motion" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header controls */}
      <div className="glass-panel">
        <div className="panel-header">
          <div>
            <div className="panel-label">Race Replay</div>
            <div className="panel-title">Live Animated Race Visualization</div>
          </div>
          {selectedRace && (
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              {selectedRace.track} · {selectedRace.year} · {maxLap} Laps
            </div>
          )}
        </div>
        <div className="panel-body" style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Year selector */}
          <div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-secondary)', marginBottom: 4, letterSpacing: '0.1em' }}>YEAR</div>
            <select className="f1-select" value={selectedYear} onChange={e => { setSelectedYear(e.target.value); setSelectedRace(null); setLapsData([]); }}>
              {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>

          {/* Race selector — sorted by calendar/date order */}
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-secondary)', marginBottom: 4, letterSpacing: '0.1em' }}>RACE</div>
            <select className="f1-select" style={{ width: '100%' }} onChange={handleRaceSelect} value={selectedRace?.slug || ''} disabled={loadingRaces}>
              <option value="">{loadingRaces ? 'Loading races...' : 'Select a race...'}</option>
              {racesForYear.map(r => <option key={r.slug} value={r.slug}>{r.track}</option>)}
            </select>
          </div>

          {/* Divider */}
          <div style={{ width: 1, height: 40, background: 'var(--border-light)' }} />

          {/* Playback controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => { setCurrentLap(l => Math.max(1, l - 5)); setTimeOffset(0); }} disabled={!lapsData.length}>
              <SkipBack size={14} />
            </button>
            <button
              className="btn btn-primary"
              onClick={() => setIsPlaying(p => !p)}
              disabled={!lapsData.length}
              style={{ minWidth: 80 }}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => { setCurrentLap(l => Math.min(maxLap, l + 5)); setTimeOffset(0); }} disabled={!lapsData.length}>
              <SkipForward size={14} />
            </button>
          </div>

          {/* Speed */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Gauge size={14} style={{ color: 'var(--text-secondary)' }} />
            {[1, 2, 4, 8].map(s => (
              <button
                key={s}
                className={`btn btn-sm ${speed === s ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setSpeed(s)}
              >
                {s}×
              </button>
            ))}
          </div>

          {/* Lap counter */}
          {lapsData.length > 0 && (
            <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-secondary)', letterSpacing: '0.1em' }}>LAP</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.5rem', fontWeight: 700, color: 'var(--purple-300)', lineHeight: 1 }}>
                {currentLap}<span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>/{maxLap}</span>
              </div>
            </div>
          )}
        </div>

        {/* Lap slider */}
        {lapsData.length > 0 && (
          <div style={{ padding: '0 1.5rem 1.25rem' }}>
            <input
              type="range" min={1} max={maxLap} value={currentLap}
              onChange={e => { setIsPlaying(false); setCurrentLap(Number(e.target.value)); setTimeOffset(0); }}
              className="f1-slider"
              style={{ width: '100%' }}
            />
          </div>
        )}
      </div>

      {/* Main replay area */}
      <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: '240px 1fr 280px', gap: '1.5rem', alignItems: 'start', background: 'var(--bg-panel)', borderRadius: 12, padding: '1.5rem', border: '1px solid var(--border-light)' }}>

        {/* Left column: Timing Tower */}
        <div>
          {carsOnTrack.length > 0 && (
            <div style={{ padding: '0' }}>
              <div className="panel-label" style={{ marginBottom: 10 }}>TIMING TOWER</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {carsOnTrack.slice(0, 10).map(car => {
                  const color = getDriverColor(car.Driver);
                  const isSelected = car.Driver === selectedCar;
                  return (
                    <div
                      key={car.Driver}
                      onClick={() => setSelectedCar(car.Driver === selectedCar ? null : car.Driver)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 8,
                        padding: '4px 8px', borderRadius: 6, cursor: 'pointer',
                        background: isSelected ? 'rgba(162,155,254,0.1)' : 'transparent',
                        border: `1px solid ${isSelected ? 'rgba(162,155,254,0.3)' : 'transparent'}`,
                        transition: 'all 0.15s',
                      }}
                    >
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-secondary)', width: 20 }}>
                        P{car.Position}
                      </span>
                      <div style={{ width: 6, height: 6, borderRadius: '50%', background: color, flexShrink: 0 }} />
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', fontWeight: 600, color: isSelected ? color : 'var(--text-primary)', flex: 1 }}>
                        {car.Driver}
                      </span>
                      {car.Compound && (
                        <span style={{
                          fontSize: '0.75rem', fontFamily: 'var(--font-mono)', fontWeight: 700,
                          color: getCompoundStyle(car.Compound).text,
                          background: getCompoundStyle(car.Compound).bg,
                          padding: '1px 4px', borderRadius: 3,
                        }}>
                          {getCompoundStyle(car.Compound).label}
                        </span>
                      )}
                      {car.GapToCarAhead != null && (
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          {car.Position === 1 ? 'LEAD' : `+${Math.abs(car.GapToCarAhead).toFixed(1)}s`}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Center column: Circuit Map */}
        <div style={{ position: 'relative' }}>
          <div style={{ aspectRatio: '16/9', maxHeight: '550px', position: 'relative', overflow: 'hidden' }}>
            {loading ? (
              <div className="loading-overlay">
                <div className="spinner" />
                <span>LOADING RACE DATA...</span>
              </div>
            ) : (
              <CircuitMap
                cars={carsOnTrack}
                circuit={circuit}
                onCarClick={setSelectedCar}
                selectedCar={selectedCar}
              />
            )}

            {/* Lap badge */}
            {lapsData.length > 0 && (
              <div style={{
                position: 'absolute', top: 12, left: 12,
                background: 'var(--bg-glass)', border: '1px solid var(--border-medium)',
                borderRadius: 8, padding: '4px 10px',
                fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-secondary)',
                backdropFilter: 'blur(8px)',
              }}>
                LAP {currentLap}/{maxLap} · {isPlaying ? '▶ LIVE' : '⏸ PAUSED'}
              </div>
            )}

            {/* Live pulse indicator */}
            {isPlaying && (
              <div style={{
                position: 'absolute', top: 12, right: 12,
                display: 'flex', alignItems: 'center', gap: 6,
                background: 'var(--bg-glass)', border: '1px solid rgba(67,214,122,0.3)',
                borderRadius: 8, padding: '4px 10px',
                fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--green-400)',
                backdropFilter: 'blur(8px)',
              }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green-400)', animation: 'pulse 1s infinite' }} />
                LIVE
              </div>
            )}

            {/* Rotate Map Button */}
            <button 
              onClick={() => setMapRotation(r => (r + 90) % 360)}
              style={{
                position: 'absolute', bottom: 12, right: 12,
                background: 'var(--bg-glass)', border: '1px solid var(--border-medium)',
                borderRadius: 8, padding: '6px 12px',
                fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-primary)',
                cursor: 'pointer', backdropFilter: 'blur(8px)', zIndex: 10
              }}
              onMouseOver={e => e.currentTarget.style.background = 'var(--bg-2)'}
              onMouseOut={e => e.currentTarget.style.background = 'var(--bg-glass)'}
            >
              ROTATE ↻
            </button>
          </div>
        </div>

        {/* Right column: Predictor and Circuit Info */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Selected car info */}
          <AnimatePresence mode="wait">
            {selectedCarData && (
              <CarInfoCard key={selectedCar} car={selectedCarData} onPredict={handlePredict} />
            )}
          </AnimatePresence>

          {/* Predict result */}
          <AnimatePresence>
            {predictResult && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                style={{
                  background: 'rgba(108,92,231,0.1)',
                  border: '1px solid rgba(162,155,254,0.3)',
                  borderRadius: 'var(--radius-md)',
                  padding: '1rem',
                }}
              >
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--purple-300)', letterSpacing: '0.1em', marginBottom: 8 }}>
                  PREDICT STATE · LAP {predictResult.lap}
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  <div><strong style={{ color: 'var(--text-primary)' }}>{predictResult.driver}</strong> at P{predictResult.position}</div>
                  <div>Gap: {predictResult.gap?.toFixed(2)}s ahead</div>
                  <div>Tyre: {predictResult.compound} — {predictResult.tyre_life}L</div>
                </div>
                <button
                  className="btn btn-ghost"
                  style={{ width: '100%', marginTop: 10, fontSize: '0.75rem', justifyContent: 'center' }}
                  onClick={() => window.location.href = '/predictor'}
                >
                  Open Full Predictor →
                </button>
              </motion.div>
            )}
          </AnimatePresence>
          {/* Circuit info */}
          {circuit && (
            <div style={{ padding: '0', marginTop: '1rem' }}>
              <div className="panel-label" style={{ marginBottom: 8 }}>CIRCUIT INFO</div>
              <div style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: 8 }}>{circuit.shortName}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {[
                  ['Length', circuit.length],
                  ['DRS Zones', circuit.drsZones],
                  ['Turns', circuit.turns],
                  ['Overtake Rating', `${circuit.overtakeRating}/10`],
                ].map(([label, val]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
                    <span style={{ color: 'var(--text-primary)' }}>{val}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
