import React from 'react';
import { motion } from 'framer-motion';

const NetworkGraph = ({ features, prediction, loading }) => {
  const prob = prediction ? prediction.overtake_probability : 0;
  const willOvertake = prediction ? prediction.prediction : false;

  // Colors
  const coreColor = willOvertake ? '#43d67a' : (prob > 0.3 ? '#ffbd33' : '#ff5a3f');

  // Input Data items
  const inputs = [
    { label: 'Telemetry', val: '1.2M pts' },
    { label: 'Tire model', val: '8 compounds' },
    { label: 'Race control', val: 'Flags · SC' },
    { label: 'Track Data', val: 'Weather' },
    { label: 'FIA rules', val: 'RAG · regulations' }
  ];

  // Specialist Agents (Features)
  const agents = [
    { id: 1, label: 'Pace', sub: 'Speed Delta', val: `${features.speed_diff_to_ahead > 0 ? '+' : ''}${features.speed_diff_to_ahead} km/h`, color: '#a29bfe', y: 134 },
    { id: 2, label: 'Gap Situation', sub: 'Gap Ahead', val: `${features.gap_to_car_ahead}s`, color: '#ff5a3f', y: 204 },
    { id: 3, label: 'Race Strategy', sub: 'Tire Age Diff', val: `${Math.abs(features.tire_age_diff)} laps`, color: '#ffbd33', y: 274 },
    { id: 4, label: 'Pit Strategy', sub: 'Current Life', val: `${features.tyre_life} laps`, color: '#3385ff', y: 344 },
    { id: 5, label: 'Rules Lookup', sub: 'DRS Status', val: features.drs_likely ? 'ENABLED' : 'DISABLED', color: features.drs_likely ? '#43d67a' : '#b58cff', y: 414 },
  ];

  return (
    <div style={{ width: '100%', height: '100%' }}>
      <svg width="100%" height="100%" viewBox="0 0 1120 520" preserveAspectRatio="xMidYMid meet">
        <defs>
          <pattern id="archGrid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
          </pattern>
          <radialGradient id="archCore">
            <stop offset="0%" stopColor={coreColor} stopOpacity="0.35" />
            <stop offset="70%" stopColor={coreColor} stopOpacity="0.05" />
            <stop offset="100%" stopColor={coreColor} stopOpacity="0" />
          </radialGradient>
          <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>

        <rect width="1120" height="520" fill="url(#archGrid)" />

        {/* Column Headers */}
        <text x="115" y="42" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="10" fill="rgba(255,255,255,0.45)" letterSpacing="0.2em">INPUTS</text>
        <text x="530" y="42" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="10" fill="rgba(255,255,255,0.45)" letterSpacing="0.2em">SPECIALIST AGENTS</text>
        <text x="965" y="42" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="10" fill="rgba(255,255,255,0.45)" letterSpacing="0.2em">DECISION</text>
        
        <line x1="20" y1="54" x2="210" y2="54" stroke="rgba(255,255,255,0.12)" strokeWidth="0.8" />
        <line x1="370" y1="54" x2="690" y2="54" stroke="rgba(255,255,255,0.12)" strokeWidth="0.8" />
        <line x1="830" y1="54" x2="1100" y2="54" stroke="rgba(255,255,255,0.12)" strokeWidth="0.8" />

        {/* Central Core */}
        <ellipse cx="965" cy="270" rx="200" ry="200" fill="url(#archCore)" />

        {/* Connectors Left to Middle */}
        {agents.map((agent, idx) => (
          <g key={`in-${agent.id}`}>
            <path d={`M 210 ${100 + (idx * 80)} C 290 ${100 + (idx * 80)}, 290 ${agent.y}, 370 ${agent.y}`} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
            <circle cx="370" cy={agent.y} r="2" fill={agent.color} />
          </g>
        ))}

        {/* Connectors Middle to Right */}
        {agents.map(agent => (
          <g key={`out-${agent.id}`}>
            <path d={`M 690 ${agent.y} C 766 ${agent.y}, 766 270, 842 270`} fill="none" stroke={agent.color} strokeOpacity="0.4" strokeWidth="1" />
            <circle cx="690" cy={agent.y} r="2.5" fill={agent.color} />
            
            {/* Animated Packet */}
            {!loading && prediction && (
              <motion.circle
                r="3"
                fill={agent.color}
                filter="url(#glow)"
                initial={{ offsetDistance: "0%" }}
                animate={{ offsetDistance: "100%" }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "linear", delay: agent.id * 0.2 }}
                style={{ offsetPath: `path("M 690 ${agent.y} C 766 ${agent.y}, 766 270, 842 270")` }}
              />
            )}
          </g>
        ))}

        {/* Inputs Cards */}
        {inputs.map((inp, idx) => (
          <g key={`input-${idx}`} transform={`translate(20, ${88 + (idx * 80)})`}>
            <rect width="190" height="48" rx="7" fill="rgba(15,16,32,0.7)" stroke="rgba(255,255,255,0.1)" strokeWidth="0.8" />
            <rect width="3" height="48" rx="1.5" fill="rgba(255,255,255,0.2)" />
            <text x="14" y="21" fontFamily="var(--font-display)" fontSize="13" fill="#fff" fontWeight="500">{inp.label}</text>
            <text x="14" y="37" fontFamily="var(--font-mono)" fontSize="9.5" fill="rgba(255,255,255,0.5)" letterSpacing="0.04em">{inp.val}</text>
          </g>
        ))}

        {/* Agent Cards */}
        {agents.map(agent => (
          <g key={`agent-${agent.id}`}>
            <rect x="370" y={agent.y - 26} width="320" height="54" rx="8" fill="rgba(15,16,32,0.85)" stroke={agent.color} strokeOpacity="0.4" strokeWidth="1" filter={`drop-shadow(0 0 12px ${agent.color}22)`} />
            <circle cx="386" cy={agent.y} r="5" fill={agent.color} filter={`drop-shadow(0 0 4px ${agent.color})`} />
            <text x="402" y={agent.y - 5} fontFamily="var(--font-display)" fontSize="14" fill="#fff" fontWeight="500">{agent.label}</text>
            <text x="402" y={agent.y + 14} fontFamily="var(--font-mono)" fontSize="10" fill="rgba(255,255,255,0.55)">→ {agent.sub}</text>
            
            <rect x="612" y={agent.y - 11} width="64" height="16" rx="8" fill={`${agent.color}11`} stroke={`${agent.color}55`} strokeWidth="0.6" />
            <text x="644" y={agent.y} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="8" fill={agent.color} letterSpacing="0.1em">LIVE</text>
            <text x="644" y={agent.y + 16} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="8.5" fill="rgba(255,255,255,0.8)">{agent.val}</text>
          </g>
        ))}

        {/* Decision Output Plate */}
        <g transform="translate(830, 170)">
          <rect width="270" height="200" rx="12" fill="rgba(108,92,231,0.08)" stroke="rgba(162,155,254,0.55)" strokeWidth="1.2" filter="drop-shadow(0 0 24px rgba(108, 92, 231, 0.25))" />
          <rect width="4" height="200" rx="2" fill="var(--purple-400)" />
          
          <text x="20" y="22" fontFamily="var(--font-mono)" fontSize="10" fill="var(--purple-400)" letterSpacing="0.18em">ORCHESTRATOR</text>
          <text x="20" y="44" fontFamily="var(--font-mono)" fontSize="9" fill="rgba(255,255,255,0.5)" letterSpacing="0.1em">XGBOOST MODEL</text>
          <line x1="20" y1="58" x2="250" y2="58" stroke="rgba(255,255,255,0.12)" strokeWidth="0.8" />
          
          <text x="20" y="80" fontFamily="var(--font-mono)" fontSize="9" fill="rgba(255,255,255,0.5)" letterSpacing="0.14em">RECOMMENDATION</text>
          
          {loading ? (
             <text x="20" y="110" fontFamily="var(--font-display)" fontSize="26" fill="#fff" fontWeight="500">ANALYZING...</text>
          ) : (
            <>
              <text x="20" y="110" fontFamily="var(--font-display)" fontSize="26" fill={coreColor} fontWeight="500" letterSpacing="-0.01em">
                {willOvertake ? 'OVERTAKE LIKELY' : 'POSITION HOLD'}
              </text>
              <text x="20" y="132" fontFamily="var(--font-mono)" fontSize="10" fill="rgba(255,255,255,0.55)" letterSpacing="0.06em">
                {willOvertake ? 'Clear advantage detected' : 'Insufficient advantage'}
              </text>
              
              <text x="20" y="156" fontFamily="var(--font-mono)" fontSize="9" fill="rgba(255,255,255,0.45)" letterSpacing="0.1em">PROBABILITY</text>
              <text x="250" y="156" textAnchor="end" fontFamily="var(--font-mono)" fontSize="9" fill={coreColor} letterSpacing="0.04em">
                {prediction ? (prediction.overtake_probability * 100).toFixed(1) : 0}%
              </text>
              
              <rect x="20" y="164" width="230" height="4" rx="2" fill="rgba(255,255,255,0.08)" />
              <rect x="20" y="164" width={prediction ? prediction.overtake_probability * 230 : 0} height="4" rx="2" fill={coreColor} />
            </>
          )}
        </g>
      </svg>
    </div>
  );
};

export default NetworkGraph;
