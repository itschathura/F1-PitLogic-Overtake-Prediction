import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import Dashboard from './components/Dashboard';
import RaceReplay from './components/RaceReplay';
import OvertakePredictor from './components/OvertakePredictor';
import LapTimeAnalyzer from './components/LapTimeAnalyzer';
import TyreStrategy from './components/TyreStrategy';
import OvertakeTimeline from './components/OvertakeTimeline';
import DriverBattle from './components/DriverBattle';
import CircuitExplorer from './components/CircuitExplorer';
import AiSummary from './components/AiSummary';
import './App.css';

function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const update = (e) => setMousePos({ x: e.clientX, y: e.clientY });
    window.addEventListener('mousemove', update);
    return () => window.removeEventListener('mousemove', update);
  }, []);

  return (
    <Router>
      <div className={`app-layout ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${mobileMenuOpen ? 'mobile-menu-open' : ''}`}>
        {/* Cursor glow */}
        <motion.div
          className="cursor-glow"
          animate={{ x: mousePos.x - 300, y: mousePos.y - 300 }}
          transition={{ type: 'tween', ease: 'backOut', duration: 0.5 }}
        />

        {/* Sidebar */}
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(c => !c)}
          mobileOpen={mobileMenuOpen}
          setMobileOpen={setMobileMenuOpen}
        />

        {/* Main area */}
        <div className="main-area">
          <TopBar onMenuClick={() => setMobileMenuOpen(true)} />
          <main className="page-content">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/replay" element={<RaceReplay />} />
              <Route path="/predictor" element={<OvertakePredictor />} />
              <Route path="/laptimes" element={<LapTimeAnalyzer />} />
              <Route path="/tyres" element={<TyreStrategy />} />
              <Route path="/timeline" element={<OvertakeTimeline />} />
              <Route path="/battle" element={<DriverBattle />} />
              <Route path="/circuits" element={<CircuitExplorer />} />
              <Route path="/summary" element={<AiSummary />} />
            </Routes>
          </main>
        </div>
      </div>
    </Router>
  );
}

export default App;
