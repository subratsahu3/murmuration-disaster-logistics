import { useState } from 'react';
import { Navigation } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MurmurationPanel } from './components/MurmurationPanel';

export function App() {
  const [resetCounter, setResetCounter] = useState(0);

  return (
    <ErrorBoundary
      moduleName="Murmuration Disaster Logistics"
      onReset={() => setResetCounter((c) => c + 1)}
    >
      <div className="app-shell">
        <header className="app-header">
          <div className="header-inner">
            <div className="brand">
              <div className="brand-icon">
                <Navigation size={21} />
              </div>
              <div>
                <h1 className="brand-title">Murmuration Swarm Disaster Logistics Router</h1>
                <p className="brand-subtitle">
                  Decentralized starling-flocking supply routing under post-earthquake road collapses &amp; comms blackouts
                </p>
              </div>
            </div>
            <div className="status-pill" title="100% client-side offline-ready workbench">
              <span className="status-dot" />
              24/7 OFFLINE READY
            </div>
          </div>
        </header>

        <main className="main-content">
          <ErrorBoundary
            key={resetCounter}
            moduleName="Murmuration Disaster Logistics"
            onReset={() => setResetCounter((c) => c + 1)}
          >
            <MurmurationPanel />
          </ErrorBoundary>
        </main>

        <footer className="app-footer">
          Murmuration Swarm Disaster Logistics Router · Deployed on GitHub Pages · 100% Client-Side Scientific Simulator
        </footer>
      </div>
    </ErrorBoundary>
  );
}

export default App;
