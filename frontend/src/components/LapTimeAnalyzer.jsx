import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { api } from '../api';
import { getDriverColor, formatLapTime } from '../data/driverData';
import { sortRacesByCalendar } from '../data/circuits';

export default function LapTimeAnalyzer() {
  const [races, setRaces] = useState([]);
  const [selectedYear, setSelectedYear] = useState('2024');
  const [selectedRace, setSelectedRace] = useState(null);
  const [lapsData, setLapsData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedDrivers, setSelectedDrivers] = useState([]);
  const [allDrivers, setAllDrivers] = useState([]);

  useEffect(() => {
    api.getRaces().then(d => {
      const raceList = d.races || [];
      setRaces(raceList);
      if (raceList.length > 0) {
        const years = [...new Set(raceList.map(r => String(r.year)))].sort((a,b) => b - a);
        const latestYear = years[0];
        const yearRaces = sortRacesByCalendar(raceList.filter(r => String(r.year) === latestYear));
        const lastRace = yearRaces[yearRaces.length - 1];
        setSelectedYear(latestYear);
        setSelectedRace(lastRace);
        loadRace(lastRace);
      }
    }).catch(() => {});
  }, []); // eslint-disable-line

  const racesForYear = sortRacesByCalendar(races.filter(r => String(r.year) === selectedYear));
  const availableYears = [...new Set(races.map(r => String(r.year)))].sort((a, b) => b - a);

  const loadRace = async (race) => {
    setLoading(true);
    try {
      const data = await api.getRaceLaps(race.year, race.slug);
      const laps = data.laps || [];
      setLapsData(laps);
      const drivers = [...new Set(laps.map(l => l.Driver))].sort();
      setAllDrivers(drivers);
      setSelectedDrivers(drivers.slice(0, 5));
    } catch (e) { setLapsData([]); }
    finally { setLoading(false); }
  };

  // Build chart data: lap number → { lap, VER: time, NOR: time, ... }
  const chartData = (() => {
    if (!lapsData.length) return [];
    const maxLap = Math.max(...lapsData.map(l => l.LapNumber));
    const byLap = {};
    for (let lap = 1; lap <= maxLap; lap++) byLap[lap] = { lap };
    lapsData.forEach(row => {
      if (!selectedDrivers.includes(row.Driver)) return;
      if (row.LapTime_sec > 60 && row.LapTime_sec < 200) {
        byLap[row.LapNumber][row.Driver] = parseFloat(row.LapTime_sec.toFixed(3));
      }
    });
    return Object.values(byLap);
  })();

  const fastestLaps = (() => {
    const map = {};
    lapsData.forEach(row => {
      if (row.LapTime_sec > 60 && row.LapTime_sec < 200) {
        if (!map[row.Driver] || row.LapTime_sec < map[row.Driver].time) {
          map[row.Driver] = { time: row.LapTime_sec, lap: row.LapNumber };
        }
      }
    });
    return map;
  })();

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div style={{ background: 'var(--bg-2)', border: '1px solid var(--border-medium)', borderRadius: 8, padding: '10px 14px', fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
        <div style={{ color: 'var(--text-muted)', marginBottom: 6 }}>LAP {label}</div>
        {payload.sort((a, b) => a.value - b.value).map(p => (
          <div key={p.dataKey} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 3 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: p.color }} />
            <span style={{ color: 'var(--text-secondary)' }}>{p.dataKey}</span>
            <span style={{ color: 'var(--text-primary)', marginLeft: 'auto', paddingLeft: 8 }}>{formatLapTime(p.value)}</span>
          </div>
        ))}
      </div>
    );
  };

  const toggleDriver = (driver) => {
    setSelectedDrivers(prev =>
      prev.includes(driver) ? prev.filter(d => d !== driver) : [...prev, driver]
    );
  };

  return (
    <div className="page-motion" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Controls */}
      <div className="glass-panel">
        <div className="panel-header">
          <div>
            <div className="panel-label">Analysis</div>
            <div className="panel-title">Lap Time Analyzer</div>
          </div>
        </div>
        <div className="panel-body" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-muted)', marginBottom: 4, letterSpacing: '0.1em' }}>YEAR</div>
            <select className="f1-select" value={selectedYear} onChange={e => { setSelectedYear(e.target.value); setSelectedRace(null); setLapsData([]); }}>
              {availableYears.map(y => <option key={y}>{y}</option>)}
            </select>
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-muted)', marginBottom: 4, letterSpacing: '0.1em' }}>RACE</div>
            <select className="f1-select" style={{ width: '100%' }}
              onChange={e => { const r = racesForYear.find(x => x.slug === e.target.value); if (r) { setSelectedRace(r); loadRace(r); } }}
              value={selectedRace?.slug || ''}
            >
              <option value="">Select a race...</option>
              {racesForYear.map(r => <option key={r.slug} value={r.slug}>{r.track}</option>)}
            </select>
          </div>
        </div>

        {/* Driver chips */}
        {allDrivers.length > 0 && (
          <div style={{ padding: '0 1.5rem 1.25rem', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {allDrivers.map(driver => {
              const color = getDriverColor(driver);
              const active = selectedDrivers.includes(driver);
              return (
                <button key={driver} onClick={() => toggleDriver(driver)} style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '4px 10px', borderRadius: 20, cursor: 'pointer',
                  background: active ? `${color}20` : 'transparent',
                  border: `1px solid ${active ? color : 'var(--border-medium)'}`,
                  color: active ? color : 'var(--text-muted)',
                  fontFamily: 'var(--font-mono)', fontSize: '0.75rem', fontWeight: 600,
                  transition: 'all 0.15s',
                }}>
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: active ? color : 'var(--text-muted)' }} />
                  {driver}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {loading && <div className="loading-overlay"><div className="spinner" /><span>LOADING DATA...</span></div>}

      {chartData.length > 0 && !loading && (
        <>
          {/* Line Chart */}
          <div className="glass-panel" style={{ padding: '1.5rem' }}>
            <div className="panel-label" style={{ marginBottom: '1rem' }}>LAP TIME PROGRESSION</div>
            <ResponsiveContainer width="100%" height={350}>
              <LineChart data={chartData} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="lap" stroke="var(--text-muted)" tick={{ fontFamily: '"Titillium Web", sans-serif', fontSize: 12 }} label={{ value: 'Lap', position: 'insideBottom', offset: -2, fill: 'var(--text-muted)', fontSize: 12 }} />
                <YAxis stroke="var(--text-muted)" tick={{ fontFamily: '"Titillium Web", sans-serif', fontSize: 12 }}
                  tickFormatter={v => formatLapTime(v)}
                  domain={['dataMin - 1', 'dataMax + 1']}
                />
                <Tooltip content={<CustomTooltip />} />
                {selectedDrivers.map(driver => (
                  <Line key={driver} type="monotone" dataKey={driver}
                    stroke={getDriverColor(driver)} strokeWidth={2}
                    dot={false} connectNulls
                    activeDot={{ r: 4, fill: getDriverColor(driver) }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Fastest laps table */}
          <div className="glass-panel">
            <div className="panel-header">
              <div className="panel-title">Fastest Laps</div>
            </div>
            <div className="panel-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {selectedDrivers
                  .filter(d => fastestLaps[d])
                  .sort((a, b) => fastestLaps[a].time - fastestLaps[b].time)
                  .map((driver, i) => {
                    const color = getDriverColor(driver);
                    const { time, lap } = fastestLaps[driver];
                    const best = fastestLaps[selectedDrivers.filter(d => fastestLaps[d]).sort((a, b) => fastestLaps[a].time - fastestLaps[b].time)[0]]?.time;
                    const delta = time - best;
                    return (
                      <div key={driver} style={{ display: 'grid', gridTemplateColumns: '24px 40px 1fr 120px 80px', gap: 12, alignItems: 'center', padding: '6px 0', borderBottom: '1px solid var(--border-light)' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: i === 0 ? '#FFBD33' : 'var(--text-muted)' }}>P{i + 1}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', fontWeight: 600, color }}>{driver}</span>
                        </div>
                        <div style={{ height: 3, background: 'var(--border-light)', borderRadius: 2, position: 'relative' }}>
                          <div style={{ position: 'absolute', left: 0, top: 0, height: '100%', background: color, borderRadius: 2, width: `${(best / time) * 100}%` }} />
                        </div>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', fontWeight: 700, color: i === 0 ? color : 'var(--text-primary)' }}>{formatLapTime(time)}</span>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: i === 0 ? 'var(--green-400)' : 'var(--text-muted)' }}>
                          {i === 0 ? 'FASTEST' : `+${delta.toFixed(3)}s`}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </>
      )}

      {!loading && !lapsData.length && (
        <div className="loading-overlay"><span>SELECT A RACE TO VIEW LAP TIME DATA</span></div>
      )}
    </div>
  );
}
