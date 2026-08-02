import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { getDriverColor } from '../data/driverData';
import { sortRacesByCalendar } from '../data/circuits';

export default function OvertakeTimeline() {
  const [races, setRaces] = useState([]);
  const [selectedYear, setSelectedYear] = useState('2024');
  const [selectedRace, setSelectedRace] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [filterDriver, setFilterDriver] = useState('ALL');
  const navigate = useNavigate();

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
      const data = await api.getRaceSummary(race.year, race.slug);
      setSummary(data);
      setFilterDriver('ALL');
    } catch (e) { setSummary(null); }
    finally { setLoading(false); }
  };

  const timeline = summary?.overtake_timeline || [];
  const drivers = ['ALL', ...new Set(timeline.map(e => e.Driver))].sort();
  const filtered = filterDriver === 'ALL' ? timeline : timeline.filter(e => e.Driver === filterDriver);

  // Group by lap
  const byLap = filtered.reduce((acc, ev) => {
    const lap = ev.LapNumber;
    if (!acc[lap]) acc[lap] = [];
    acc[lap].push(ev);
    return acc;
  }, {});

  return (
    <div className="page-motion" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="glass-panel">
        <div className="panel-header">
          <div><div className="panel-label">Analysis</div><div className="panel-title">Overtake Timeline</div></div>
        </div>
        <div className="panel-body" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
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
          {drivers.length > 1 && (
            <div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-muted)', marginBottom: 4 }}>FILTER DRIVER</div>
              <select className="f1-select" value={filterDriver} onChange={e => setFilterDriver(e.target.value)}>
                {drivers.map(d => <option key={d}>{d}</option>)}
              </select>
            </div>
          )}
        </div>
      </div>

      {loading && <div className="loading-overlay"><div className="spinner" /><span>LOADING TIMELINE...</span></div>}

      {summary && !loading && (
        <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: '1.5rem', alignItems: 'start' }}>
          {/* Timeline */}
          <div className="glass-panel" style={{ padding: '1.5rem' }}>
            <div className="panel-label" style={{ marginBottom: '1rem' }}>
              {filtered.length} OVERTAKES DETECTED · {summary.track}
            </div>
            {Object.keys(byLap).length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: '0.8rem', padding: '2rem' }}>
                No overtakes detected for this filter
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 0, position: 'relative', paddingLeft: 40 }}>
                {/* Vertical line */}
                <div style={{ position: 'absolute', left: 16, top: 0, bottom: 0, width: 1, background: 'var(--border-medium)' }} />

                {Object.entries(byLap).sort((a, b) => Number(a[0]) - Number(b[0])).map(([lap, events]) => (
                  <motion.div
                    key={lap}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    style={{ marginBottom: '1.25rem', position: 'relative' }}
                  >
                    {/* Lap dot */}
                    <div style={{
                      position: 'absolute', left: -30, top: 4,
                      width: 12, height: 12, borderRadius: '50%',
                      background: 'var(--purple-500)', border: '2px solid var(--bg-2)',
                      boxShadow: '0 0 8px rgba(108,92,231,0.5)',
                    }} />

                    {/* Lap number */}
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--purple-300)', marginBottom: 6, letterSpacing: '0.1em' }}>
                      LAP {lap}
                    </div>

                    {events.map((ev, i) => {
                      const color = getDriverColor(ev.Driver);
                      return (
                        <div key={i} style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '8px 12px', marginBottom: 4,
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid var(--border-light)',
                          borderLeft: `3px solid ${color}`,
                          borderRadius: '0 8px 8px 0',
                          cursor: 'pointer',
                          transition: 'all 0.15s',
                        }}
                          onMouseEnter={e => e.currentTarget.style.background = 'rgba(162,155,254,0.08)'}
                          onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                          onClick={() => navigate('/replay')}
                          title="Click to view in Race Replay"
                        >
                          <div style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
                          <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color, fontSize: '0.85rem' }}>{ev.Driver}</span>
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>gains position</span>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-secondary)', marginLeft: 4 }}>→ P{ev.Position}</span>
                          <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-muted)' }}>▶ REPLAY</span>
                        </div>
                      );
                    })}
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          {/* Stats panel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="glass-panel" style={{ padding: '1.25rem' }}>
              <div className="panel-label" style={{ marginBottom: 12 }}>OVERTAKE STATS</div>
              {[
                { label: 'Total Overtakes', value: timeline.length },
                { label: 'Most Active', value: summary.most_overtakes_driver },
                { label: 'Driver Count', value: summary.most_overtakes_count },
              ].map(({ label, value }) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10, fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{label}</span>
                  <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{value}</span>
                </div>
              ))}
            </div>

            {/* Top overtakers */}
            <div className="glass-panel" style={{ padding: '1.25rem' }}>
              <div className="panel-label" style={{ marginBottom: 12 }}>TOP OVERTAKERS</div>
              {Object.entries(summary.overtakes_by_driver || {}).slice(0, 8).map(([driver, count]) => {
                const color = getDriverColor(driver);
                const max = Object.values(summary.overtakes_by_driver || {})[0] || 1;
                return (
                  <div key={driver} style={{ marginBottom: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.75rem', marginBottom: 4 }}>
                      <span style={{ color }}>{driver}</span>
                      <span style={{ color: 'var(--text-muted)' }}>{count} overtakes</span>
                    </div>
                    <div style={{ height: 3, background: 'var(--border-light)', borderRadius: 2 }}>
                      <div style={{ height: '100%', width: `${(count / max) * 100}%`, background: color, borderRadius: 2 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {!loading && !summary && (
        <div className="loading-overlay"><span>SELECT A RACE TO VIEW OVERTAKE TIMELINE</span></div>
      )}
    </div>
  );
}
