import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, RefreshCw } from 'lucide-react';
import { api } from '../api';

const MODULE_TITLES = {
  '/dashboard': { label: 'Dashboard', sub: 'PitLogic' },
  '/replay': { label: 'Race Replay', sub: 'Animated Race Visualization' },
  '/predictor': { label: 'Overtake Predictor', sub: 'XGBoost AI Engine' },
  '/laptimes': { label: 'Lap Time Analyzer', sub: 'Driver Performance Comparison' },
  '/tyres': { label: 'Tyre Strategy', sub: 'Compound & Stint Analysis' },
  '/timeline': { label: 'Overtake Timeline', sub: 'Race Events Chronicle' },
  '/battle': { label: 'Driver Battle', sub: 'Head-to-Head Gap Analysis' },
  '/circuits': { label: 'Circuit Explorer', sub: 'Track Profiles & Statistics' },
  '/summary': { label: 'AI Race Summary', sub: 'Intelligent Race Analysis' },
};

const TICKER_ITEMS = [
  'DRS reduces aerodynamic drag by ~10%, adding up to 12 km/h on straights',
  'Pirelli SOFT compound offers maximum grip but degrades fastest — best for qualifying',
  'An F1 car generates over 1,000 kg of downforce at high speed — more than its own weight',
  'The average F1 pit stop takes just 2.4 seconds — the world record is 1.80s',
  'Monaco Circuit has the tightest corners in F1 — almost impossible to overtake',
  'Brake temperatures can exceed 1,000°C during heavy braking zones',
  'F1 engines spin at up to 15,000 RPM — producing over 1,000 horsepower',
  'Tyre blankets keep tyres at ~80°C before fitting to prevent cold-tyre snap',
  'A 1-second gap is roughly 14 car-lengths at 200 km/h — DRS window is 1 second',
  'Max Verstappen holds the record for most wins in a single season — 19 in 2023',
  'Wet conditions reduce grip by up to 30% — intermediate tyres activate from 1–3 mm rain',
  'Hybrid energy recovery can store and deploy up to 4 MJ per lap under braking',
  'Monza is the fastest F1 circuit — average speed over 260 km/h across the lap',
  'Teams use over 300 sensors per car, generating 1.5 GB of data per race',
  'A HARD compound tyre can last 40+ laps — SOFT typically degrades after 15–20 laps',
  'Undercut strategy: pit early for fresh tyres to gain time on a competitor on old rubber',
  'Track position is crucial at Monaco — qualifying pole has the highest win rate of any circuit',
];

export default function TopBar({ onMenuClick }) {
  const location = useLocation();
  const [apiStatus, setApiStatus] = useState('checking');
  const [tickerIdx, setTickerIdx] = useState(0);
  const [tickerVisible, setTickerVisible] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [updateMsg, setUpdateMsg] = useState('');

  const module = MODULE_TITLES[location.pathname] || { label: 'PitLogic', sub: '' };

  // Handle manual data update
  const handleUpdate = async () => {
    if (updating) return;
    setUpdating(true);
    setUpdateMsg('');
    try {
      const res = await api.triggerUpdate();
      setUpdateMsg(res?.message || 'Update started');
      // Poll for completion
      const poll = setInterval(async () => {
        const status = await api.getUpdateStatus();
        if (!status.running) {
          clearInterval(poll);
          setUpdating(false);
          setUpdateMsg('Data updated!');
          setTimeout(() => setUpdateMsg(''), 4000);
        }
      }, 3000);
    } catch {
      setUpdating(false);
      setUpdateMsg('Update failed');
      setTimeout(() => setUpdateMsg(''), 4000);
    }
  };

  useEffect(() => {
    api.checkHealth().then(res => {
      setApiStatus(res?.status === 'healthy' ? 'online' : 'offline');
    }).catch(() => setApiStatus('offline'));
  }, []);

  // Rotate ticker
  useEffect(() => {
    const interval = setInterval(() => {
      setTickerVisible(false);
      setTimeout(() => {
        setTickerIdx(i => (i + 1) % TICKER_ITEMS.length);
        setTickerVisible(true);
      }, 400);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="mobile-menu-btn" onClick={onMenuClick}>
          <Menu size={20} />
        </button>
        <div>
          <div className="topbar-module-title">{module.label}</div>
        </div>
      </div>

      <div className="topbar-right">
        {/* Live Ticker */}
        <div className="live-ticker">
          <div className="ticker-dot" />
          <span
            className="ticker-text"
            style={{
              opacity: tickerVisible ? 1 : 0,
              transition: 'opacity 0.35s ease',
              maxWidth: '650px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {TICKER_ITEMS[tickerIdx]}
          </span>
        </div>

        {/* Update Data Button */}
        <button
          className={`topbar-update-btn ${updating ? 'spinning' : ''}`}
          onClick={handleUpdate}
          disabled={updating}
          title={updating ? 'Updating race data...' : 'Check for new race data'}
        >
          <RefreshCw size={15} className={updating ? 'spin-icon' : ''} />
          {!updating && <span>Sync</span>}
          {updating && <span>Syncing…</span>}
        </button>
        {updateMsg && <span className="update-toast">{updateMsg}</span>}

        {/* API Status — LIVE indicator */}
        <div className={`api-status ${apiStatus}`}>
          <div className={`status-dot ${apiStatus}`} />
          <span>
            {apiStatus === 'online' ? 'LIVE' : apiStatus === 'offline' ? 'OFFLINE' : 'CONNECTING'}
          </span>
        </div>
      </div>
    </header>
  );
}
