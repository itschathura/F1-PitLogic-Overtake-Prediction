import { NavLink, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Play, Brain, TrendingUp, CircleDot,
  Swords, Timer, Map, Sparkles, ChevronLeft, ChevronRight, Flag
} from 'lucide-react';

import logoImg from '../assets/Logo/PL_LOGO1.png';

const NAV_ITEMS = [
  { path: '/', icon: LayoutDashboard, label: 'Dashboard', section: 'Overview' },
  { path: '/replay', icon: Play, label: 'Race Replay', badge: '★', section: 'Race Tools' },
  { path: '/predictor', icon: Brain, label: 'Overtake Predictor', section: 'Race Tools' },
  { path: '/battle', icon: Swords, label: 'Driver Battle', section: 'Race Tools' },
  { path: '/laptimes', icon: TrendingUp, label: 'Lap Time Analyzer', section: 'Analysis' },
  { path: '/tyres', icon: CircleDot, label: 'Tyre Strategy', section: 'Analysis' },
  { path: '/timeline', icon: Timer, label: 'Overtake Timeline', section: 'Analysis' },
  { path: '/circuits', icon: Map, label: 'Circuit Explorer', section: 'Info' },
  { path: '/summary', icon: Sparkles, label: 'AI Race Summary', section: 'Info' },
];

export default function Sidebar({ collapsed, onToggle, mobileOpen, setMobileOpen }) {
  const location = useLocation();

  // Group items by section
  const sections = NAV_ITEMS.reduce((acc, item) => {
    if (!acc[item.section]) acc[item.section] = [];
    acc[item.section].push(item);
    return acc;
  }, {});

  return (
    <>
      {/* Mobile overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mobile-overlay"
            onClick={() => setMobileOpen(false)}
          />
        )}
      </AnimatePresence>

      <motion.aside
        className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}
        animate={{ width: collapsed ? 64 : 240 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      >
        {/* Brand */}
        <div className="sidebar-brand" style={{ padding: collapsed ? '0.5rem' : '0.75rem 1rem 0.5rem', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <img 
            src={logoImg} 
            alt="PitLogic Logo" 
            style={{ 
              width: collapsed ? '40px' : '120px',
              height: 'auto',
              objectFit: 'contain',
              objectPosition: 'center'
            }} 
          />
        </div>

        {/* Nav */}
        <nav className="sidebar-nav">
          {Object.entries(sections).map(([section, items]) => (
            <div key={section}>
              <AnimatePresence>
                {!collapsed && (
                  <motion.div
                    className="sidebar-section-label"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    {section}
                  </motion.div>
                )}
              </AnimatePresence>

              {items.map(({ path, icon: Icon, label, badge }) => (
                <NavLink
                  key={path}
                  to={path}
                  end={path === '/'}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  title={collapsed ? label : undefined}
                  onClick={() => setMobileOpen && setMobileOpen(false)}
                >
                  <Icon className="nav-icon" size={18} strokeWidth={1.8} />
                  <AnimatePresence>
                    {!collapsed && (
                      <motion.span
                        className="nav-label"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                      >
                        {label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                  {badge && !collapsed && (
                    <span className="nav-badge">{badge}</span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        {/* Toggle */}
        <div className="sidebar-toggle">
          <button className="toggle-btn-sidebar" onClick={onToggle} title={collapsed ? 'Expand' : 'Collapse'}>
            {collapsed
              ? <ChevronRight size={16} />
              : <><ChevronLeft size={16} /><span>Collapse</span></>
            }
          </button>
        </div>
      </motion.aside>
    </>
  );
}
