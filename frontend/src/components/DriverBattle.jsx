import { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer } from 'recharts';
import { api } from '../api';
import { getDriverColor, DRIVER_NAMES } from '../data/driverData';
import { sortRacesByCalendar } from '../data/circuits';

export default function DriverBattle() {
  const [races, setRaces] = useState([]);
  const [selectedYear, setSelectedYear] = useState('2024');
  const [selectedRace, setSelectedRace] = useState(null);
  const [allDrivers, setAllDrivers] = useState([]);
  const [driverA, setDriverA] = useState('');
  const [driverB, setDriverB] = useState('');
  const [battleData, setBattleData] = useState(null);
  const [loading, setLoading] = useState(false);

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
        
        const drvs = lastRace.drivers || [];
        setAllDrivers(drvs);
        const drvA = drvs[0] || '';
        const drvB = drvs[drvs.length - 1] || '';
        setDriverA(drvA);
        setDriverB(drvB);
        
        if (drvA && drvB) {
          setLoading(true);
          api.getDriverBattle(lastRace.year, lastRace.slug, drvA, drvB)
            .then(setBattleData)
            .catch(() => setBattleData(null))
            .finally(() => setLoading(false));
        }
      }
    }).catch(() => {});
  }, []);

  // Sort races by calendar (date) order, not alphabetically
  const racesForYear = sortRacesByCalendar(races.filter(r => String(r.year) === selectedYear));
  const availableYears = [...new Set(races.map(r => String(r.year)))].sort((a, b) => b - a);

  const loadRace = async (race) => {
    setAllDrivers(race.drivers || []);
    setDriverA(race.drivers?.[0] || '');
    setDriverB(race.drivers?.[1] || '');
    setBattleData(null);
  };

  const fetchBattle = async () => {
    if (!selectedRace || !driverA || !driverB) return;
    setLoading(true);
    try {
      const data = await api.getDriverBattle(selectedRace.year, selectedRace.slug, driverA, driverB);
      setBattleData(data);
    } catch (e) { setBattleData(null); }
    finally { setLoading(false); }
  };

  const colorA = getDriverColor(driverA);
  const colorB = getDriverColor(driverB);

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const gap = payload[0]?.value || 0;
    return (
      <div style={{ background: 'var(--bg-2)', border: '1px solid var(--border-medium)', borderRadius: 8, padding: '10px 14px', fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
        <div style={{ color: 'var(--text-muted)', marginBottom: 6 }}>LAP {label}</div>
        <div style={{ color: gap > 0 ? colorA : colorB, fontWeight: 700 }}>
          {gap > 0 ? driverA : driverB} faster by {Math.abs(gap).toFixed(3)}s
        </div>
      </div>
    );
  };

  const maxGap = battleData ? Math.max(...battleData.laps.map(l => Math.abs(l.gap))) : 5;
  const overtakeEvents = battleData?.laps.filter((l, i) => i > 0 && Math.sign(l.gap) !== Math.sign(battleData.laps[i - 1].gap)) || [];

  return (
    <div className="page-motion" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="glass-panel">
        <div className="panel-header">
          <div><div className="panel-label">Analysis</div><div className="panel-title">Driver Battle Analyzer</div></div>
        </div>
        <div className="panel-body" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-secondary)', marginBottom: 4 }}>YEAR</div>
            <select className="f1-select" value={selectedYear} onChange={e => { setSelectedYear(e.target.value); setSelectedRace(null); setBattleData(null); }}>
              {availableYears.map(y => <option key={y}>{y}</option>)}
            </select>
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-secondary)', marginBottom: 4 }}>RACE</div>
            <select className="f1-select" style={{ width: '100%' }}
              onChange={e => { const r = racesForYear.find(x => x.slug === e.target.value); if (r) { setSelectedRace(r); loadRace(r); } }}
              value={selectedRace?.slug || ''}
            >
              <option value="">Select a race...</option>
              {racesForYear.map(r => <option key={r.slug} value={r.slug}>{r.track}</option>)}
            </select>
          </div>
          {allDrivers.length > 0 && (
            <>
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', marginBottom: 4, color: colorA }}>DRIVER A</div>
                <select className="f1-select" value={driverA} onChange={e => setDriverA(e.target.value)}>
                  {allDrivers.map(d => <option key={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', marginBottom: 4, color: colorB }}>DRIVER B</div>
                <select className="f1-select" value={driverB} onChange={e => setDriverB(e.target.value)}>
                  {allDrivers.filter(d => d !== driverA).map(d => <option key={d}>{d}</option>)}
                </select>
              </div>
              <button className="btn btn-primary" onClick={fetchBattle} disabled={!driverA || !driverB || loading}>
                {loading ? 'Loading...' : 'Analyze Battle'}
              </button>
            </>
          )}
        </div>
      </div>

      {battleData && !loading && (
        <>
          {/* Header */}
          <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '1.5rem', alignItems: 'center' }}>
            <div className="glass-panel" style={{ padding: '1.25rem', textAlign: 'center', borderColor: `${colorA}40` }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: colorA, letterSpacing: '0.1em', marginBottom: 6 }}>DRIVER A</div>
              <div style={{ fontSize: '2rem', fontWeight: 800, color: colorA }}>{driverA}</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{DRIVER_NAMES[driverA] || ''}</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-muted)' }}>VS</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: 4 }}>{overtakeEvents.length} LEAD CHANGES</div>
            </div>
            <div className="glass-panel" style={{ padding: '1.25rem', textAlign: 'center', borderColor: `${colorB}40` }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: colorB, letterSpacing: '0.1em', marginBottom: 6 }}>DRIVER B</div>
              <div style={{ fontSize: '2rem', fontWeight: 800, color: colorB }}>{driverB}</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{DRIVER_NAMES[driverB] || ''}</div>
            </div>
          </div>

          {/* Gap chart */}
          <div className="glass-panel" style={{ padding: '1.5rem' }}>
            <div className="panel-label" style={{ marginBottom: '1rem' }}>LAP TIME DELTA — positive = {driverA} faster, negative = {driverB} faster</div>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={battleData.laps} margin={{ top: 10, right: 20, left: 20, bottom: 5 }}>
                <defs>
                  <linearGradient id="gapA" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={colorA} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={colorA} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gapB" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={colorB} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={colorB} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="lap" stroke="var(--text-muted)" tick={{ fontFamily: '"Titillium Web", sans-serif', fontSize: 12 }} label={{ value: 'Lap', position: 'insideBottom', fill: 'var(--text-muted)', fontSize: 12 }} />
                <YAxis stroke="var(--text-muted)" tick={{ fontFamily: '"Titillium Web", sans-serif', fontSize: 12 }}
                  tickFormatter={v => `${v > 0 ? '+' : ''}${v.toFixed(1)}s`}
                  domain={[-maxGap - 0.5, maxGap + 0.5]}
                />
                <Tooltip content={<CustomTooltip />} />
                <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" strokeDasharray="4 4" />
                {/* Lead change markers */}
                {overtakeEvents.map(ev => (
                  <ReferenceLine key={ev.lap} x={ev.lap} stroke="rgba(255,255,255,0.3)" strokeDasharray="2 4"
                    label={{ value: '⚡', position: 'top', fill: 'white', fontSize: 10 }}
                  />
                ))}
                <Area type="monotone" dataKey="gap" stroke={colorA} fill="url(#gapA)"
                  strokeWidth={2} dot={false} connectNulls
                  name={`${driverA} vs ${driverB}`}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Position comparison */}
          <div className="glass-panel">
            <div className="panel-header"><div className="panel-title">Position Comparison</div></div>
            <div className="panel-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 300, overflowY: 'auto' }}>
                {battleData.laps.map(l => (
                  <div key={l.lap} style={{ display: 'grid', gridTemplateColumns: '40px 60px 1fr 60px 40px', gap: 8, alignItems: 'center', padding: '4px 0', borderBottom: '1px solid var(--border-0)', fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>L{l.lap}</span>
                    <span style={{ color: colorA, textAlign: 'right' }}>P{l.pos_a}</span>
                    <div style={{ height: 2, background: 'var(--border-light)', borderRadius: 1, position: 'relative' }}>
                      <div style={{ position: 'absolute', left: l.gap > 0 ? '50%' : `${Math.max(0, 50 - Math.abs(l.gap) * 5)}%`, width: `${Math.min(50, Math.abs(l.gap) * 5)}%`, height: '100%', background: l.gap > 0 ? colorA : colorB, borderRadius: 1 }} />
                    </div>
                    <span style={{ color: colorB }}>P{l.pos_b}</span>
                    <span style={{ color: l.gap > 0 ? colorA : colorB, textAlign: 'right' }}>{Math.abs(l.gap).toFixed(2)}s</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {!loading && !battleData && (
        <div className="loading-overlay"><span>SELECT A RACE AND TWO DRIVERS TO ANALYZE</span></div>
      )}
    </div>
  );
}
