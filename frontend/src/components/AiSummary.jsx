import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Trophy, Zap, TrendingUp, Users, Clock, Target } from 'lucide-react';
import { api } from '../api';
import { getDriverColor, formatLapTime } from '../data/driverData';
import { sortRacesByCalendar } from '../data/circuits';
export default function AiSummary() {
  const [races, setRaces] = useState([]);
  const [selectedYear, setSelectedYear] = useState('2024');
  const [selectedRace, setSelectedRace] = useState(null);
  const [summary, setSummary] = useState(null);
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
        loadRace(lastRace);
      }
    }).catch(() => {});
  }, []); // eslint-disable-line

  const racesForYear = races.filter(r => String(r.year) === selectedYear);
  const availableYears = [...new Set(races.map(r => String(r.year)))].sort((a, b) => b - a);

  const loadRace = async (race) => {
    setLoading(true);
    try { const data = await api.getRaceSummary(race.year, race.slug); setSummary(data); }
    catch (e) { setSummary(null); }
    finally { setLoading(false); }
  };

  const getSummaryNarrative = (s) => {
    if (!s) return '';
    if (s.ai_narrative) return s.ai_narrative;
    const winnerName = s.winner;
    const overtakes = s.total_overtakes;
    const fastestDriver = s.fastest_driver;
    const avgPits = s.avg_pit_stops;
    return `${winnerName} took victory at ${s.track} in a race that featured ${overtakes} position changes throughout the ${s.total_laps} laps. ${fastestDriver} set the fastest lap of the race, demonstrating exceptional pace. With an average of ${avgPits?.toFixed(1)} pit stops per driver, the tyre strategy proved crucial to the final result. The ${s.most_overtakes_driver} was the most active in battles, completing ${s.most_overtakes_count} overtakes.`;
  };

  const HIGHLIGHT_CARDS = summary ? [
    { icon: Trophy, label: 'Race Winner', value: summary.winner, sub: `${summary.track} ${summary.year}`, color: '#FFBD33' },
    { icon: Zap, label: 'Fastest Lap', value: formatLapTime(summary.fastest_time), sub: `${summary.fastest_driver} · Lap ${summary.fastest_lap}`, color: '#A29BFE' },
    { icon: TrendingUp, label: 'Total Overtakes', value: summary.total_overtakes, sub: `Most: ${summary.most_overtakes_driver}`, color: '#43D67A' },
    { icon: Users, label: 'Most Battles', value: summary.most_overtakes_driver, sub: `${summary.most_overtakes_count} position gains`, color: '#00E0FF' },
    { icon: Clock, label: 'Total Laps', value: summary.total_laps, sub: `Full race distance`, color: '#FF8000' },
    { icon: Target, label: 'Avg Pit Stops', value: summary.avg_pit_stops?.toFixed(1), sub: 'Per driver', color: '#FF5252' },
  ] : [];

  return (
    <div className="page-motion" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="glass-panel">
        <div className="panel-header">
          <div><div className="panel-label">AI Analysis</div><div className="panel-title">Race Summary Generator</div></div>
        </div>
        <div className="panel-body" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-muted)', marginBottom: 4 }}>YEAR</div>
            <select className="f1-select" value={selectedYear} onChange={e => { setSelectedYear(e.target.value); setSummary(null); }}>
              {availableYears.map(y => <option key={y}>{y}</option>)}
            </select>
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-muted)', marginBottom: 4 }}>RACE</div>
            <select className="f1-select" style={{ width: '100%' }}
              onChange={e => { const r = racesForYear.find(x => x.slug === e.target.value); if (r) { setSelectedRace(r); loadRace(r); } }}
              value={selectedRace?.slug || ''}
            >
              <option value="">Select a race...</option>
              {racesForYear.map(r => <option key={r.slug} value={r.slug}>{r.track}</option>)}
            </select>
          </div>
        </div>
      </div>

      {loading && <div className="loading-overlay"><div className="spinner" /><span>GENERATING RACE SUMMARY...</span></div>}

      {summary && !loading && (
        <>
          {/* AI Narrative */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              background: 'linear-gradient(135deg, rgba(108,92,231,0.1) 0%, rgba(0,224,255,0.05) 100%)',
              border: '1px solid rgba(162,155,254,0.2)',
              borderRadius: 'var(--radius-lg)',
              padding: '2rem',
              position: 'relative',
            }}
          >
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: '1.5rem' }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(162,155,254,0.2)', border: '1px solid rgba(162,155,254,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem', flexShrink: 0 }}>
                🤖
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--purple-300)', letterSpacing: '0.1em', marginBottom: 4 }}>AI RACE ANALYST · POWERED BY F1 TELEMETRY</div>
                <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>{summary.track} {summary.year} — Race Summary</h3>
              </div>
            </div>
            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.8, fontSize: '0.95rem' }}>
              {getSummaryNarrative(summary)}
            </p>
          </motion.div>

          {/* Highlight cards */}
          <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
            {HIGHLIGHT_CARDS.map(({ icon: Icon, label, value, sub, color }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
                className="stat-card"
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div className="stat-label">{label}</div>
                  <div style={{ background: `${color}18`, borderRadius: 8, padding: 8, border: `1px solid ${color}30` }}>
                    <Icon size={16} color={color} strokeWidth={1.5} />
                  </div>
                </div>
                <div className="stat-value" style={{ color, fontSize: '1.5rem', marginTop: 8 }}>{value}</div>
                <div className="stat-label" style={{ marginTop: 4, opacity: 0.7 }}>{sub}</div>
              </motion.div>
            ))}
          </div>

          {/* Final standings */}
          <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
            <div className="glass-panel">
              <div className="panel-header"><div className="panel-title">🏆 Final Standings</div></div>
              <div className="panel-body">
                {(summary.final_standings || []).slice(0, 10).map(({ Driver, Position }) => {
                  const color = getDriverColor(Driver);
                  return (
                    <div key={Driver} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 0', borderBottom: '1px solid var(--border-0)' }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: Position <= 3 ? '#FFBD33' : 'var(--text-muted)', width: 24 }}>
                        {Position <= 1 ? '🥇' : Position <= 2 ? '🥈' : Position <= 3 ? '🥉' : `P${Position}`}
                      </span>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', fontWeight: 600, color }}>{Driver}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="glass-panel">
              <div className="panel-header"><div className="panel-title">⚡ Overtake Leaders</div></div>
              <div className="panel-body">
                {Object.entries(summary.overtakes_by_driver || {}).slice(0, 10).map(([driver, count], i) => {
                  const color = getDriverColor(driver);
                  const maxCount = Object.values(summary.overtakes_by_driver || {})[0] || 1;
                  return (
                    <div key={driver} style={{ marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.75rem', marginBottom: 4 }}>
                        <span style={{ color }}>{i + 1}. {driver}</span>
                        <span style={{ color: 'var(--text-muted)' }}>{count}</span>
                      </div>
                      <div style={{ height: 3, background: 'var(--border-light)', borderRadius: 2 }}>
                        <div style={{ height: '100%', width: `${(count / maxCount) * 100}%`, background: color, borderRadius: 2 }} />
                      </div>
                    </div>
                  );
                })}
                {Object.keys(summary.overtakes_by_driver || {}).length === 0 && (
                  <div style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>No overtake data available</div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {!loading && !summary && (
        <div className="loading-overlay"><span>SELECT A RACE TO GENERATE AI SUMMARY</span></div>
      )}
    </div>
  );
}
