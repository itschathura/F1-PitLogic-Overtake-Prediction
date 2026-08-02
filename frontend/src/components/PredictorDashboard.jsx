import { useState, useEffect } from 'react';
import NetworkGraph from './NetworkGraph';
import TelemetryPanel from './TelemetryPanel';
import { api } from '../api';

const PredictorDashboard = () => {
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [apiStatus, setApiStatus] = useState('checking');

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
    is_late_race: 1
  });

  useEffect(() => {
    api.checkHealth().then(res => setApiStatus(res.status === 'healthy' ? 'online' : 'error'));
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (apiStatus === 'online') {
        setLoading(true);
        try {
          const res = await api.predictOvertake(features);
          setPrediction(res);
        } catch (e) {
          console.error(e);
        } finally {
          setLoading(false);
        }
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [features, apiStatus]);

  const handleFeatureChange = (key, value) => {
    setFeatures(prev => ({ ...prev, [key]: value }));
  };

  return (
    <>
      {/* Top Navbar */}
      <nav className="top-navbar">
        <div className="brand">
          <h1>F1 Overtake Predictor</h1>
          <span className="version-tag">XGBoost Engine v1.0</span>
        </div>
        <div className="header-action">
          <div className={`status-dot ${apiStatus}`} />
          <span>{apiStatus === 'online' ? 'ORCHESTRATOR ONLINE' : 'API OFFLINE'}</span>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="main-content">
        
        {/* Architecture Hero SVG */}
        <section className="hero-grid">
          <div className="arch-container">
            <div className="arch-header">system_architecture · overtake predictor</div>
            <div className="arch-stats">
              <span>7 ML features</span><span>·</span>
              <span>XGBoost</span><span>·</span>
              <span style={{ color: 'var(--green-500)' }}>&lt; 50ms latency</span>
            </div>
            
            <NetworkGraph features={features} prediction={prediction} loading={loading} />
          </div>
        </section>

        {/* Bottom Three Panes */}
        <section className="three-pane-grid">
          
          {/* Pane 1: Telemetry */}
          <div className="glass-panel telemetry-panel">
            <div>
              <div className="pane-sub">Inputs</div>
              <h2 className="pane-header">Telemetry</h2>
            </div>
            <TelemetryPanel features={features} onChange={handleFeatureChange} />
          </div>

          {/* Pane 2: Reasoning Trace */}
          <div className="glass-panel reasoning-panel">
            <div>
              <div className="pane-sub">Interpretability</div>
              <h2 className="pane-header">Reasoning trace</h2>
            </div>
            
            <div style={{ marginTop: '1.5rem' }}>
              <div className="reasoning-step">
                <span className="r-num">1</span>
                <span className="r-text">
                  Target is <span className="r-highlight">{features.gap_to_car_ahead.toFixed(1)}s</span> ahead, speed delta is <span className="r-highlight">+{features.speed_diff_to_ahead}km/h</span>.
                </span>
              </div>
              <div className="reasoning-step">
                <span className="r-num">2</span>
                <span className="r-text">
                  Tire advantage detected: <span className="r-highlight">{Math.abs(features.tire_age_diff)} laps {features.tire_age_diff < 0 ? 'newer' : 'older'}</span>.
                </span>
              </div>
              <div className="reasoning-step">
                <span className="r-num">3</span>
                <span className="r-text">
                  DRS state is <span className="r-highlight" style={{ color: features.drs_likely ? 'var(--green-500)' : 'var(--red-500)' }}>{features.drs_likely ? 'ENABLED' : 'DISABLED'}</span>.
                </span>
              </div>
              <div className="reasoning-step">
                <span className="r-num">4</span>
                <span className="r-text">
                  → output probability: <span className="r-highlight">
                    {prediction ? (prediction.overtake_probability * 100).toFixed(1) : '--'}%
                  </span>
                </span>
              </div>
            </div>

            {/* SHAP Bars */}
            {prediction?.feature_importance && (
              <div className="feature-bars">
                <div style={{ marginBottom: '12px', fontSize: '0.8rem', color: 'var(--text-muted)' }} className="mono">SHAP IMPACT VALUES</div>
                {Object.entries(prediction.feature_importance).slice(0, 4).map(([key, val]) => {
                  const w = Math.min(100, Math.abs(val) * 60);
                  const color = val > 0 ? 'var(--green-500)' : 'var(--red-500)';
                  return (
                    <div className="f-bar-row" key={key}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{key}</span>
                      <div className="f-track">
                        <div className="f-fill" style={{ width: `${w}%`, background: color }} />
                      </div>
                      <span style={{ color, textAlign: 'right' }}>{val > 0 ? '+' : ''}{val.toFixed(2)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pane 3: Track Model */}
          <div className="glass-panel" style={{ padding: '1.5rem' }}>
            <div>
              <div className="pane-sub">Track Model</div>
              <h2 className="pane-header">Timing tower</h2>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '1.5rem', fontFamily: 'var(--font-mono)', fontSize: '0.85rem' }}>
              {features.position > 1 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                  <span>P{features.position - 1} · CAR AHEAD</span><span>LEADER</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--purple-400)', background: 'rgba(162,155,254,0.1)', padding: '4px', borderRadius: '4px' }}>
                <span>P{features.position} · YOU</span><span>+{features.gap_to_car_ahead}s</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                <span>P{features.position + 1} · CAR BEHIND</span><span>+{(features.gap_to_car_ahead + 1.2).toFixed(1)}s</span>
              </div>
            </div>
            
            <div style={{ marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border-light)', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
              <div style={{ color: 'var(--text-secondary)', marginBottom: '8px' }}>Focus Car</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span>Compound</span><span style={{ color: 'var(--text-primary)' }}>{features.compound_encoded === 0 ? 'SOFT' : features.compound_encoded === 1 ? 'MED' : 'HARD'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Tire age</span><span style={{ color: 'var(--text-primary)' }}>{features.tyre_life} laps</span>
              </div>
            </div>

          </div>

        </section>
      </main>
    </>
  );
};

export default PredictorDashboard;
