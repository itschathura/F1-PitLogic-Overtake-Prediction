import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import NetworkGraph from './NetworkGraph';
import TelemetryPanel from './TelemetryPanel';
import { api } from '../api';

const COMPOUND_MAP = { 0: 'SOFT', 1: 'MEDIUM', 2: 'HARD', 3: 'INTER', 4: 'WET' };

export default function OvertakePredictor() {
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [apiStatus, setApiStatus] = useState('checking');
  const [metrics, setMetrics] = useState(null);

  const [features, setFeatures] = useState({
    gap_to_car_ahead: 0.5,
    speed_diff_to_ahead: 15.0,
    tire_age_diff: -5,
    compound_encoded: 0,
    compound_ahead_encoded: 2,
    tyre_life: 10,
    drs_likely: 1,
    position: 3,
    lap_number: 40,
    race_progress: 0.75,
    laps_remaining: 13,
    track_overtake_rating: 8,
    sector1_delta: -0.2,
    sector2_delta: -0.1,
    sector3_delta: -0.3,
    speed_i1: 250.0,
    speed_i2: 260.0,
    speed_fl: 300.0,
    speed_st: 320.0,
    is_early_race: 0,
    is_late_race: 1,
  });

  useEffect(() => {
    api.checkHealth().then(res => setApiStatus(res?.status === 'healthy' ? 'online' : 'offline')).catch(() => setApiStatus('offline'));
    api.getModelMetrics().then(setMetrics).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (apiStatus === 'online') {
        setLoading(true);
        try {
          const res = await api.predictOvertake(features);
          setPrediction(res);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [features, apiStatus]);

  const prob = prediction?.overtake_probability ?? 0;
  const probPct = (prob * 100).toFixed(1);
  const probColor = prob >= 0.7 ? 'var(--green-400)' : prob >= 0.4 ? 'var(--amber-400)' : 'var(--red-400)';

  return (
    <div className="page-motion" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Header */}
      <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'stretch' }}>
        {/* Probability dial */}
        <div className="glass-panel" style={{ padding: '1.5rem', flex: '0 0 240px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem' }}>
          <div className="panel-label" style={{ textAlign: 'center' }}>OVERTAKE PROBABILITY</div>
          {/* Circular progress */}
          <div style={{ position: 'relative', width: 130, height: 130 }}>
            <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
              <circle cx="50" cy="50" r="40" fill="none" stroke="var(--border-medium)" strokeWidth="8" />
              <motion.circle
                cx="50" cy="50" r="40" fill="none"
                stroke={probColor}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray="251.2"
                animate={{ strokeDashoffset: 251.2 * (1 - prob) }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                style={{ filter: `drop-shadow(0 0 6px ${probColor})` }}
              />
            </svg>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <motion.div
                key={probPct}
                animate={{ scale: [0.9, 1] }}
                style={{ fontSize: '1.8rem', fontWeight: 800, color: probColor, letterSpacing: '-0.03em', lineHeight: 1 }}
              >
                {loading ? '—' : `${probPct}%`}
              </motion.div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: 'var(--text-muted)', marginTop: 2 }}>PROBABILITY</div>
            </div>
          </div>

          {/* Verdict */}
          <div style={{
            padding: '6px 16px', borderRadius: 20,
            background: `${probColor}15`, border: `1px solid ${probColor}40`,
            fontFamily: 'var(--font-mono)', fontSize: '0.75rem', fontWeight: 700, color: probColor,
          }}>
            {prob >= 0.7 ? '🟢 LIKELY OVERTAKE' : prob >= 0.4 ? '🟡 POSSIBLE' : '🔴 UNLIKELY'}
          </div>

          {/* Model info */}
          {metrics && (
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 4, borderTop: '1px solid var(--border-light)', paddingTop: 12 }}>
              {[['AUC-ROC', metrics.roc_auc?.toFixed(3)], ['F1 Score', metrics.f1_score?.toFixed(3)], ['Accuracy', metrics.accuracy?.toFixed(3)]].map(([l, v]) => (
                <div key={l} style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.65rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{l}</span>
                  <span style={{ color: 'var(--green-400)' }}>{v}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Network Graph */}
        <div className="glass-panel" style={{ flex: 1, minHeight: 360, position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: 12, left: 16, fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--text-muted)', letterSpacing: '0.12em' }}>
            NEURAL NETWORK VISUALIZATION
          </div>
          <NetworkGraph features={features} prediction={prediction} loading={loading} />
        </div>
      </div>

      {/* Three pane */}
      <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: '300px 1fr 300px', gap: '1.5rem' }}>

        {/* Telemetry inputs */}
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div className="panel-label" style={{ marginBottom: 4 }}>INPUTS</div>
          <div style={{ fontWeight: 600, marginBottom: '1.25rem' }}>Telemetry</div>
          <TelemetryPanel features={features} onChange={(key, val) => setFeatures(prev => ({ ...prev, [key]: val }))} />
        </div>

        {/* Reasoning trace */}
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div className="panel-label" style={{ marginBottom: 4 }}>INTERPRETABILITY</div>
          <div style={{ fontWeight: 600, marginBottom: '1.25rem' }}>Reasoning trace</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {[
              { n: 1, text: <>Target is <strong style={{color:'var(--text-primary)'}}>{features.gap_to_car_ahead.toFixed(1)}s</strong> ahead, speed delta <strong style={{color:'var(--text-primary)'}}>+{features.speed_diff_to_ahead}km/h</strong>.</> },
              { n: 2, text: <>Tyre advantage: <strong style={{color:'var(--text-primary)'}}>{Math.abs(features.tire_age_diff)} laps {features.tire_age_diff < 0 ? 'newer' : 'older'}</strong> than car ahead.</> },
              { n: 3, text: <>DRS state: <strong style={{color: features.drs_likely ? 'var(--green-400)' : 'var(--red-400)'}}>{features.drs_likely ? 'ENABLED ✓' : 'DISABLED ✗'}</strong>.</> },
              { n: 4, text: <>Compound: <strong style={{color:'var(--text-primary)'}}>{COMPOUND_MAP[features.compound_encoded]}</strong> vs <strong style={{color:'var(--text-primary)'}}>{COMPOUND_MAP[features.compound_ahead_encoded]}</strong> ahead.</> },
              { n: 5, text: <>→ Output probability: <strong style={{color: probColor}}>{loading ? '...' : `${probPct}%`}</strong></> },
            ].map(({ n, text }) => (
              <div key={n} className="reasoning-step">
                <span className="r-num">{n}</span>
                <span className="r-text">{text}</span>
              </div>
            ))}
          </div>

          {/* SHAP */}
          {prediction?.feature_importance && (
            <div className="feature-bars">
              <div style={{ marginBottom: 12, fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}>SHAP IMPACT VALUES</div>
              {Object.entries(prediction.feature_importance).slice(0, 5).map(([key, val]) => {
                const w = Math.min(100, Math.abs(val) * 60);
                const col = val > 0 ? 'var(--green-500)' : 'var(--red-400)';
                return (
                  <div className="f-bar-row" key={key}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{key}</span>
                    <div className="f-track"><div className="f-fill" style={{ width: `${w}%`, background: col }} /></div>
                    <span style={{ color: col, textAlign: 'right' }}>{val > 0 ? '+' : ''}{val.toFixed(2)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Timing */}
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div className="panel-label" style={{ marginBottom: 4 }}>TRACK MODEL</div>
          <div style={{ fontWeight: 600, marginBottom: '1.25rem' }}>Timing tower</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontFamily: 'var(--font-mono)', fontSize: '0.85rem' }}>
            {features.position > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', padding: '4px 0', borderBottom: '1px solid var(--border-light)' }}>
                <span>P{features.position - 1} · AHEAD</span>
                <span>LEADER</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--purple-300)', background: 'rgba(162,155,254,0.08)', padding: '6px 8px', borderRadius: 6, border: '1px solid rgba(162,155,254,0.2)' }}>
              <span>P{features.position} · TARGET</span>
              <span>+{features.gap_to_car_ahead}s</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', padding: '4px 0', borderTop: '1px solid var(--border-light)' }}>
              <span>P{features.position + 1} · BEHIND</span>
              <span>+{(features.gap_to_car_ahead + 1.2).toFixed(1)}s</span>
            </div>
          </div>
          <div style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-light)', fontFamily: 'var(--font-mono)', fontSize: '0.75rem', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.65rem', letterSpacing: '0.1em' }}>FOCUS CAR STATE</div>
            {[
              ['Compound', COMPOUND_MAP[features.compound_encoded]],
              ['Tyre life', `${features.tyre_life} laps`],
              ['DRS', features.drs_likely ? 'ACTIVE' : 'OFF'],
              ['Lap', `${features.lap_number}/${features.lap_number + features.laps_remaining}`],
              ['Phase', features.is_early_race ? 'EARLY' : features.is_late_race ? 'LATE' : 'MID'],
            ].map(([l, v]) => (
              <div key={l} style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>{l}</span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
