import React from 'react';

const TelemetryPanel = ({ features, onChange }) => {
  const renderSlider = (key, label, min, max, step, unit = '') => (
    <div className="t-slider-group" key={key}>
      <div className="t-slider-header">
        <span>{label}</span>
        <span className="t-slider-val mono">{features[key]}{unit}</span>
      </div>
      <input
        type="range"
        className="strat-slider"
        min={min}
        max={max}
        step={step}
        value={features[key]}
        onChange={(e) => onChange(key, parseFloat(e.target.value))}
      />
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      <button 
        className={`toggle-btn ${features.drs_likely === 1 ? 'on' : ''}`}
        onClick={() => onChange('drs_likely', features.drs_likely === 1 ? 0 : 1)}
      >
        <span>DRS Status</span>
        <span>{features.drs_likely === 1 ? 'ENABLED' : 'DISABLED'}</span>
      </button>

      {renderSlider('gap_to_car_ahead', 'Gap Ahead', 0.0, 5.0, 0.1, 's')}
      {renderSlider('speed_diff_to_ahead', 'Speed Delta', -30, 50, 1, 'km/h')}
      {renderSlider('tire_age_diff', 'Tire Age Delta', -20, 20, 1, 'laps')}
      {renderSlider('tyre_life', 'Current Tire Life', 0, 50, 1, 'laps')}
      
      <div className="t-slider-group">
        <div className="t-slider-header">
          <span>Own Compound</span>
          <span className="t-slider-val mono">{features.compound_encoded === 0 ? 'S' : features.compound_encoded === 1 ? 'M' : 'H'}</span>
        </div>
        <input
          type="range"
          className="strat-slider"
          min="0"
          max="2"
          step="1"
          value={features.compound_encoded}
          onChange={(e) => onChange('compound_encoded', parseInt(e.target.value))}
        />
      </div>
      
    </div>
  );
};

export default TelemetryPanel;
