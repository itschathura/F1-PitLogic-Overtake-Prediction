import { useState, useEffect } from 'react';
import { api } from '../api';
import { getDriverColor, getCompoundStyle } from '../data/driverData';
import { sortRacesByCalendar } from '../data/circuits';

export default function TyreStrategy() {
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

  const racesForYear = sortRacesByCalendar(races.filter(r => String(r.year) === selectedYear));
  const availableYears = [...new Set(races.map(r => String(r.year)))].sort((a, b) => b - a);

  const loadRace = async (race) => {
    setLoading(true);
    try {
      const data = await api.getRaceSummary(race.year, race.slug);
      setSummary(data);
    } catch (e) { setSummary(null); }
    finally { setLoading(false); }
  };

  const totalLaps = summary?.total_laps || 1;

  return (
    <div className="page-motion" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      <div className="glass-panel">
        <div className="panel-header">
          <div>
            <div className="panel-label">Analysis</div>
            <div className="panel-title">Tyre Strategy Visualizer</div>
          </div>
        </div>
        <div className="panel-body" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-muted)', marginBottom: 4, letterSpacing: '0.1em' }}>YEAR</div>
            <select className="f1-select" value={selectedYear} onChange={e => { setSelectedYear(e.target.value); setSelectedRace(null); setSummary(null); }}>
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

        {/* Legend */}
        <div style={{ padding: '0 1.5rem 1.25rem', display: 'flex', gap: 12 }}>
          {['SOFT', 'MEDIUM', 'HARD', 'INTERMEDIATE', 'WET'].map(c => {
            const style = getCompoundStyle(c);
            return (
              <div key={c} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 12, height: 12, borderRadius: 3, background: style.bg, border: `1px solid ${style.border}` }} />
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: style.text }}>{c[0]}</span>
              </div>
            );
          })}
        </div>
      </div>

      {loading && <div className="loading-overlay"><div className="spinner" /><span>LOADING STRATEGY DATA...</span></div>}

      {summary?.tyre_stints && !loading && (
        <div className="glass-panel">
          <div className="panel-header">
            <div className="panel-title">Stint Visualization — {summary.track}</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {totalLaps} Laps Total
            </div>
          </div>
          <div className="panel-body" style={{ overflowX: 'auto' }}>
            {/* Lap header */}
            <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr', gap: 12, marginBottom: 8, fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-muted)' }}>
              <span>DRIVER</span>
              <div style={{ position: 'relative', height: 16 }}>
                {[1, Math.floor(totalLaps * 0.25), Math.floor(totalLaps * 0.5), Math.floor(totalLaps * 0.75), totalLaps].map(lap => (
                  <span key={lap} style={{ position: 'absolute', left: `${((lap - 1) / (totalLaps - 1)) * 100}%`, transform: 'translateX(-50%)' }}>{lap}</span>
                ))}
              </div>
            </div>

            {/* Final standings order */}
            {(summary.final_standings || []).slice(0, 20).map(({ Driver }) => {
              const stints = summary.tyre_stints[Driver] || [];
              if (!stints.length) return null;
              const color = getDriverColor(Driver);
              const pits = summary.pit_stops_per_driver?.[Driver] || 0;

              return (
                <div key={Driver} style={{ display: 'grid', gridTemplateColumns: '80px 1fr', gap: 12, alignItems: 'center', marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ width: 6, height: 6, borderRadius: '50%', background: color }} />
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', fontWeight: 600, color }}>{Driver}</span>
                  </div>
                  <div style={{ position: 'relative', height: 22 }}>
                    {stints.map((stint, i) => {
                      const left = ((stint.start_lap - 1) / (totalLaps - 1)) * 100;
                      const width = ((stint.laps) / (totalLaps - 1)) * 100;
                      const cStyle = getCompoundStyle(stint.compound);
                      return (
                        <div key={i} title={`${stint.compound}: L${stint.start_lap}–${stint.end_lap} (${stint.laps} laps)`}
                          style={{
                            position: 'absolute', left: `${left}%`, width: `${width}%`,
                            height: '100%', background: cStyle.bg, border: `1px solid ${cStyle.border}`,
                            borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: '0.65rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: cStyle.text,
                            boxSizing: 'border-box', overflow: 'hidden', whiteSpace: 'nowrap',
                            cursor: 'default',
                          }}
                        >
                          {width > 8 ? `${cStyle.label} ${stint.laps}L` : cStyle.label}
                        </div>
                      );
                    })}
                    {/* Pit stop markers */}
                    {stints.slice(0, -1).map((stint, i) => {
                      const left = (stint.end_lap / (totalLaps - 1)) * 100;
                      return (
                        <div key={`pit-${i}`} style={{
                          position: 'absolute', left: `${left}%`, top: -3, width: 2, height: 28,
                          background: 'rgba(255,255,255,0.5)', transform: 'translateX(-50%)', borderRadius: 1,
                        }} title={`Pit stop lap ${stint.end_lap}`} />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!loading && !summary && (
        <div className="loading-overlay"><span>SELECT A RACE TO VIEW TYRE STRATEGY</span></div>
      )}
    </div>
  );
}
