import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Play, Brain, TrendingUp, CircleDot, Swords, Timer, Map, Sparkles, Trophy, Zap, Activity } from 'lucide-react';
import { api } from '../api';

function CountUp({ end, suffix = '', duration = 2 }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let startTimestamp = null;
    let animationFrame;
    const step = (timestamp) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / (duration * 1000), 1);
      // use easeOut quartic for smooth deceleration
      const easeProgress = 1 - Math.pow(1 - progress, 4);
      setCount(Math.floor(easeProgress * end));
      if (progress < 1) {
        animationFrame = window.requestAnimationFrame(step);
      }
    };
    animationFrame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(animationFrame);
  }, [end, duration]);

  return <>{count}{suffix}</>;
}

const MODULES = [
  { path: '/replay',    icon: Play,       label: 'Race Replay',         desc: 'Animated lap-by-lap race visualization', color: '#A29BFE', badge: 'FEATURED' },
  { path: '/predictor', icon: Brain,      label: 'Overtake Predictor',  desc: 'XGBoost ML model — real-time probability', color: '#43D67A' },
  { path: '/battle',    icon: Swords,     label: 'Driver Battle',        desc: 'Head-to-head gap analysis', color: '#FF8000' },
  { path: '/laptimes',  icon: TrendingUp, label: 'Lap Time Analyzer',   desc: 'Multi-driver comparison charts', color: '#00E0FF' },
  { path: '/tyres',     icon: CircleDot,  label: 'Tyre Strategy',        desc: 'Stint & compound visualizer', color: '#FFBD33' },
  { path: '/timeline',  icon: Timer,      label: 'Overtake Timeline',   desc: 'Clickable race events chronicle', color: '#FF5252' },
  { path: '/circuits',  icon: Map,        label: 'Circuit Explorer',     desc: 'Track profiles, DRS zones & stats', color: '#6692FF' },
  { path: '/summary',   icon: Sparkles,   label: 'AI Race Summary',      desc: 'AI-generated post-race analysis', color: '#C8C4FF' },
];

const QUICK_STATS = [
  { label: 'SEASONS', value: '6', sub: '2021 – 2026', icon: Trophy, color: '#A29BFE' },
  { label: 'RACE EVENTS', value: '140+', sub: 'In dataset', icon: Activity, color: '#43D67A' },
  { label: 'ML MODEL', value: 'XGBoost', sub: '21 features · AUC 0.89', icon: Brain, color: '#00E0FF' },
  { label: 'RESPONSE', value: '<50ms', sub: 'Inference latency', icon: Zap, color: '#FFBD33' },
];

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: i => ({ opacity: 1, y: 0, transition: { delay: i * 0.06, duration: 0.4, ease: 'easeOut' } }),
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState(null);

  useEffect(() => {
    api.getModelMetrics().then(setMetrics).catch(() => {});
  }, []);

  return (
    <div className="page-motion" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

      {/* Hero & Stats Split Layout */}
      <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '2rem', alignItems: 'center', marginBottom: '1rem' }}>
        
        {/* Left Column: Hero Text */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          style={{ padding: '1rem 0' }}
        >
          <div className="section-eyebrow" style={{ marginBottom: '1rem' }}>PITLOGIC · v2.0</div>
          <h1 style={{ 
            fontFamily: 'Formula1, system-ui, sans-serif', 
            fontSize: '3.2rem', 
            fontWeight: 800, 
            lineHeight: 1, 
            marginBottom: '0.5rem',
            textTransform: 'uppercase',
            letterSpacing: '-0.02em'
          }}>
            RACE INTELLIGENCE
          </h1>
          <h2 style={{ 
            fontSize: '2.2rem', 
            fontWeight: 700, 
            marginBottom: '1.5rem',
            background: 'linear-gradient(90deg, var(--purple-300), var(--cyan-400))', 
            WebkitBackgroundClip: 'text', 
            WebkitTextFillColor: 'transparent', 
            backgroundClip: 'text' 
          }}>
            decoded by AI.
          </h2>
          <p style={{ color: 'var(--text-secondary)', maxWidth: 480, lineHeight: 1.6, marginBottom: '2rem', fontSize: '1.05rem' }}>
            Explore 6 seasons of F1 telemetry data. Animate race replays, predict overtakes,
            analyze tyre strategies, and dissect driver battles — all powered by real FastF1 data.
          </p>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <button className="btn btn-primary btn-lg" onClick={() => navigate('/replay')}>
              <Play size={18} /> Watch Race Replay
            </button>
            <button className="btn btn-ghost btn-lg" onClick={() => navigate('/predictor')}>
              <Brain size={18} /> Run Predictor
            </button>
          </div>
        </motion.div>

        {/* Right Column: Quick Stats Grid */}
        <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem' }}>
          {QUICK_STATS.map(({ label, value, sub, icon: Icon, color }, i) => (
            <motion.div
              key={label}
              custom={i}
              variants={cardVariants}
              initial="hidden"
              animate="visible"
              className="glass-panel"
              style={{
                padding: '1.5rem',
                position: 'relative',
                overflow: 'hidden',
                background: `linear-gradient(135deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))`,
                border: '1px solid rgba(255,255,255,0.05)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: '150px'
              }}
            >
              {/* Background Glow */}
              <div style={{ position: 'absolute', top: -30, right: -30, width: 100, height: 100, borderRadius: '50%', background: `radial-gradient(circle, ${color}30 0%, transparent 70%)`, pointerEvents: 'none' }} />
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', position: 'relative', zIndex: 1 }}>
                <div>
                  <div className="stat-label" style={{ opacity: 0.8 }}>{label}</div>
                  <div className="stat-value" style={{ color: '#fff', fontSize: '2.2rem', fontFamily: 'Formula1, system-ui, sans-serif', textShadow: `0 0 20px ${color}40`, margin: '4px 0' }}>
                    {value === '140+' ? <CountUp end={140} suffix="+" /> : value}
                  </div>
                  <div className="stat-label" style={{ opacity: 0.6 }}>{sub}</div>
                </div>
                <div style={{ background: `${color}15`, borderRadius: '12px', padding: 10, border: `1px solid ${color}30` }}>
                  <Icon size={20} color={color} strokeWidth={1.5} />
                </div>
              </div>
              
              {label === 'ML MODEL' && metrics && (
                <div style={{ marginTop: 'auto', paddingTop: '1rem', display: 'flex', gap: '1rem', position: 'relative', zIndex: 1 }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    AUC: <span style={{ color: 'var(--green-400)' }}>{metrics.roc_auc?.toFixed(3) || '0.890'}</span>
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    F1: <span style={{ color: 'var(--green-400)' }}>{metrics.f1_score?.toFixed(3) || '0.832'}</span>
                  </span>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Module Grid */}
      <div>
        <div className="section-eyebrow">ANALYTICS MODULES</div>
        <div className="responsive-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem', marginTop: '0.75rem' }}>
          {MODULES.map(({ path, icon: Icon, label, desc, color, badge }, i) => (
            <motion.div
              key={path}
              custom={i}
              variants={cardVariants}
              initial="hidden"
              animate="visible"
              onClick={() => navigate(path)}
              style={{
                background: 'var(--bg-panel)',
                border: '1px solid var(--border-light)',
                borderRadius: 'var(--radius-lg)',
                padding: '1.25rem 1.5rem',
                cursor: 'pointer',
                position: 'relative',
                overflow: 'hidden',
                transition: 'all 0.2s ease',
              }}
              whileHover={{
                borderColor: `${color}50`,
                boxShadow: `0 0 20px ${color}20`,
                y: -2,
              }}
            >
              {badge && (
                <div style={{
                  position: 'absolute', top: 12, right: 12,
                  fontSize: '0.6rem', fontFamily: 'var(--font-mono)',
                  background: `${color}20`, color,
                  border: `1px solid ${color}40`,
                  padding: '2px 8px', borderRadius: 10,
                  letterSpacing: '0.1em',
                }}>
                  {badge}
                </div>
              )}
              <div style={{
                width: 40, height: 40, borderRadius: 10,
                background: `${color}15`, border: `1px solid ${color}30`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                marginBottom: '1rem',
              }}>
                <Icon size={20} color={color} strokeWidth={1.5} />
              </div>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>{label}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>{desc}</div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
