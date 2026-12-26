import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  Clapperboard,
  Server,
  ShieldCheck,
  LogOut,
  Film,
  KeyRound,
} from 'lucide-react';
import {
  checkHealth,
  getAdminToken,
  getBackendUrl,
  setAdminToken,
} from './lib/api';
import WatchPortal from './components/WatchPortal';
import CatalogueView from './components/CatalogueView';
import ServerSettingsModal from './components/ServerSettingsModal';
import AdminLoginModal from './components/AdminLoginModal';

function AppShell() {
  const location = useLocation();
  const [backendUrl, setBackendUrlState] = useState(getBackendUrl());
  const [health, setHealth] = useState('checking');
  const [showSettings, setShowSettings] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [token, setToken] = useState(getAdminToken());

  const refreshHealth = useCallback(async (url = backendUrl) => {
    setHealth('checking');
    try {
      await checkHealth(url);
      setHealth('online');
    } catch {
      setHealth('offline');
    }
  }, [backendUrl]);

  useEffect(() => {
    refreshHealth();
    const timer = setInterval(() => refreshHealth(), 30000);
    return () => clearInterval(timer);
  }, [refreshHealth]);

  const handleLoginSuccess = (newToken) => {
    setAdminToken(newToken);
    setToken(newToken);
  };

  const handleLogout = () => {
    setAdminToken('');
    setToken('');
  };

  const isCatalogue = location.pathname.startsWith('/catalogue');

  return (
    <div className="cinema-app">
      <header className="top-nav">
        <div className="nav-inner">
          <Link to="/" className="brand-logo">
            <span className="brand-mark">
              <Clapperboard size={19} />
            </span>
            <span>
              TORRENT <em>CINEMA</em>
            </span>
          </Link>

          <nav className="nav-links">
            <Link to="/" className={!isCatalogue ? 'nav-link active' : 'nav-link'}>
              <KeyRound size={15} />
              <span>Watch</span>
            </Link>
            <Link to="/catalogue" className={isCatalogue ? 'nav-link active' : 'nav-link'}>
              <Film size={15} />
              <span>Catalogue</span>
            </Link>
          </nav>

          <div className="nav-actions">
            <button
              type="button"
              className="status-pill"
              onClick={() => setShowSettings(true)}
              title={`Backend: ${backendUrl}`}
            >
              <span className={`status-dot ${health}`} />
              <Server size={14} />
              <span className="hide-sm">
                {health === 'online'
                  ? 'Connected'
                  : health === 'offline'
                    ? 'Offline'
                    : 'Checking…'}
              </span>
            </button>

            {token ? (
              <button
                type="button"
                className="btn-glass btn-sm"
                onClick={handleLogout}
                title="Sign out of Admin mode"
              >
                <LogOut size={14} />
                <span className="hide-sm">Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn-glass btn-sm"
                onClick={() => setShowLogin(true)}
              >
                <ShieldCheck size={14} />
                <span className="hide-sm">Admin</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="main-container">
        <Routes>
          <Route path="/" element={<WatchPortal />} />
          <Route path="/watch/:accessKey" element={<WatchPortal />} />
          <Route
            path="/catalogue"
            element={
              <CatalogueView
                token={token}
                onRequireLogin={() => setShowLogin(true)}
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {showSettings && (
        <ServerSettingsModal
          onClose={() => setShowSettings(false)}
          onSaved={(newUrl) => {
            setBackendUrlState(newUrl);
            refreshHealth(newUrl);
          }}
        />
      )}

      {showLogin && (
        <AdminLoginModal
          onClose={() => setShowLogin(false)}
          onSuccess={handleLoginSuccess}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
